"""Storage of the money consent: one immutable row per acceptance in ``consents``.

The row ``id`` is the generation ``E`` (decision #709, section 6). The rules this file keeps:

- an acceptance never updates a row: it returns the live row of the same version (a retry), or
  inserts a new one (first time, a new version, or after a withdrawal);
- a withdrawal writes ``revoked_at`` once per row (``WHERE revoked_at IS NULL``) and never
  deletes or rewrites a consent row, so an earlier withdrawal time is kept and a newer
  generation is never touched by an older one; it commits before the data deletion starts, so a
  failing deletion cannot bring the consent back;
- both run under the same guest row lock as the other consent changes, so a withdrawal that
  has committed is a hard fence for a request that reads the generation afterwards;
- ``hold`` takes the SHARED form of that lock for the hand-over of a response with money prose,
  so a withdrawal cannot commit between the last consent read and the bytes leaving;
- the data cleanup after a withdrawal runs in its own transaction and keeps the data of any
  generation that is live by then (accepted after the revocation committed).
"""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Any, Protocol, cast
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.engine import CursorResult
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.domains.guest.errors import GuestExpired
from app.domains.guest.models import GuestState
from app.domains.guest.tables import MONEY_CONSENT_PURPOSE, ConsentRow, GuestSessionRow
from app.domains.money_consent.service import MoneyErasurePending

logger = logging.getLogger(__name__)


class MoneyDataEraser(Protocol):
    """Deletes the money lens data of one owner inside the caller's transaction.

    ``keep_generations``: generations live at that moment; their data must not be touched.
    """

    async def erase(
        self, session: AsyncSession, guest_id: UUID, keep_generations: frozenset[UUID] = ...
    ) -> int: ...


class PostgresMoneyConsentRepository:
    def __init__(
        self,
        sessions: async_sessionmaker[AsyncSession],
        eraser: MoneyDataEraser | None = None,
    ) -> None:
        self._sessions = sessions
        self._eraser = eraser

    async def accept(self, guest_id: UUID, version: str, now: datetime) -> UUID:
        """The generation of this acceptance; the same one again for a retry of the same version."""

        try:
            return await self._accept(guest_id, version, now)
        except IntegrityError:
            # The partial unique index is the backstop when two accepts raced past the lock
            # (a database without row locks). The winner's row is the generation.
            async with self._sessions() as session:
                existing = await _live(session, guest_id, version)
            if existing is None:
                raise
            return existing

    async def _accept(self, guest_id: UUID, version: str, now: datetime) -> UUID:
        async with self._sessions() as session, session.begin():
            await _lock_active_guest(session, guest_id, now)
            existing = await _live(session, guest_id, version)
            if existing is not None:
                return existing
            row = ConsentRow(
                guest_id=guest_id,
                version=version,
                purpose=MONEY_CONSENT_PURPOSE,
                accepted_at=now,
            )
            session.add(row)
            await session.flush()
            return row.id

    async def current(self, guest_id: UUID, version: str, now: datetime) -> UUID | None:
        """The live generation of ``version`` for a guest whose session is usable, else None."""

        async with self._sessions() as session:
            guest = await session.scalar(
                select(GuestSessionRow.id).where(
                    GuestSessionRow.id == guest_id,
                    GuestSessionRow.state == GuestState.ACTIVE.value,
                    GuestSessionRow.expires_at > now,
                )
            )
            if guest is None:
                return None
            return await _live(session, guest_id, version)

    @asynccontextmanager
    async def hold(self, guest_id: UUID, version: str, now: datetime) -> AsyncIterator[UUID | None]:
        """The live generation of ``version``, read under a SHARED lock on the owner row.

        The lock lasts until the block ends. A withdrawal needs the exclusive lock on the same
        row, so it cannot commit while a response that carries money prose is being handed
        over; one that committed earlier is seen here (None). Many handovers share the lock.
        """

        async with self._sessions() as session, session.begin():
            guest = await session.scalar(
                select(GuestSessionRow.id)
                .where(
                    GuestSessionRow.id == guest_id,
                    GuestSessionRow.state == GuestState.ACTIVE.value,
                    GuestSessionRow.expires_at > now,
                )
                .with_for_update(read=True)
            )
            yield None if guest is None else await _live(session, guest_id, version)

    async def withdraw(self, guest_id: UUID, now: datetime) -> int:
        """End every generation not yet ended, then delete the owner's money data; how many ended.

        Two owner-locked transactions (#709 section 6.6, review auto-1 on #1127). The first ends
        the generations and COMMITS: from then on every read and write is denied, whatever
        happens to the deletion. The second deletes the data (#935 AC4). If it fails, the
        denial stays committed and ``MoneyErasurePending`` tells the caller to ask again; the
        retry ends nothing (already ended) and runs the same deletion again. The deletion runs
        even when no generation was live (a retry after a failed cleanup, or a version change),
        so nothing is left behind.
        """

        async with self._sessions() as session, session.begin():
            # Same lock as accept and as the rewrite execution: once this commits, nobody reads
            # a generation that was live before it.
            await session.scalar(
                select(GuestSessionRow.id).where(GuestSessionRow.id == guest_id).with_for_update()
            )
            result = await session.execute(
                update(ConsentRow)
                .where(
                    ConsentRow.guest_id == guest_id,
                    ConsentRow.purpose == MONEY_CONSENT_PURPOSE,
                    ConsentRow.revoked_at.is_(None),
                )
                .values(revoked_at=now)
            )
            ended = int(cast(CursorResult[Any], result).rowcount or 0)
        if self._eraser is not None:
            await self._cleanup(self._eraser, guest_id)
        return ended

    async def _cleanup(self, eraser: MoneyDataEraser, guest_id: UUID) -> None:
        """The second transaction: delete the data of every generation that is not live now.

        Separate from the revocation on purpose (a failing deletion cannot bring the consent
        back), which leaves a window where a new generation can be accepted. The durable target
        is the consent rows themselves (#709 section 6, auto-2 on #1127): under the guest lock a
        generation accepted after the revocation committed is live here and its data is kept;
        everything else is ended and goes.
        """

        try:
            async with self._sessions() as session, session.begin():
                await session.scalar(
                    select(GuestSessionRow.id)
                    .where(GuestSessionRow.id == guest_id)
                    .with_for_update()
                )
                live = frozenset(
                    await session.scalars(
                        select(ConsentRow.id).where(
                            ConsentRow.guest_id == guest_id,
                            ConsentRow.purpose == MONEY_CONSENT_PURPOSE,
                            ConsentRow.revoked_at.is_(None),
                        )
                    )
                )
                await eraser.erase(session, guest_id, live)
        except Exception:
            # Fixed line: no guest id and no exception text (it could quote data).
            logger.error("Money data cleanup after a consent withdrawal failed")
            raise MoneyErasurePending from None


async def _lock_active_guest(session: AsyncSession, guest_id: UUID, now: datetime) -> None:
    guest = await session.scalar(
        select(GuestSessionRow).where(GuestSessionRow.id == guest_id).with_for_update()
    )
    if (
        guest is None
        or guest.state != GuestState.ACTIVE.value
        or guest.expires_at <= now.astimezone(UTC)
    ):
        raise GuestExpired


async def _live(session: AsyncSession, guest_id: UUID, version: str) -> UUID | None:
    found: UUID | None = await session.scalar(
        select(ConsentRow.id)
        .where(
            ConsentRow.guest_id == guest_id,
            ConsentRow.purpose == MONEY_CONSENT_PURPOSE,
            ConsentRow.version == version,
            ConsentRow.revoked_at.is_(None),
        )
        .order_by(ConsentRow.accepted_at.desc(), ConsentRow.id)
        .limit(1)
    )
    return found
