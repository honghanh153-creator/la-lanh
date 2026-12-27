from dataclasses import dataclass
from datetime import datetime
from typing import Protocol, runtime_checkable
from uuid import UUID

from app.domains.readings.models import (
    GenerationAttemptRecord,
    GenerationAttemptResult,
    LeasedGenerationAttempt,
    ReadingPlanRecord,
    ReadingProjectionRecord,
    ReadingRevisionRecord,
)
from app.domains.readings.money_lens import MoneyIdentity


@dataclass(frozen=True, slots=True)
class MoneyReadingStored:
    """One stored money reading as the repository returns it (new or replayed)."""

    plan: ReadingPlanRecord
    revision: ReadingRevisionRecord
    projection: ReadingProjectionRecord
    replayed: bool


@runtime_checkable
class MoneyReadingRepository(Protocol):
    """Money lens storage (#711): one transaction for lookup on every key, create, activate.

    ``identities`` holds the keyed identities under every accepted key, write key first. A
    repository that cannot do this atomically must not claim to implement it.

    ``generation`` is the consent generation the request was authorised with. Inside the owner
    locked transaction the repository checks again that it is still live and otherwise raises
    ``MoneyLensRefused(CONSENT_MISSING)`` writing nothing (#935 AC3, the fence at the commit).
    """

    async def save_or_replay_money_reading(
        self,
        *,
        plan: ReadingPlanRecord,
        revision: ReadingRevisionRecord,
        projection: ReadingProjectionRecord,
        identities: tuple[MoneyIdentity, ...],
        generation: UUID,
    ) -> MoneyReadingStored: ...


class ReadingRepository(Protocol):
    async def save_or_replay_plan(
        self, record: ReadingPlanRecord
    ) -> tuple[ReadingPlanRecord, bool]: ...

    async def save_or_replay_revision(
        self, record: ReadingRevisionRecord
    ) -> tuple[ReadingRevisionRecord, bool]: ...

    async def get_revision(
        self, guest_id: UUID, profile_id: UUID, revision_id: UUID
    ) -> ReadingRevisionRecord | None: ...

    async def get_plan(
        self, guest_id: UUID, profile_id: UUID, plan_id: UUID
    ) -> ReadingPlanRecord | None: ...

    async def first_deterministic_revision(
        self, guest_id: UUID, profile_id: UUID, plan_id: UUID
    ) -> ReadingRevisionRecord | None: ...

    async def get_or_create_projection(
        self, record: ReadingProjectionRecord
    ) -> tuple[ReadingProjectionRecord, bool]: ...

    async def activate_first(
        self,
        guest_id: UUID,
        profile_id: UUID,
        scope_key: str,
        revision_id: UUID,
    ) -> ReadingProjectionRecord: ...

    async def get_projection(
        self, guest_id: UUID, profile_id: UUID, scope_key: str
    ) -> ReadingProjectionRecord | None: ...

    async def publish_available(
        self,
        guest_id: UUID,
        profile_id: UUID,
        scope_key: str,
        revision_id: UUID,
    ) -> ReadingProjectionRecord: ...

    async def activate_available(
        self,
        guest_id: UUID,
        profile_id: UUID,
        scope_key: str,
        *,
        expected_revision_id: UUID,
        updated_at: datetime,
        expected_chart_snapshot_id: UUID | None = None,
    ) -> ReadingProjectionRecord | None: ...

    async def acknowledge_aura_transition(
        self,
        guest_id: UUID,
        profile_id: UUID,
        scope_key: str,
        *,
        expected_revision_id: UUID,
        transition_id: str,
        updated_at: datetime,
    ) -> ReadingProjectionRecord | None: ...

    async def enqueue_generation_attempt(
        self, record: GenerationAttemptRecord
    ) -> tuple[GenerationAttemptRecord, bool]: ...

    async def lease_generation_attempt(
        self, *, now: datetime, lease_for_seconds: int
    ) -> LeasedGenerationAttempt | None: ...

    async def mark_generation_request_started(
        self,
        *,
        attempt_id: UUID,
        lease_token: UUID,
        deletion_epoch: UUID,
        started_at: datetime,
    ) -> bool: ...

    async def retry_generation_attempt(
        self,
        *,
        attempt_id: UUID,
        lease_token: UUID,
        deletion_epoch: UUID,
        result: GenerationAttemptResult,
        next_attempt_at: datetime,
        updated_at: datetime,
    ) -> bool: ...

    async def fail_generation_attempt(
        self,
        *,
        attempt_id: UUID,
        lease_token: UUID,
        deletion_epoch: UUID,
        result: GenerationAttemptResult,
        updated_at: datetime,
    ) -> bool: ...

    async def finalize_generation_success(
        self,
        *,
        lease: LeasedGenerationAttempt,
        revision: ReadingRevisionRecord,
        completed_at: datetime,
    ) -> bool: ...


class ReadingProjectionRepository(Protocol):
    """Small application-facing surface; queue execution stays outside request handling."""

    async def save_or_replay_plan(
        self, record: ReadingPlanRecord
    ) -> tuple[ReadingPlanRecord, bool]: ...

    async def save_or_replay_revision(
        self, record: ReadingRevisionRecord
    ) -> tuple[ReadingRevisionRecord, bool]: ...

    async def get_revision(
        self, guest_id: UUID, profile_id: UUID, revision_id: UUID
    ) -> ReadingRevisionRecord | None: ...

    async def get_plan(
        self, guest_id: UUID, profile_id: UUID, plan_id: UUID
    ) -> ReadingPlanRecord | None: ...

    async def first_deterministic_revision(
        self, guest_id: UUID, profile_id: UUID, plan_id: UUID
    ) -> ReadingRevisionRecord | None:
        """The oldest deterministic revision of a plan: the card that plan was first served as."""
        ...

    async def get_or_create_projection(
        self, record: ReadingProjectionRecord
    ) -> tuple[ReadingProjectionRecord, bool]: ...

    async def activate_first(
        self,
        guest_id: UUID,
        profile_id: UUID,
        scope_key: str,
        revision_id: UUID,
    ) -> ReadingProjectionRecord:
        """Activate ``revision_id`` only while the projection has no active revision.

        Never records an available update, so the first writer of a scope wins atomically.
        """
        ...

    async def get_projection(
        self, guest_id: UUID, profile_id: UUID, scope_key: str
    ) -> ReadingProjectionRecord | None: ...

    async def publish_available(
        self,
        guest_id: UUID,
        profile_id: UUID,
        scope_key: str,
        revision_id: UUID,
    ) -> ReadingProjectionRecord: ...

    async def activate_available(
        self,
        guest_id: UUID,
        profile_id: UUID,
        scope_key: str,
        *,
        expected_revision_id: UUID,
        updated_at: datetime,
        expected_chart_snapshot_id: UUID | None = None,
    ) -> ReadingProjectionRecord | None: ...

    async def acknowledge_aura_transition(
        self,
        guest_id: UUID,
        profile_id: UUID,
        scope_key: str,
        *,
        expected_revision_id: UUID,
        transition_id: str,
        updated_at: datetime,
    ) -> ReadingProjectionRecord | None: ...

    async def enqueue_generation_attempt(
        self, record: GenerationAttemptRecord
    ) -> tuple[GenerationAttemptRecord, bool]: ...


class GenerationWorkerRepository(Protocol):
    """Worker-only queue surface; excludes projection request APIs."""

    async def lease_generation_attempt(
        self, *, now: datetime, lease_for_seconds: int
    ) -> LeasedGenerationAttempt | None: ...

    async def mark_generation_request_started(
        self,
        *,
        attempt_id: UUID,
        lease_token: UUID,
        deletion_epoch: UUID,
        started_at: datetime,
    ) -> bool: ...

    async def retry_generation_attempt(
        self,
        *,
        attempt_id: UUID,
        lease_token: UUID,
        deletion_epoch: UUID,
        result: GenerationAttemptResult,
        next_attempt_at: datetime,
        updated_at: datetime,
    ) -> bool: ...

    async def fail_generation_attempt(
        self,
        *,
        attempt_id: UUID,
        lease_token: UUID,
        deletion_epoch: UUID,
        result: GenerationAttemptResult,
        updated_at: datetime,
    ) -> bool: ...

    async def finalize_generation_success(
        self,
        *,
        lease: LeasedGenerationAttempt,
        revision: ReadingRevisionRecord,
        completed_at: datetime,
    ) -> bool: ...
