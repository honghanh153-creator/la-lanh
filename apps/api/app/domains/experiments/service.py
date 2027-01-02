from dataclasses import replace
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from app.domains.experiments.errors import ExperimentConflict, ExperimentTargetNotFound
from app.domains.experiments.models import DailyExperiment, ExperimentDraft, ExperimentOutcome
from app.domains.experiments.repository import ExperimentRepository
from app.domains.guest.errors import ConsentVersionInvalid
from app.domains.readings.models import BackgroundLens


class ExperimentService:
    CONSENT_VERSION = "action-experiment-v1"
    # Expires six hours before 30 days so the six-hourly cleanup normally removes it within 30
    # days. This is not a hard bound: cleanup skips an owner while a rewrite send fence is open
    # (history/postgres.py _busy), so physical deletion can come later (audit P05).
    RETENTION_WINDOW = timedelta(days=29, hours=18)

    def __init__(self, repository: ExperimentRepository) -> None:
        self._repository = repository

    async def choose(
        self,
        *,
        guest_id: UUID,
        daily_note_id: UUID,
        revision_id: UUID,
        background_lens: BackgroundLens | None,
        action_key: str,
        consent_version: str,
        expected_experiment_id: UUID | None = None,
        expected_version: int | None = None,
        now: datetime | None = None,
    ) -> DailyExperiment:
        if consent_version != self.CONSENT_VERSION:
            raise ConsentVersionInvalid
        if (expected_experiment_id is None) != (expected_version is None):
            raise ExperimentConflict
        if len(action_key) != 64:
            raise ExperimentConflict
        current = now or datetime.now(UTC)
        draft = ExperimentDraft(
            id=uuid4(),
            guest_id=guest_id,
            daily_note_id=daily_note_id,
            revision_id=revision_id,
            background_lens=background_lens or BackgroundLens.AUTO,
            action_key=action_key,
            created_at=current,
            expires_at=current + self.RETENTION_WINDOW,
        )
        # The app does not send the angle (US-30 AC-LC-07). The repository only accepts the angle
        # of the revision's own plan and writes nothing for any other, so try them in turn. The
        # money reading is never kept (#709 section 2), so it is not one of them.
        angles = (
            (background_lens,)
            if background_lens
            else tuple(lens for lens in BackgroundLens if lens is not BackgroundLens.MONEY)
        )
        for angle in angles:
            try:
                return await self._repository.choose_with_consent(
                    replace(draft, background_lens=angle),
                    consent_version=consent_version,
                    expected_experiment_id=expected_experiment_id,
                    expected_version=expected_version,
                )
            except ExperimentTargetNotFound:
                continue
        raise ExperimentTargetNotFound

    async def current(
        self, guest_id: UUID, *, now: datetime | None = None
    ) -> DailyExperiment | None:
        return await self._repository.current(guest_id, now=now or datetime.now(UTC))

    async def undo(
        self,
        guest_id: UUID,
        *,
        experiment_id: UUID,
        expected_version: int,
        now: datetime | None = None,
    ) -> None:
        if expected_version < 1 or not await self._repository.undo(
            guest_id,
            experiment_id=experiment_id,
            expected_version=expected_version,
            now=now or datetime.now(UTC),
        ):
            raise ExperimentConflict

    async def reflect(
        self,
        guest_id: UUID,
        *,
        experiment_id: UUID,
        expected_version: int,
        outcome: ExperimentOutcome,
        now: datetime | None = None,
    ) -> DailyExperiment:
        if expected_version < 1:
            raise ExperimentConflict
        record = await self._repository.reflect(
            guest_id,
            experiment_id=experiment_id,
            expected_version=expected_version,
            outcome=outcome,
            now=now or datetime.now(UTC),
        )
        if record is None:
            raise ExperimentConflict
        return record

    async def cleanup(self, *, batch_size: int = 500, now: datetime | None = None) -> int:
        if batch_size < 1 or batch_size > 1000:
            raise ValueError("batch_size must be between 1 and 1000")
        return await self._repository.purge_expired(
            now=now or datetime.now(UTC),
            batch_size=batch_size,
        )
