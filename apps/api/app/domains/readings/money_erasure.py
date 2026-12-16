"""Physical deletion of one owner's money lens data (#935 AC4, decision #709 sections 6 and 9).

Called by the consent withdrawal inside its owner-locked transaction, so a withdrawal that
reports success has already removed the data in the same commit. It deletes the money plan
(its revisions, projection pointers and generation attempts go with it by foreign key), every
projection carrying a keyed lens identity, and the saved and shared copies of a money revision.
It never touches the base Daily note, its reading plan or projection, the chart, the birth
profile, or the account. Running it again finds nothing and changes nothing.

Scope by generation (#709 section 6, review auto-2 on #1127). The withdrawal commits before this
runs, so a new generation ``E2`` can be accepted and a reading created before the cleanup gets
the guest lock. ``keep_generations`` is that live set (read under the same lock): with none live,
every money row of the owner belongs to an ended generation and goes; with some live, only a row
proven to belong to one of them stays, by recomputing its keyed lens identity
``H(k, "reading-lens/v1", [O, P, E, "money"])`` over every kept key. A row that cannot be proven
(a dropped key) is not kept, and without a usable key ring nothing can be proven, so the cleanup
refuses (the caller reports it as pending) instead of deleting ``E2`` or leaving ``E1`` behind.

A plan stays when one of its revisions re-derives (``stored_money_is_authentic``, the export's
rule) to a live generation and a kept projection, not only when a projection points at it: one
generation can hold several stories under one projection (review auto-3 on #1127).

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

from app.domains.readings.models import (
    BackgroundLens,
    ReadingProjectionRecord,
    canonical_lens_variant,
)
from app.domains.readings.money_lens import (
    MoneyKeyRing,
    MoneyKeyRingError,
    stored_money_is_authentic,
)
from app.domains.readings.postgres import _plan_record as plan_record
from app.domains.readings.postgres import _projection_record as projection_record
from app.domains.readings.postgres import _revision_record as revision_record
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


class MoneyKeepUnprovable(Exception):
    """A live generation exists but its rows cannot be told apart without the key ring."""


class PostgresMoneyDataEraser:
    def __init__(self, envelope: EnvelopeCipher, money_keys: str | None = None) -> None:
        self._envelope = envelope
        self._money_keys = money_keys

    async def erase(
        self,
        session: AsyncSession,
        guest_id: UUID,
        keep_generations: frozenset[UUID] = frozenset(),
    ) -> int:
        """Delete the money rows of ``guest_id`` in the caller's transaction; rows removed.

        ``keep_generations`` are the live generations whose rows must survive (none: all go).
        """

        removed = 0
        keep_projections: list[UUID] = []
        keep_plans: set[UUID] = set()
        if keep_generations:
            keep_projections, keep_plans = await self._proven_rows(
                session, guest_id, keep_generations
            )
        plan_ids = [
            plan_id
            for plan_id in await self._money_plan_ids(session, guest_id)
            if plan_id not in keep_plans
        ]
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
        sweep = [ReadingProjectionRow.guest_id == guest_id, keyed_lens_projection()]
        if keep_projections:
            sweep.append(ReadingProjectionRow.id.not_in(keep_projections))
        removed += _count(await session.execute(delete(ReadingProjectionRow).where(*sweep)))
        return removed

    async def _proven_rows(
        self, session: AsyncSession, guest_id: UUID, generations: frozenset[UUID]
    ) -> tuple[list[UUID], set[UUID]]:
        """Projections (and the plans behind them) that belong to one of ``generations``."""

        rows = (
            await session.execute(
                select(
                    ReadingProjectionRow.id,
                    ReadingProjectionRow.profile_id,
                    ReadingProjectionRow.lens_variant,
                    ReadingProjectionRow.active_revision_id,
                    ReadingProjectionRow.available_revision_id,
                ).where(ReadingProjectionRow.guest_id == guest_id, keyed_lens_projection())
            )
        ).all()
        if not rows:
            # Nothing carries a keyed identity, so there is nothing to prove and no key is needed.
            return [], set()
        try:
            ring = MoneyKeyRing.parse(self._money_keys)
        except MoneyKeyRingError:
            # Rows exist but cannot be proven without a key: fail closed, delete nothing.
            raise MoneyKeepUnprovable from None
        kept: list[UUID] = []
        revisions: set[UUID] = set()
        for projection_id, profile_id, lens_variant, active, available in rows:
            if any(
                ring.lens_variant(key, guest_id, profile_id, generation) == lens_variant
                for key in ring.lookup_keys
                for generation in generations
            ):
                kept.append(projection_id)
                revisions.update(r for r in (active, available) if r is not None)
        plans: set[UUID] = set()
        if revisions:
            plans.update(
                await session.scalars(
                    select(ReadingRevisionRow.plan_id).where(
                        ReadingRevisionRow.guest_id == guest_id,
                        ReadingRevisionRow.id.in_(revisions),
                    )
                )
            )
        # A projection points at only one or two revisions, but one live generation can hold many
        # plans under it (a second story of the same day shares the projection). Those are kept
        # when they prove they belong to a live generation (review auto-3 on #1127).
        plans.update(await self._authentic_plans(session, guest_id, ring, generations, kept))
        return kept, plans

    async def _authentic_plans(
        self,
        session: AsyncSession,
        guest_id: UUID,
        ring: MoneyKeyRing,
        generations: frozenset[UUID],
        kept_projections: list[UUID],
    ) -> set[UUID]:
        """Money plans of the owner with a revision that re-derives, under a kept key, to a live
        generation and one of its kept projections (the rule the export applies, one plan at a
        time, whatever the projection pointers say). A plan that cannot be proven is absent."""

        projection_rows = await session.scalars(
            select(ReadingProjectionRow).where(
                ReadingProjectionRow.guest_id == guest_id,
                ReadingProjectionRow.id.in_(kept_projections),
            )
        )
        by_profile: dict[UUID, list[ReadingProjectionRecord]] = {}
        for projection_row in projection_rows:
            by_profile.setdefault(projection_row.profile_id, []).append(
                projection_record(projection_row)
            )
        found: set[UUID] = set()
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
            plan_rows = list(await session.scalars(page))
            if not plan_rows:
                return found
            for plan_row in plan_rows:
                last = plan_row.id
                projections = by_profile.get(plan_row.profile_id)
                if projections is None:
                    continue
                plan = plan_record(plan_row, self._envelope)
                if plan.plan.background_lens is not BackgroundLens.MONEY:
                    continue
                revision_rows = await session.scalars(
                    select(ReadingRevisionRow).where(
                        ReadingRevisionRow.guest_id == guest_id,
                        ReadingRevisionRow.plan_id == plan_row.id,
                    )
                )
                for revision_row in revision_rows:
                    revision = revision_record(revision_row, self._envelope)
                    if any(
                        stored_money_is_authentic(
                            ring,
                            owner=guest_id,
                            generation=generation,
                            projection=projection,
                            plan=plan,
                            revision=revision,
                        )
                        for projection in projections
                        for generation in generations
                    ):
                        found.add(plan_row.id)
                        break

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
