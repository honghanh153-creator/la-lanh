"""Deletion journal for Hợp gu share cards (audit P07, option A).

A revoked card link must stay revoked after a backup is restored, and a withdrawn result must not
get its card snapshots back. Synthetic SQLite stand-in for a restore: the database file is copied
as the dump. All rows are synthetic.
"""

from __future__ import annotations

import json
import secrets
import shutil
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, cast
from uuid import UUID, uuid4

import pytest
from sqlalchemy import func, select

from app.db.session import Database
from app.domains.erasure_journal.journal import ErasureJournal, ErasureKind
from app.domains.erasure_journal.replay import export_entries, replay
from app.domains.erasure_journal.tables import ErasureJournalRow
from app.domains.guest.tables import GuestSessionRow
from app.domains.identity.tables import PrincipalRow
from app.domains.radar.service import RadarService, RadarUnavailable
from app.domains.radar.tables import RadarRequestRow, RadarShareCardRow
from app.infrastructure.crypto import AesGcmEnvelopeCipher, SecretHasher, StaticDataKeyProvider

NOW = datetime.now(UTC)
HASHER = SecretHasher(b"j" * 32)
JOURNAL = ErasureJournal(HASHER)
ENVELOPE = AesGcmEnvelopeCipher(StaticDataKeyProvider(b"e" * 32))
SNAPSHOT = {"tier": "synthetic tier", "line": "synthetic line", "context": "friend"}


def _radar(database: Database, journal: ErasureJournal | None = JOURNAL) -> RadarService:
    # Card revoke, card read and withdrawal never touch the birth service or the ephemeris engine.
    return RadarService(
        database.sessions, HASHER, ENVELOPE, cast(Any, None), cast(Any, None),
        share_card_links=True, erasure_journal=journal,
    )  # fmt: skip


async def _guest(database: Database) -> UUID:
    guest_id = uuid4()
    async with database.sessions() as session, session.begin():
        session.add(
            GuestSessionRow(
                id=guest_id, token_hash=uuid4().bytes + uuid4().bytes,
                csrf_hash=uuid4().bytes + uuid4().bytes, state="claimed",
                onboarding_status="birth_ready", created_at=NOW, last_active_at=NOW,
                expires_at=NOW + timedelta(days=30),
            )
        )  # fmt: skip
    return guest_id


async def _result(
    database: Database, principal_id: UUID, owner: UUID, recipient: UUID | None
) -> UUID:
    request_id = uuid4()
    async with database.sessions() as session, session.begin():
        session.add(
            RadarRequestRow(
                id=request_id, principal_id=principal_id, owner_guest_id=owner,
                recipient_guest_id=recipient, recipient_label_ciphertext="synthetic",
                context="friend", mode="consented_invite", status="completed",
                result_ciphertext="synthetic-ciphertext", created_at=NOW, completed_at=NOW,
                expires_at=NOW + timedelta(days=7),
            )
        )  # fmt: skip
    return request_id


async def _card(database: Database, principal_id: UUID, request_id: UUID) -> tuple[UUID, str]:
    card_id, token = uuid4(), secrets.token_urlsafe(32)
    async with database.sessions() as session, session.begin():
        session.add(
            RadarShareCardRow(
                id=card_id, request_id=request_id, principal_id=principal_id,
                token_hash=HASHER.digest("radar-card", token),
                snapshot_ciphertext=ENVELOPE.encrypt(
                    json.dumps(SNAPSHOT).encode(), context=f"radar-card:{card_id}".encode()
                ),
                created_at=NOW, expires_at=NOW + timedelta(days=7),
            )
        )  # fmt: skip
    return card_id, token


async def _seed(database: Database) -> dict[str, Any]:
    """One owner, two results. The first has a card to revoke and a card to keep; the second has
    a recipient who withdraws, and one card."""

    owner, recipient, principal_id = await _guest(database), await _guest(database), uuid4()
    async with database.sessions() as session, session.begin():
        session.add(PrincipalRow(id=principal_id, source_guest_id=owner, created_at=NOW))
    ids: dict[str, Any] = {"principal": principal_id, "recipient": recipient}
    ids["kept_result"] = await _result(database, principal_id, owner, None)
    ids["withdrawn_result"] = await _result(database, principal_id, owner, recipient)
    ids["revoked"], ids["revoked_token"] = await _card(database, principal_id, ids["kept_result"])
    ids["kept"], ids["kept_token"] = await _card(database, principal_id, ids["kept_result"])
    ids["withdrawn"], ids["withdrawn_token"] = await _card(
        database, principal_id, ids["withdrawn_result"]
    )
    return ids


async def _readable(database: Database, token: str) -> bool:
    try:
        return await _radar(database).card(token) == SNAPSHOT
    except RadarUnavailable:
        return False


async def _journal(database: Database) -> set[tuple[str, bytes]]:
    async with database.sessions() as session:
        rows = await session.scalars(select(ErasureJournalRow))
        return {(row.kind, row.subject_digest) for row in rows}


async def _cards_of(database: Database, request_id: UUID) -> int:
    async with database.sessions() as session:
        count = await session.scalar(
            select(func.count())
            .select_from(RadarShareCardRow)
            .where(RadarShareCardRow.request_id == request_id)
        )
    return int(count or 0)


async def test_revoking_a_card_records_one_digest_and_refusals_record_nothing(
    tmp_path: Path,
) -> None:
    database = Database(f"sqlite+aiosqlite:///{tmp_path / 'live.db'}")
    await database.initialize()
    try:
        ids = await _seed(database)
        with pytest.raises(RadarUnavailable):
            await _radar(database).revoke_card(uuid4(), ids["revoked"])  # not the owner
        assert await _journal(database) == set()

        await _radar(database).revoke_card(ids["principal"], ids["revoked"])
        kind = ErasureKind.RADAR_CARD_REVOKED
        assert await _journal(database) == {(kind.value, JOURNAL.digest(kind, ids["revoked"]))}
        await _radar(database).revoke_card(ids["principal"], ids["revoked"])  # already revoked
        assert len(await _journal(database)) == 1
        exported = "\n".join(await export_entries(database.sessions))
        assert str(ids["revoked"]) not in exported and ids["revoked_token"] not in exported
    finally:
        await database.dispose()


async def test_restore_then_replay_keeps_cards_revoked_and_withdrawn_cards_gone(
    tmp_path: Path,
) -> None:
    live, dump = tmp_path / "live.db", tmp_path / "dump.db"
    database = Database(f"sqlite+aiosqlite:///{live}")
    await database.initialize()
    ids = await _seed(database)
    for name in ("revoked_token", "kept_token", "withdrawn_token"):
        assert await _readable(database, ids[name])
    await database.dispose()
    shutil.copyfile(live, dump)  # the backup holds three readable card links

    database = Database(f"sqlite+aiosqlite:///{live}")
    await _radar(database).revoke_card(ids["principal"], ids["revoked"])
    await _radar(database).withdraw_received(ids["recipient"], ids["withdrawn_result"])
    assert not await _readable(database, ids["revoked_token"])
    assert await _cards_of(database, ids["withdrawn_result"]) == 0
    exported = await export_entries(database.sessions)
    await database.dispose()

    shutil.copyfile(dump, live)  # the restore brings both links back
    database = Database(f"sqlite+aiosqlite:///{live}")
    try:
        assert await _readable(database, ids["revoked_token"])
        assert await _cards_of(database, ids["withdrawn_result"]) == 1

        report = await replay(database.sessions, JOURNAL, ENVELOPE, exported)
        assert report.applied[ErasureKind.RADAR_CARD_REVOKED.value] == 1
        assert report.applied[ErasureKind.RADAR_WITHDRAWN.value] == 1
        assert not report.unmatched

        assert not await _readable(database, ids["revoked_token"])
        assert not await _readable(database, ids["withdrawn_token"])
        assert await _cards_of(database, ids["withdrawn_result"]) == 0
        # The sibling card of the same result is untouched.
        assert await _readable(database, ids["kept_token"])

        again = await replay(database.sessions, JOURNAL, ENVELOPE, exported)
        assert sum(again.reflected.values()) == 2 and not again.applied
    finally:
        await database.dispose()
