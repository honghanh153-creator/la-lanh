"""Rules of the money consent. Nothing here is user-facing text.

Fail closed: the generation is returned only while the switch is on, an owner-approved version
id is configured, and the guest holds a live (not withdrawn) acceptance of exactly that
version. The client never names a generation; it can only name the version it was shown, and
that must equal the configured one.
"""

from collections.abc import AsyncIterator
from contextlib import AbstractAsyncContextManager, asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol
from uuid import UUID

from app.domains.guest.errors import ConsentVersionInvalid, GuestDomainError


class MoneyConsentUnavailable(GuestDomainError):
    """The switch is off or no owner-approved version is configured. Same answer for both."""

    code = "MONEY_CONSENT_UNAVAILABLE"
    status_code = 503


class MoneyErasurePending(GuestDomainError):
    """The consent is ended and blocks every read and write, but deleting the data failed.

    Fixed code, no detail: nothing about the cause or the data goes into the answer. The same
    withdrawal can be asked again; it runs the deletion again (#709 section 6.6).
    """

    code = "MONEY_ERASURE_PENDING"
    status_code = 503


class MoneyConsentStore(Protocol):
    async def accept(self, guest_id: UUID, version: str, now: datetime) -> UUID: ...

    async def current(self, guest_id: UUID, version: str, now: datetime) -> UUID | None: ...

    async def withdraw(self, guest_id: UUID, now: datetime) -> int: ...

    def hold(
        self, guest_id: UUID, version: str, now: datetime
    ) -> AbstractAsyncContextManager[UUID | None]: ...


@dataclass(frozen=True, slots=True)
class MoneyConsentStatus:
    version: str
    consented: bool


class MoneyConsentService:
    """Also the ``MoneyConsentChecker`` that the money API (#711) asks for the generation."""

    def __init__(self, store: MoneyConsentStore, *, enabled: bool, version: str | None) -> None:
        self._store = store
        self._enabled = enabled
        self._version = version

    @property
    def enabled(self) -> bool:
        return self._enabled

    def _open_version(self) -> str:
        if not self._enabled or self._version is None:
            raise MoneyConsentUnavailable
        return self._version

    async def accept(
        self, guest_id: UUID, requested_version: str, *, now: datetime | None = None
    ) -> None:
        current = self._open_version()
        if requested_version != current:
            raise ConsentVersionInvalid
        await self._store.accept(guest_id, current, now or datetime.now(UTC))

    async def status(self, guest_id: UUID, *, now: datetime | None = None) -> MoneyConsentStatus:
        current = self._open_version()
        generation = await self._store.current(guest_id, current, now or datetime.now(UTC))
        return MoneyConsentStatus(version=current, consented=generation is not None)

    async def withdraw(self, guest_id: UUID, *, now: datetime | None = None) -> None:
        # Never gated by the switch or the version: a person must be able to withdraw after the
        # feature is turned off or its version changed.
        await self._store.withdraw(guest_id, now or datetime.now(UTC))

    async def money_generation(self, guest_id: UUID) -> UUID | None:
        if not self._enabled or self._version is None:
            return None
        return await self._store.current(guest_id, self._version, datetime.now(UTC))

    @asynccontextmanager
    async def hold_generation(self, guest_id: UUID) -> AsyncIterator[UUID | None]:
        """The live generation with a withdrawal held off until the block ends (see
        ``hold_money_generation``). ``None`` when the switch is off or nothing is live."""

        if not self._enabled or self._version is None:
            yield None
            return
        async with self._store.hold(guest_id, self._version, datetime.now(UTC)) as generation:
            yield generation
