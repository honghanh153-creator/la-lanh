"""Physical deletion of one owner's money lens data (#935 AC4, decision #709 sections 6 and 9).

Called by the consent withdrawal inside its owner-locked transaction, so a withdrawal that
reports success has already removed the data in the same commit. It deletes the money plan
(its revisions, projection pointers and generation attempts go with it by foreign key), every
projection carrying a keyed lens identity, and the saved and shared copies of a money revision.
It never touches the base Daily note, its reading plan or projection, the chart, the birth
profile, or the account. Running it again finds nothing and changes nothing.

A money row is recognised without any HMAC key: the plan holds ``background_lens = money`` in
its encrypted payload, and a money projection is the only one whose lens identity is neither
empty nor one of the fixed unkeyed identities.
"""

import json
from typing import Any, cast
from uuid import UUID

from sqlalchemy import ColumnElement, and_, delete, select
from sqlalchemy.engine import CursorResult
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.readings.models import BackgroundLens, canonical_lens_variant
from app.domains.readings.tables import (
    ReadingPlanRow,
    ReadingProjectionRow,
    ReadingRevisionRow,
)
from app.domains.saved.tables import SavedNoteRow
from app.domains.share.tables import ShareArtifactRow
from app.infrastructure.crypto import EnvelopeCipher

_PAGE = 100


def keyed_lens_projection() -> ColumnElement[bool]:
    """SQL condition: the projection carries a keyed lens identity, which only money has.

    The one definition of "this projection row is a money projection" that needs no HMAC key.
    The withdrawal deletes by it and the read paths (export) hide by it when the owner has no
    live money consent (#935 AC3).
    """

    return and_(
        ReadingProjectionRow.lens_variant.is_not(None),
        ReadingProjectionRow.lens_variant.not_in(_unkeyed_variants()),
    )


def is_keyed_lens_variant(lens_variant: str | None) -> bool:
    """Python twin of ``keyed_lens_projection`` for one already loaded projection row."""

    return lens_variant is not None and lens_variant not in _unkeyed_variants()


def _unkeyed_variants() -> set[str]:
    return {
        variant for lens in BackgroundLens if (variant := canonical_lens_variant(lens)) is not None
    }


class PostgresMoneyDataEraser:
    def __init__(self, envelope: EnvelopeCipher) -> None:
        self._envelope = envelope

    async def erase(self, session: AsyncSession, guest_id: UUID) -> int:
        """Delete every money row of ``guest_id`` in the caller's transaction; rows removed."""

        removed = 0
        plan_ids = await self._money_plan_ids(session, guest_id)
        if plan_ids:
            revisions = select(ReadingRevisionRow.id).where(
                ReadingRevisionRow.guest_id == guest_id, ReadingRevisionRow.plan_id.in_(plan_ids)
            )
            await session.execute(
                delete(SavedNoteRow).where(
                    SavedNoteRow.guest_id == guest_id, SavedNoteRow.revision_id.in_(revisions)
                )
            )
            await session.execute(
                delete(ShareArtifactRow).where(
                    ShareArtifactRow.guest_id == guest_id,
                    ShareArtifactRow.revision_id.in_(revisions),
                )
            )
            removed += _count(
                await session.execute(
                    delete(ReadingPlanRow).where(
                        ReadingPlanRow.guest_id == guest_id, ReadingPlanRow.id.in_(plan_ids)
                    )
                )
            )
        removed += _count(
            await session.execute(
                delete(ReadingProjectionRow).where(
                    ReadingProjectionRow.guest_id == guest_id, keyed_lens_projection()
                )
            )
        )
        return removed

    async def _money_plan_ids(self, session: AsyncSession, guest_id: UUID) -> list[UUID]:
        found: list[UUID] = []
        last: UUID | None = None
        while True:
            page = (
                select(ReadingPlanRow)
                .where(ReadingPlanRow.guest_id == guest_id)
                .order_by(ReadingPlanRow.id)
                .limit(_PAGE)
            )
            if last is not None:
                page = page.where(ReadingPlanRow.id > last)
            rows = list(await session.scalars(page))
            if not rows:
                return found
            for row in rows:
                last = row.id
                payload = self._envelope.decrypt(
                    row.plan_ciphertext, context=f"reading-plan:{row.id}".encode()
                )
                if _is_money(payload):
                    found.append(row.id)


def _is_money(payload: bytes) -> bool:
    decoded = json.loads(payload)
    return isinstance(decoded, dict) and decoded.get("background_lens") == (
        BackgroundLens.MONEY.value
    )


def _count(result: Any) -> int:
    return int(cast(CursorResult[Any], result).rowcount or 0)
