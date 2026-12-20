"""Deletion journal and expiry cleanup for "Hai bạn tuần này" pairs (audit P07, option A).

A pair its owner turned off must stay deleted after a backup is restored, and a pair past its
90 days must be removed physically, not just hidden. Synthetic SQLite stand-in for a restore: the
database file is copied as the dump. All rows are synthetic.
"""

from __future__ import annotations

import re
import shutil
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, cast
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select

from app.db.session import Database
from app.domains.erasure_journal.journal import ErasureJournal, ErasureKind
from app.domains.erasure_journal.replay import export_entries, replay
from app.domains.erasure_journal.tables import ErasureJournalRow
from app.domains.guest.tables import GuestSessionRow
from app.domains.history.postgres import PostgresHistoryRepository
from app.domains.identity.tables import PrincipalRow
from app.domains.radar.service import RadarService, RadarUnavailable
from app.domains.radar.tables import RadarWeeklyPairRow
from app.infrastructure.crypto import AesGcmEnvelopeCipher, SecretHasher, StaticDataKeyProvider

NOW = datetime.now(UTC)
HASHER = SecretHasher(b"j" * 32)
JOURNAL = ErasureJournal(HASHER)
ENVELOPE = AesGcmEnvelopeCipher(StaticDataKeyProvider(b"e" * 32))


def _radar(database: Database) -> RadarService:
    # Deleting a pair never touches the birth service or the ephemeris engine.
    return RadarService(
        database.sessions, HASHER, ENVELOPE, cast(Any, None), cast(Any, None),
        weekly_pairs=True, erasure_journal=JOURNAL,
    )  # fmt: skip


async def _owner(database: Database) -> tuple[UUID, UUID]:
    guest_id, principal_id = uuid4(), uuid4()
    async with database.sessions() as session, session.begin():
        session.add(
            GuestSessionRow(
                id=guest_id, token_hash=uuid4().bytes + uuid4().bytes,
                csrf_hash=uuid4().bytes + uuid4().bytes, state="claimed",
                onboarding_status="birth_ready", created_at=NOW, last_active_at=NOW,
                expires_at=NOW + timedelta(days=30),
            )
        )  # fmt: skip
        await session.flush()
        session.add(PrincipalRow(id=principal_id, source_guest_id=guest_id, created_at=NOW))
    return guest_id, principal_id


async def _pair(
    database: Database, guest_id: UUID, principal_id: UUID, *, expires_at: datetime
) -> UUID:
    pair_id = uuid4()
    async with database.sessions() as session, session.begin():
        session.add(
            RadarWeeklyPairRow(
                id=pair_id, principal_id=principal_id, owner_guest_id=guest_id, context="friend",
                label_ciphertext=ENVELOPE.encrypt(
                    b"synthetic label", context=f"radar-weekly-label:{pair_id}".encode()
                ),
                birth_date_ciphertext=ENVELOPE.encrypt(
                    b"1990-01-01", context=f"radar-weekly-date:{pair_id}".encode()
                ),
                consent_version="radar-weekly-v1", created_at=NOW, expires_at=expires_at,
            )
        )  # fmt: skip
    return pair_id


async def _pairs(database: Database) -> set[UUID]:
    async with database.sessions() as session:
        return set(await session.scalars(select(RadarWeeklyPairRow.id)))


def _leaks(exported: str, pair_id: UUID) -> bool:
    """True when an exported journal line names the pair or carries its synthetic birth year.

    L124 (20.12.2026): the journal holds random hex digests, and a digest can contain "1990" by
    chance (about one run in a few hundred), so a substring check failed CI for no reason. The
    year is compared as a whole token: "1990" or "1990-01-01" leaks, "...c81990b6..." does not.
    """
    return str(pair_id) in exported or "1990" in re.findall(r"[0-9A-Za-z]+", exported)


async def _journal(database: Database) -> set[tuple[str, bytes]]:
    async with database.sessions() as session:
        rows = await session.scalars(select(ErasureJournalRow))
        return {(row.kind, row.subject_digest) for row in rows}


async def test_turning_a_pair_off_records_one_digest_and_refusals_record_nothing(
    tmp_path: Path,
) -> None:
    database = Database(f"sqlite+aiosqlite:///{tmp_path / 'live.db'}")
    await database.initialize()
    try:
        guest_id, principal_id = await _owner(database)
        pair_id = await _pair(database, guest_id, principal_id, expires_at=NOW + timedelta(days=90))
        with pytest.raises(RadarUnavailable):
            await _radar(database).delete_weekly(uuid4(), pair_id)  # not the owner
        assert await _journal(database) == set() and await _pairs(database) == {pair_id}

        await _radar(database).delete_weekly(principal_id, pair_id)
        kind = ErasureKind.RADAR_WEEKLY_PAIR_DELETED
        assert await _pairs(database) == set()
        assert await _journal(database) == {(kind.value, JOURNAL.digest(kind, pair_id))}
        with pytest.raises(RadarUnavailable):
            await _radar(database).delete_weekly(principal_id, pair_id)  # already gone
        assert len(await _journal(database)) == 1
        exported = "\n".join(await export_entries(database.sessions))
        assert not _leaks(exported, pair_id)
    finally:
        await database.dispose()


def test_a_digest_that_happens_to_contain_the_year_is_not_a_leak() -> None:
    pair_id = uuid4()
    digest_line = '{"kind": "radar_weekly_pair_deleted", "subject_digest": "00c81990b66a23f245"}'
    assert not _leaks(digest_line, pair_id), "a hex digest with 1990 inside is not the birth year"
    assert _leaks('{"birth_date": "1990-01-01"}', pair_id), "the year as its own token still fails"
    assert _leaks('{"year": 1990}', pair_id)
    assert _leaks(f'{{"subject": "{pair_id}"}}', pair_id), "the pair id still fails"


async def test_restore_then_replay_keeps_a_deleted_pair_deleted(tmp_path: Path) -> None:
    live, dump = tmp_path / "live.db", tmp_path / "dump.db"
    database = Database(f"sqlite+aiosqlite:///{live}")
    await database.initialize()
    guest_id, principal_id = await _owner(database)
    deleted = await _pair(database, guest_id, principal_id, expires_at=NOW + timedelta(days=90))
    kept = await _pair(database, guest_id, principal_id, expires_at=NOW + timedelta(days=90))
    await database.dispose()
    shutil.copyfile(live, dump)  # the backup holds both pairs

    database = Database(f"sqlite+aiosqlite:///{live}")
    await _radar(database).delete_weekly(principal_id, deleted)
    exported = await export_entries(database.sessions)
    await database.dispose()

    shutil.copyfile(dump, live)  # the restore brings the deleted pair back
    database = Database(f"sqlite+aiosqlite:///{live}")
    try:
        assert await _pairs(database) == {deleted, kept}

        report = await replay(database.sessions, JOURNAL, ENVELOPE, exported)
        assert report.applied[ErasureKind.RADAR_WEEKLY_PAIR_DELETED.value] == 1
        assert not report.unmatched
        assert await _pairs(database) == {kept}  # the other pair is untouched

        again = await replay(database.sessions, JOURNAL, ENVELOPE, exported)
        assert sum(again.reflected.values()) == 1 and not again.applied
    finally:
        await database.dispose()


async def test_scheduled_cleanup_physically_removes_an_expired_pair(tmp_path: Path) -> None:
    database = Database(f"sqlite+aiosqlite:///{tmp_path / 'live.db'}")
    await database.initialize()
    try:
        guest_id, principal_id = await _owner(database)
        expired = await _pair(database, guest_id, principal_id, expires_at=NOW - timedelta(hours=1))
        live = await _pair(database, guest_id, principal_id, expires_at=NOW + timedelta(days=1))
        history = PostgresHistoryRepository(database.sessions, ENVELOPE)

        assert await history.remaining(NOW) == 1
        assert await history.purge_expired(NOW) == 1
        assert await _pairs(database) == {live}
        assert expired not in await _pairs(database)
        assert await history.remaining(NOW) == 0

        # A manual history clear is not the pair's deletion path: the live pair stays.
        async with database.sessions() as session, session.begin():
            await history.clear_in_session(session, guest_id, NOW)
        assert await _pairs(database) == {live}
    finally:
        await database.dispose()
