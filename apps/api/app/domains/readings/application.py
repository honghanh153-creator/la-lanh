from __future__ import annotations

import logging
import re
from asyncio import to_thread
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from hashlib import sha256
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import (
    DateOnlySunResult,
    NatalChart,
    TimePrecision,
    Tradition,
    TransitToNatalSnapshot,
)
from app.domains.birth.models import BirthSnapshotRecord
from app.domains.content_rewrite.service import ContentRewriteService
from app.domains.readings.companion import COMPANION_ISSUE_LINES, companion_issue_entry
from app.domains.readings.companion_pool import (
    AUTHORED_PAIR,
    companion_pairs_after,
    line_memory_approved,
)
from app.domains.readings.daily_psychology import (
    DAILY_PSYCHOLOGY_MATRIX_VERSION,
    StaleDailySelection,
)
from app.domains.readings.daily_rotation import (
    VARIETY_KEY_VERSION,
    daily_variety_seed,
    day_index,
)
from app.domains.readings.daily_topics import TOPIC_WINDOW_DAYS, block_start
from app.domains.readings.date_only_sky import local_day_sky_contacts
from app.domains.readings.gates import evaluate_candidate
from app.domains.readings.lighter_action import (
    issue_key_of,
    lighter_action_projection,
    mood_action_projection,
)
from app.domains.readings.models import (
    LINE_PAIR_CANDIDATE_SCHEMA_VERSION,
    AuraTransitionProjection,
    AuraUnlockLayer,
    AvailableReadingUpdate,
    BackgroundLens,
    CandidateEvaluation,
    ClaimTemplateId,
    DailyVariety,
    EvidenceClaim,
    EvidenceDisclosure,
    FactorSource,
    GenerationAttemptRecord,
    LaLineProjection,
    PlanMode,
    ProfileReadiness,
    ReadingCandidate,
    ReadingContentProjection,
    ReadingEvidenceProjection,
    ReadingPlan,
    ReadingPlanRecord,
    ReadingProjection,
    ReadingProjectionRecord,
    ReadingPurpose,
    ReadingRevisionRecord,
    ReadingRevisionSource,
    ReadingSectionsProjection,
    canonical_gate_policy_version,
    canonical_generation_key,
    canonical_lens_variant,
    canonical_projection_scope_key,
    canonical_reading_plan_key,
    canonical_reading_revision_key,
    experiment_projection_for,
)
from app.domains.readings.money_lens import (
    MoneyAuthorization,
    MoneyContent,
    MoneyIdentity,
    MoneyScope,
    overlay_money,
    stored_copy,
)
from app.domains.readings.no_repeat import (
    NO_REPEAT_TOPICS,
    NO_REPEAT_WINDOW_DAYS,
    wheel_action_slot,
    wheel_applies,
)
from app.domains.readings.no_repeat_catalog import NO_REPEAT_EDITION
from app.domains.readings.no_repeat_edition import edition_ready
from app.domains.readings.planner import ReadingPlanner
from app.domains.readings.quiet_copy import quiet_copy_approved
from app.domains.readings.quiet_day import quiet_day
from app.domains.readings.renderers import (
    JYOTISH_MEANINGS_VERSION,
    DeterministicVietnameseRenderer,
)
from app.domains.readings.repository import MoneyReadingRepository, ReadingProjectionRepository
from app.domains.readings.review_agent import BANNED_CORE_FRAGMENTS
from app.domains.readings.rewrite import (
    compile_daily_rewrite_request,
    compile_reading_rewrite_request,
)
from app.domains.readings.situation_variants import situation_variants_for
from app.domains.readings.student_support import alone_action_projection, common_line_for
from app.domains.readings.voice import ReadingVoice, voice_from_baseline

logger = logging.getLogger(__name__)

MVP_TIMEZONE = "Asia/Ho_Chi_Minh"
DAILY_OBSERVED_HOUR_UTC = 12
# v5: non-Daily default lens names house meanings (PR #215); same plan key, new prose.
DETERMINISTIC_CONTENT_VERSION = "deterministic-reading-v5"
_TRANSIT_PURPOSES = {
    ReadingPurpose.DAILY_NOTE,
    ReadingPurpose.PERSONALIZED_SKY,
}


class ReadingApplicationError(RuntimeError):
    """Safe application-boundary failure with no candidate content attached."""


class ReadingContentRejected(ReadingApplicationError):
    """A candidate failed one or more publication gates and was not stored."""


class ReadingActivationConflict(ReadingApplicationError):
    """The requested update is stale, absent, or outside the owner's projection."""


class ReadingApplicationService:
    def __init__(
        self,
        repository: ReadingProjectionRepository,
        engine: NatalChartEngine | None = None,
        *,
        planner: ReadingPlanner | None = None,
        renderer: DeterministicVietnameseRenderer | None = None,
        generation_enabled: bool = False,
        generation_provider: str = "disabled",
        generation_model: str = "disabled",
        generation_prompt_version: str = "disabled",
        rewrite_prompt_version: str = "surface-rewrite-v5",
        generation_max_attempts: int = 2,
        content_rewrite_service: ContentRewriteService | None = None,
        daily_variety_key: bytes | None = None,
        daily_variety_from: date | None = None,
        daily_topic_schedule_from: date | None = None,
        daily_date_only_sky_from: date | None = None,
        keep_action_all_profiles: bool = False,
        daily_quiet_days: bool = False,
        daily_no_repeat_from: date | None = None,
        daily_la_line_memory: bool = False,
    ) -> None:
        self._repository = repository
        self._engine = engine
        self._planner = planner or ReadingPlanner()
        self._renderer = renderer or DeterministicVietnameseRenderer()
        self._generation_enabled = generation_enabled
        self._generation_provider = generation_provider
        self._generation_model = generation_model
        self._generation_prompt_version = generation_prompt_version
        self._rewrite_prompt_version = rewrite_prompt_version
        self._generation_max_attempts = generation_max_attempts
        self._content_rewrite_service = content_rewrite_service
        self._daily_variety_key = daily_variety_key
        self._daily_variety_from = daily_variety_from
        # Topic anti-repeat (plan 2026-11-21): first Daily date that chooses its situation against
        # the recomputed 7-day block instead of the top-3 rotation. Unset keeps the old rotation.
        self._daily_topic_schedule_from = daily_topic_schedule_from
        # Date-only sky (#841 follow-up, US-21 AC07): first date on which a birth-date-only Daily
        # also reads today's whole-sign contacts to the Sun sign. Needs the topic schedule (its
        # pool then changes by day). Unset keeps the fixed date-only pool.
        self._daily_date_only_sky_from = daily_date_only_sky_from
        # #716: off until the owner turns it on (R2 kind 4, new personal-data collection). Off,
        # only an exact-time full synthesis offers the Daily action to keep, as before.
        self._keep_action_all_profiles = keep_action_all_profiles
        self._daily_quiet_days = daily_quiet_days
        # No line of the Daily back within 30 days (``no_repeat``): first date on the wheel. Needs
        # every line of the edition approved (``edition_ready``); until then, and unset, nothing
        # changes.
        self._daily_no_repeat_from = daily_no_repeat_from
        # W1 (owner, 17.11.2026; #626): a new Daily card takes the line after the one the reader's
        # device says Lá showed last for that issue. Off by default. See `_line_memory_on`.
        self._daily_la_line_memory = daily_la_line_memory

    async def project(
        self,
        *,
        guest_id: UUID,
        snapshot: BirthSnapshotRecord,
        purpose: ReadingPurpose,
        chart: DateOnlySunResult | NatalChart | None = None,
        requested_at: datetime | None = None,
        external_generation_authorized: bool = False,
        background_lens: BackgroundLens | None = None,
        voice: ReadingVoice = ReadingVoice.DIRECT,
        line_memory: Mapping[str, str] | None = None,
    ) -> ReadingProjection:
        """Owner projection; ``voice`` is read-time presentation and is never persisted.

        ``line_memory`` is what the reader's device sent for this request (issue to the pair id
        Lá showed last, #626). It only picks the line of a card that does not exist yet; it is
        never stored, logged or passed on. A caller that has none starts the issue afresh.
        """

        if snapshot.guest_id != guest_id:
            raise ReadingActivationConflict
        source_chart = chart or snapshot.result
        current = _aware_utc(requested_at or datetime.now(UTC))
        local_date, observed_at = _scope_time(purpose, snapshot.created_at, current)
        editorial_seed = local_date.isoformat() if purpose is ReadingPurpose.DAILY_NOTE else None
        rotation = self._rotation_applies(purpose, local_date)
        scope_key = _scope_key(source_chart, purpose, local_date, observed_at, background_lens)
        frozen = await self._frozen_daily_plan(guest_id, snapshot, scope_key) if rotation else None
        replayed = (
            await self._replay_revision(guest_id, snapshot, frozen, current)
            if frozen is not None
            else None
        )
        if replayed is not None:
            plan, plan_record, candidate, revision = replayed
        else:
            if frozen is not None:
                daily_variety = frozen.plan_record.plan.daily_variety
            elif rotation:
                daily_variety = await self._daily_variety(
                    guest_id, snapshot.profile_id, source_chart, local_date, background_lens
                )
            else:
                daily_variety = None
            transits, earlier_transits = await self._daily_sky(
                source_chart, purpose, observed_at, daily_variety
            )
            plan, plan_record, candidate, revision = await self._deterministic_revision(
                guest_id=guest_id,
                snapshot=snapshot,
                source_chart=source_chart,
                purpose=purpose,
                transits=transits,
                earlier_transits=earlier_transits,
                editorial_seed=editorial_seed,
                background_lens=background_lens,
                daily_variety=daily_variety,
                current=current,
                line_memory=line_memory,
            )
        lens_variant = canonical_lens_variant(plan.background_lens)

        projection, _ = await self._repository.get_or_create_projection(
            ReadingProjectionRecord(
                id=uuid4(),
                guest_id=guest_id,
                profile_id=snapshot.profile_id,
                scope_key=scope_key,
                purpose=purpose,
                tradition=plan.tradition,
                config_hash=plan.config_hash,
                lens_variant=lens_variant,
                local_date=local_date,
                timezone_name=MVP_TIMEZONE,
                observed_at=observed_at,
                created_at=current,
                updated_at=current,
            )
        )
        if rotation and frozen is None:
            # First writer wins: a fresh reading only activates an empty projection. When a
            # concurrent request activated first, this request replays the winner's whole
            # accepted plan (not just its rotation inputs), so a different transit result
            # or a natal-only fallback here never becomes a same-day update.
            projection = await self._repository.activate_first(
                guest_id, snapshot.profile_id, projection.scope_key, revision.id
            )
            if projection.active_revision_id != revision.id:
                winner = await self._frozen_daily_plan(guest_id, snapshot, scope_key)
                won = (
                    await self._replay_revision(guest_id, snapshot, winner, current)
                    if winner is not None
                    else None
                )
                if won is not None:
                    plan, plan_record, candidate, revision = won
        projection = await self._repository.publish_available(
            guest_id,
            snapshot.profile_id,
            projection.scope_key,
            revision.id,
        )
        if projection.active_revision_id != revision.id:
            active_record = (
                await self._repository.get_revision(
                    guest_id,
                    snapshot.profile_id,
                    projection.active_revision_id,
                )
                if projection.active_revision_id is not None
                else None
            )
            if active_record is not None and _requires_forced_copy_repair(
                active_record,
                revision,
            ):
                repaired = await self._repository.activate_available(
                    guest_id,
                    snapshot.profile_id,
                    projection.scope_key,
                    expected_revision_id=revision.id,
                    updated_at=current,
                )
                if repaired is not None:
                    projection = repaired
        await self._optional_enqueue(
            plan_record,
            projection,
            candidate,
            current,
            external_generation_authorized=external_generation_authorized,
        )
        return await self._hydrate(
            guest_id,
            snapshot.profile_id,
            projection,
            voice=voice,
            deterministic_baseline=revision,
            current_snapshot_id=snapshot.id,
        )

    async def project_money(
        self,
        *,
        guest_id: UUID,
        snapshot: BirthSnapshotRecord,
        authorization: MoneyAuthorization,
        requested_at: datetime | None = None,
    ) -> ReadingProjection:
        """The money reading of today: stored encrypted under keyed identities, replayed exactly.

        The facts are the ordinary Daily plan's (US-03 AC22); only the wording and the two
        small actions are the approved copy, deterministic and never sent to any provider. The
        reading is looked up under every accepted key first, so the version the user saw comes
        back unchanged (also after the approved copy or a key changed). Every refusal happens
        before this call (``authorize_money``); anything unclear here raises and writes nothing
        outside one repository transaction.
        """

        repository = self._repository
        if not isinstance(repository, MoneyReadingRepository):
            raise ReadingApplicationError("money reading storage is unavailable")
        base = await self.project(
            guest_id=guest_id,
            snapshot=snapshot,
            purpose=ReadingPurpose.DAILY_NOTE,
            requested_at=requested_at,
            background_lens=None,
            external_generation_authorized=False,
            voice=ReadingVoice.DIRECT,
        )
        base_projection = await repository.get_projection(
            guest_id, snapshot.profile_id, base.scope_key
        )
        base_revision = await repository.get_revision(
            guest_id, snapshot.profile_id, base.active.revision_id
        )
        if base_projection is None or base_revision is None:
            raise ReadingApplicationError("the Daily reading is unavailable")
        base_plan = await self._revision_plan(guest_id, snapshot.profile_id, base_revision)
        if base_plan is None or base_plan.chart_snapshot_id != snapshot.id:
            raise ReadingApplicationError("the Daily plan is not on the current chart")
        # Deterministic content only: an earlier AI rewrite of the Daily is never the base.
        try:
            candidate = self._renderer.render(base_plan.plan)
        except StaleDailySelection as error:
            raise ReadingApplicationError("the Daily plan can no longer be rendered") from error
        evaluation = evaluate_candidate(base_plan.plan, candidate)
        if not evaluation.accepted or evaluation.publishable_candidate is None:
            raise ReadingContentRejected
        copy = authorization.copy
        money_candidate = ReadingCandidate.model_validate(
            {
                **evaluation.publishable_candidate.model_dump(mode="json"),
                "manifestation": copy.note,
                "micro_action": copy.action,
                "money_light": copy.light,
            }
        )
        money_evaluation = CandidateEvaluation(
            accepted=True, reports=evaluation.reports, publishable_candidate=money_candidate
        )
        money_plan = base_plan.plan.model_copy(
            update={
                "background_lens": BackgroundLens.MONEY,
                "money_situation": authorization.situation,
            }
        )
        current = _aware_utc(requested_at or datetime.now(UTC))
        scope = MoneyScope(
            owner=guest_id,
            profile=snapshot.profile_id,
            generation=authorization.generation,
            source=snapshot.id,
            moment="|".join(
                (
                    base_projection.local_date.isoformat(),
                    base_projection.timezone_name,
                    base_projection.observed_at.astimezone(UTC).isoformat(),
                )
            ),
            purpose=ReadingPurpose.DAILY_NOTE.value,
            situation=authorization.situation.value,
        )
        gate_policy = canonical_gate_policy_version(money_evaluation)
        versions = (
            ReadingRevisionSource.DETERMINISTIC.value,
            money_candidate.renderer_version,
            DETERMINISTIC_CONTENT_VERSION,
            money_candidate.schema_version,
            money_plan.rules_version,
            gate_policy,
        )
        identities = authorization.ring.identities(
            scope,
            plan_json=money_plan.model_dump_json(exclude_none=False),
            content=MoneyContent(
                versions=versions, accepted_json=money_candidate.model_dump_json()
            ),
        )
        write = identities[0]
        stored = await repository.save_or_replay_money_reading(
            generation=authorization.generation,
            plan=ReadingPlanRecord(
                id=uuid4(),
                guest_id=guest_id,
                profile_id=snapshot.profile_id,
                chart_snapshot_id=snapshot.id,
                source_revision=snapshot.profile_revision,
                plan_key=write.plan_key,
                plan=money_plan,
                created_at=current,
            ),
            revision=ReadingRevisionRecord(
                id=uuid4(),
                guest_id=guest_id,
                profile_id=snapshot.profile_id,
                plan_id=uuid4(),  # replaced by the repository with the stored plan's id
                revision_key=write.revision_key,
                source=ReadingRevisionSource.DETERMINISTIC,
                renderer_version=money_candidate.renderer_version,
                content_version=DETERMINISTIC_CONTENT_VERSION,
                schema_version=money_candidate.schema_version,
                rules_version=money_plan.rules_version,
                gate_policy_version=gate_policy,
                evaluation=money_evaluation,
                created_at=current,
            ),
            projection=ReadingProjectionRecord(
                id=uuid4(),
                guest_id=guest_id,
                profile_id=snapshot.profile_id,
                scope_key=write.scope_key,
                purpose=ReadingPurpose.DAILY_NOTE,
                tradition=money_plan.tradition,
                config_hash=money_plan.config_hash,
                lens_variant=write.lens_variant,
                local_date=base_projection.local_date,
                timezone_name=base_projection.timezone_name,
                observed_at=base_projection.observed_at,
                created_at=current,
                updated_at=current,
            ),
            identities=identities,
        )
        stored_candidate = stored.revision.evaluation.publishable_candidate
        stored_copy_ = stored_copy(stored_candidate) if stored_candidate is not None else None
        if (
            stored_candidate is None
            or stored_copy_ is None
            or stored.plan.plan.money_situation is None
        ):
            raise ReadingApplicationError("stored money reading is not a money reading")
        # Re-derive every identity from the decrypted content with the accepted keys: a row no
        # key reproduces is refused, never shown (rotation, tampering, another owner's row).
        checked = authorization.ring.verify(
            MoneyScope(
                owner=guest_id,
                profile=snapshot.profile_id,
                generation=authorization.generation,
                source=snapshot.id,
                moment=scope.moment,
                purpose=scope.purpose,
                situation=stored.plan.plan.money_situation.value,
            ),
            plan_json=stored.plan.plan.model_dump_json(exclude_none=False),
            content=MoneyContent(
                versions=(
                    stored.revision.source.value,
                    stored.revision.renderer_version,
                    stored.revision.content_version,
                    stored.revision.schema_version,
                    stored.revision.rules_version,
                    stored.revision.gate_policy_version,
                ),
                accepted_json=stored_candidate.model_dump_json(),
            ),
            stored=MoneyIdentity(
                key_id="",
                lens_variant=stored.projection.lens_variant or "",
                scope_key=stored.projection.scope_key,
                plan_key=stored.plan.plan_key,
                revision_key=stored.revision.revision_key,
            ),
        )
        if checked is None:
            raise ReadingApplicationError("stored money reading does not match an accepted key")
        shown = await self._hydrate(
            guest_id,
            snapshot.profile_id,
            stored.projection.model_copy(
                update={"active_revision_id": stored.revision.id, "available_revision_id": None}
            ),
            voice=ReadingVoice.DIRECT,
            current_snapshot_id=snapshot.id,
        )
        return overlay_money(shown, stored_copy_)

    async def _deterministic_revision(
        self,
        *,
        guest_id: UUID,
        snapshot: BirthSnapshotRecord,
        source_chart: DateOnlySunResult | NatalChart,
        purpose: ReadingPurpose,
        transits: TransitToNatalSnapshot | None,
        earlier_transits: tuple[TransitToNatalSnapshot, ...],
        editorial_seed: str | None,
        background_lens: BackgroundLens | None,
        daily_variety: DailyVariety | None,
        current: datetime,
        line_memory: Mapping[str, str] | None = None,
    ) -> tuple[ReadingPlan, ReadingPlanRecord, ReadingCandidate, ReadingRevisionRecord]:
        """Plan, render, gate and store one deterministic revision (replays by key)."""

        plan = self._planner.plan(
            source_chart,
            purpose=purpose,
            transits=transits,
            earlier_transits=earlier_transits,
            editorial_seed=editorial_seed,
            background_lens=background_lens,
            daily_variety=daily_variety,
        )
        plan_record, known = await self._repository.save_or_replay_plan(
            ReadingPlanRecord(
                id=uuid4(),
                guest_id=guest_id,
                profile_id=snapshot.profile_id,
                chart_snapshot_id=snapshot.id,
                source_revision=snapshot.profile_revision,
                plan_key=canonical_reading_plan_key(plan, chart_snapshot_id=snapshot.id),
                plan=plan,
                created_at=current,
            )
        )

        candidate = self._renderer.render(plan_record.plan)
        evaluation = evaluate_candidate(plan_record.plan, candidate)
        if (
            not evaluation.accepted
            and candidate.transit is not None
            and plan_record.plan.daily_selection is not None
        ):
            # B1b: never keep wording whose reason was removed. Re-plan from the
            # natal chart alone; a supported natal situation stays the same, a
            # transit-driven one is replaced. The fallback plan gets its own key.
            logger.info("Daily transit rejected; falling back to a natal-only plan")
            plan = self._planner.plan(
                source_chart,
                purpose=purpose,
                transits=None,
                editorial_seed=editorial_seed,
                background_lens=background_lens,
                daily_variety=daily_variety,
            )
            plan_record, known = await self._repository.save_or_replay_plan(
                ReadingPlanRecord(
                    id=uuid4(),
                    guest_id=guest_id,
                    profile_id=snapshot.profile_id,
                    chart_snapshot_id=snapshot.id,
                    source_revision=snapshot.profile_revision,
                    plan_key=canonical_reading_plan_key(plan, chart_snapshot_id=snapshot.id),
                    plan=plan,
                    created_at=current,
                )
            )
            candidate = self._renderer.render(plan_record.plan)
            evaluation = evaluate_candidate(plan_record.plan, candidate)
        elif not evaluation.accepted and candidate.transit is not None:
            transit_ids = {
                factor.id
                for factor in plan_record.plan.factors
                if factor.source is FactorSource.TRANSIT
            }
            candidate = candidate.model_copy(
                update={
                    "transit": None,
                    "evidence": EvidenceDisclosure(
                        claims=tuple(
                            claim
                            for claim in candidate.evidence.claims
                            if claim.factor_ref not in transit_ids
                        ),
                    ),
                }
            )
            evaluation = evaluate_candidate(plan_record.plan, candidate)
        if not evaluation.accepted or evaluation.publishable_candidate is None:
            gate_failures = {
                report.gate.value: [code.value for code in report.failure_codes]
                for report in evaluation.reports
                if report.failure_codes
            }
            section_word_counts = [
                len(re.findall(r"\b\w+\b", section)) for section in candidate.all_user_prose
            ]
            logger.warning(
                "Reading candidate rejected before persistence: purpose=%s mode=%s "
                "failures=%s section_word_counts=%s",
                purpose.value,
                plan.mode.value,
                gate_failures,
                section_word_counts,
            )
            raise ReadingContentRejected

        # Lá's line comes last, on the card that passed the gates with its final issue. A plan
        # that was already served once keeps the line it was served with, whatever the device
        # says now; only a card nobody has seen takes the next line.
        served = (
            await self._repository.first_deterministic_revision(
                guest_id, snapshot.profile_id, plan_record.id
            )
            if known and daily_variety is not None
            else None
        )
        if served is not None:
            candidate, evaluation = _with_stored_line(
                plan_record.plan, candidate, evaluation, served
            )
        elif (
            daily_variety is not None
            and self._line_memory_on()
            and not wheel_applies(daily_variety, background_lens)
        ):
            # A card of the no-repeat edition already has the line of its day (`no_repeat`).
            candidate, evaluation = _with_next_line(
                plan_record.plan, candidate, evaluation, daily_variety, line_memory
            )
        revision = await self._store_revision(
            guest_id, snapshot, plan_record, candidate, evaluation, current
        )
        return plan, plan_record, candidate, revision

    async def _replay_revision(
        self,
        guest_id: UUID,
        snapshot: BirthSnapshotRecord,
        frozen: _FrozenDaily,
        current: datetime,
    ) -> tuple[ReadingPlan, ReadingPlanRecord, ReadingCandidate, ReadingRevisionRecord] | None:
        """Re-render an accepted plan exactly as stored: its selection, factors, transit and the
        line of Lá it was served with (#626), also after ``daily_la_line_memory`` is turned off.

        Nothing is recomputed from this request's engine results. ``None`` when the stored
        plan no longer renders or passes the gates under current rules.
        """

        plan_record = frozen.plan_record
        try:
            candidate = self._renderer.render(plan_record.plan)
        except StaleDailySelection:
            return None
        evaluation = evaluate_candidate(plan_record.plan, candidate)
        if not evaluation.accepted or evaluation.publishable_candidate is None:
            return None
        # A generated card has no pair id of its own; its plan's first deterministic card does.
        served = (
            frozen.active
            if frozen.active.source is ReadingRevisionSource.DETERMINISTIC
            else await self._repository.first_deterministic_revision(
                guest_id, snapshot.profile_id, plan_record.id
            )
        )
        if served is not None:
            candidate, evaluation = _with_stored_line(
                plan_record.plan, candidate, evaluation, served
            )
        revision = await self._store_revision(
            guest_id, snapshot, plan_record, candidate, evaluation, current
        )
        return plan_record.plan, plan_record, candidate, revision

    async def _store_revision(
        self,
        guest_id: UUID,
        snapshot: BirthSnapshotRecord,
        plan_record: ReadingPlanRecord,
        candidate: ReadingCandidate,
        evaluation: CandidateEvaluation,
        current: datetime,
    ) -> ReadingRevisionRecord:
        source = ReadingRevisionSource.DETERMINISTIC
        gate_policy_version = canonical_gate_policy_version(evaluation)
        content_version = _content_version(candidate)
        revision, _ = await self._repository.save_or_replay_revision(
            ReadingRevisionRecord(
                id=uuid4(),
                guest_id=guest_id,
                profile_id=snapshot.profile_id,
                plan_id=plan_record.id,
                revision_key=canonical_reading_revision_key(
                    plan_key=plan_record.plan_key,
                    source=source,
                    renderer_version=candidate.renderer_version,
                    content_version=content_version,
                    schema_version=candidate.schema_version,
                    rules_version=plan_record.plan.rules_version,
                    gate_policy_version=gate_policy_version,
                ),
                source=source,
                renderer_version=candidate.renderer_version,
                content_version=content_version,
                schema_version=candidate.schema_version,
                rules_version=plan_record.plan.rules_version,
                gate_policy_version=gate_policy_version,
                evaluation=evaluation,
                created_at=current,
            )
        )
        return revision

    def _line_memory_on(self) -> bool:
        """Lines are picked by device memory, and their ids sent, only while the setting is on
        and the owner's sentence about that memory is approved (fail closed)."""

        return self._daily_la_line_memory and line_memory_approved()

    def _rotation_applies(self, purpose: ReadingPurpose, local_date: date) -> bool:
        return (
            purpose is ReadingPurpose.DAILY_NOTE
            and self._daily_variety_key is not None
            and self._daily_variety_from is not None
            and local_date >= self._daily_variety_from
        )

    async def _frozen_daily_plan(
        self, guest_id: UUID, snapshot: BirthSnapshotRecord, scope_key: str
    ) -> _FrozenDaily | None:
        """The accepted plan already served for this exact scope, if it must be replayed (AC04).

        Today's active reading for the same chart snapshot is replayed whole: its
        ``DailyVariety`` (or none, for a note served before the rotation started), its
        ``DailySelection`` and its chosen factors and transit. Key material, late D-1 history,
        a restart, a transient transit failure or a racing request never change an opened
        note. A changed chart snapshot or catalog version is an intentional update and
        returns ``None`` so a fresh plan is chosen.
        """

        projection = await self._repository.get_projection(guest_id, snapshot.profile_id, scope_key)
        if projection is None or projection.active_revision_id is None:
            return None
        revision = await self._repository.get_revision(
            guest_id, snapshot.profile_id, projection.active_revision_id
        )
        plan_record = (
            await self._repository.get_plan(guest_id, snapshot.profile_id, revision.plan_id)
            if revision is not None
            else None
        )
        if revision is None or plan_record is None or plan_record.chart_snapshot_id != snapshot.id:
            return None
        variety = plan_record.plan.daily_variety
        if variety is not None and variety.catalog_version != DAILY_PSYCHOLOGY_MATRIX_VERSION:
            return None
        return _FrozenDaily(plan_record=plan_record, active=revision)

    async def _daily_variety(
        self,
        guest_id: UUID,
        profile_id: UUID,
        chart: DateOnlySunResult | NatalChart,
        local_date: date,
        background_lens: BackgroundLens | None,
    ) -> DailyVariety:
        """Fresh B3-1a rotation inputs for a day without a served reading (AC01, AC05)."""

        if self._daily_variety_key is None:  # pragma: no cover - guarded by _rotation_applies
            raise RuntimeError("daily rotation needs a selection key")
        edition, edition_day = self._no_repeat_edition(local_date)
        if edition is not None and background_lens in (None, BackgroundLens.AUTO):
            return DailyVariety(
                key_version=VARIETY_KEY_VERSION,
                catalog_version=DAILY_PSYCHOLOGY_MATRIX_VERSION,
                seed=daily_variety_seed(
                    self._daily_variety_key, profile_id, DAILY_PSYCHOLOGY_MATRIX_VERSION
                ),
                day_index=day_index(local_date),
                no_repeat_edition=edition,
                no_repeat_day=edition_day,
            )
        return DailyVariety(
            key_version=VARIETY_KEY_VERSION,
            catalog_version=DAILY_PSYCHOLOGY_MATRIX_VERSION,
            seed=daily_variety_seed(
                self._daily_variety_key, profile_id, DAILY_PSYCHOLOGY_MATRIX_VERSION
            ),
            day_index=day_index(local_date),
            recent_issue_keys=(
                ()
                if self._topic_schedule_applies(local_date)
                else await self._guard_issue_keys(profile_id, chart, local_date, background_lens)
            ),
            topic_history=await self._topic_history(profile_id, chart, local_date, background_lens),
            sky_contacts=self._sky_contacts(chart, local_date),
            # A lens keeps its own rotation, but its plan names the facts of today's wheel topic.
            no_repeat_edition=edition,
            no_repeat_day=edition_day,
        )

    def _no_repeat_edition(self, local_date: date) -> tuple[int, int] | tuple[None, None]:
        """The edition of ``local_date`` and the day of its walk, or neither."""

        first_day = self._daily_no_repeat_from
        if first_day is None or local_date < first_day or not edition_ready():
            return None, None
        return NO_REPEAT_EDITION, (local_date - first_day).days

    def _sky_contacts(
        self, chart: DateOnlySunResult | NatalChart, local_date: date
    ) -> tuple[str, ...] | None:
        """Today's whole-sign contacts to a certain date-only Sun sign, from public positions at
        the start and the end of the local day; ``None`` when the date-only sky does not apply.

        The sky is an extra: when its positions cannot be calculated the day falls back to the
        plain date-only Daily (``None``), like ``_optional_transits``, for the day served and for
        an earlier day recomputed for the topic history alike."""

        if (
            self._daily_date_only_sky_from is None
            or local_date < self._daily_date_only_sky_from
            or not self._topic_schedule_applies(local_date)
            or self._engine is None
            or not isinstance(chart, DateOnlySunResult)
            or chart.status != "certain"
            or chart.sign is None
        ):
            return None
        try:
            return local_day_sky_contacts(
                chart.sign.value,
                local_date,
                self._engine.transiting_positions,
                ZoneInfo(MVP_TIMEZONE),
            )
        except Exception:
            # Only the local date is logged: public sky, nothing about the reader.
            logger.exception(
                "Date-only sky calculation failed; continuing with the plain date-only Daily",
                extra={"local_date": local_date.isoformat()},
            )
            return None

    def _topic_schedule_applies(self, local_date: date) -> bool:
        return (
            self._daily_topic_schedule_from is not None
            and local_date >= self._daily_topic_schedule_from
        )

    async def _topic_history(
        self,
        profile_id: UUID,
        chart: DateOnlySunResult | NatalChart,
        local_date: date,
        background_lens: BackgroundLens | None,
    ) -> tuple[str, ...] | None:
        """The situations this reader's earlier days of the 7-day block were given (plan
        2026-11-21, US-21 AC05 new), oldest first; ``None`` before the switch date.

        Each earlier day is recomputed with the same choice and the history before it, from the
        chart, that day's transits and the reader's seed; nothing is read from storage or kept.
        Day D's history is therefore exactly the one D was served with. A date-only pool is the
        same every day and walks a fixed order instead, so it needs no history. The block starts
        empty (``daily_topics``: no estimate of the previous block), so this is exact; at most 11
        recomputations per new Daily note, and the plan keeps the last six days.
        """

        if not self._topic_schedule_applies(local_date):
            return None
        if (
            (isinstance(chart, DateOnlySunResult) and self._sky_contacts(chart, local_date) is None)
            or self._daily_variety_key is None
            or self._daily_topic_schedule_from is None
        ):
            return ()
        seed = daily_variety_seed(
            self._daily_variety_key, profile_id, DAILY_PSYCHOLOGY_MATRIX_VERSION
        )
        today = day_index(local_date)
        first = local_date - timedelta(days=today - block_start(seed, today))
        run = await self._topic_run(
            profile_id,
            chart,
            max(first, self._daily_topic_schedule_from),
            local_date,
            background_lens,
        )
        return run[-(TOPIC_WINDOW_DAYS - 1) :]

    async def _topic_run(
        self,
        profile_id: UUID,
        chart: DateOnlySunResult | NatalChart,
        start: date,
        end: date,
        background_lens: BackgroundLens | None,
    ) -> tuple[str, ...]:
        """Situations of the days ``start`` (inclusive) to ``end`` (exclusive), each chosen
        against the days before it in the run (the block starts with an empty history)."""

        history: list[str] = []
        run: list[str] = []
        day = start
        while day < end:
            key = await self._computed_daily_issue(
                profile_id,
                chart,
                day,
                background_lens,
                topic_history=tuple(history[-(TOPIC_WINDOW_DAYS - 1) :]),
            )
            run.append(key or "")
            history.append(key or "")
            day += timedelta(days=1)
        return tuple(run)

    async def _guard_issue_keys(
        self,
        profile_id: UUID,
        chart: DateOnlySunResult | NatalChart,
        local_date: date,
        background_lens: BackgroundLens | None,
    ) -> tuple[str, ...]:
        """AC05 guard pair from the chart alone (owner decision 2026-10-21, PR #39 review).

        No stored history is read and nothing is kept; every input is recomputed with the same
        deterministic selection, and the lookback is bounded (one day for an even day, two for
        an odd day). The pair feeds the existing two-key guard in ``_pick``, so frozen plans
        replay as stored (AC04).

        - Odd day: moves off its nominal situation when it equals the previous even day's
          effective situation.
        - Even day: moves off its nominal situation when the previous odd day had a one-entry
          pool (so it could not move) and the two nominal situations are equal.

        Then a situation can be served three days in a row only when the third day itself has a
        one-entry pool, the AC05 exemption: an (even, odd) pair differs unless the odd day has
        one entry, and an even day after such an odd day moves unless it has one entry too.
        """

        if day_index(local_date) % 2 == 0:
            return await self._even_guard(profile_id, chart, local_date, background_lens)
        previous_day = local_date - timedelta(days=1)
        previous = await self._computed_daily_issue(
            profile_id,
            chart,
            previous_day,
            background_lens,
            recent=await self._even_guard(profile_id, chart, previous_day, background_lens),
        )
        return () if previous is None else (previous, previous)

    async def _even_guard(
        self,
        profile_id: UUID,
        chart: DateOnlySunResult | NatalChart,
        day: date,
        background_lens: BackgroundLens | None,
    ) -> tuple[str, ...]:
        """Guard pair of an even ``day``: the previous odd day's situation when its pool had
        one entry (detected by asking the real selection to move off it), else none."""

        previous_day = day - timedelta(days=1)
        nominal = await self._computed_daily_issue(profile_id, chart, previous_day, background_lens)
        if nominal is None:
            return ()
        moved = await self._computed_daily_issue(
            profile_id, chart, previous_day, background_lens, recent=(nominal, nominal)
        )
        return (nominal, nominal) if moved == nominal else ()

    async def _computed_daily_issue(
        self,
        profile_id: UUID,
        chart: DateOnlySunResult | NatalChart,
        day: date,
        background_lens: BackgroundLens | None,
        *,
        recent: tuple[str, ...] = (),
        topic_history: tuple[str, ...] | None = None,
    ) -> str | None:
        """The situation the rotation selects for ``day`` with the guard pair ``recent``,
        recomputed from the chart, that day's transits and the owner's rotation seed, with the
        serving fallback. ``recent=()`` gives the nominal top-K situation. Pure computation;
        nothing is stored or sent."""

        if not self._rotation_applies(ReadingPurpose.DAILY_NOTE, day):
            return None
        if self._daily_variety_key is None:  # pragma: no cover - guarded by _rotation_applies
            return None
        variety = DailyVariety(
            key_version=VARIETY_KEY_VERSION,
            catalog_version=DAILY_PSYCHOLOGY_MATRIX_VERSION,
            seed=daily_variety_seed(
                self._daily_variety_key, profile_id, DAILY_PSYCHOLOGY_MATRIX_VERSION
            ),
            day_index=day_index(day),
            recent_issue_keys=recent,
            topic_history=topic_history,
            sky_contacts=self._sky_contacts(chart, day),
        )
        observed_at = datetime.combine(day, time(hour=DAILY_OBSERVED_HOUR_UTC), tzinfo=UTC)
        transits = await self._optional_transits(chart, ReadingPurpose.DAILY_NOTE, observed_at)
        plan = self._planner.plan(
            chart,
            purpose=ReadingPurpose.DAILY_NOTE,
            transits=transits,
            editorial_seed=day.isoformat(),
            background_lens=background_lens,
            daily_variety=variety,
        )
        candidate = self._renderer.render(plan)
        if (
            transits is not None
            and candidate.transit is not None
            and plan.daily_selection is not None
            and not evaluate_candidate(plan, candidate).accepted
        ):
            # Same B1b fallback as serving: a rejected transit reason re-plans from natal only.
            plan = self._planner.plan(
                chart,
                purpose=ReadingPurpose.DAILY_NOTE,
                transits=None,
                editorial_seed=day.isoformat(),
                background_lens=background_lens,
                daily_variety=variety,
            )
            candidate = self._renderer.render(plan)
        blueprint = candidate.semantic_blueprint
        if blueprint is None or not blueprint.mechanism_key.startswith("psychology:"):
            return None
        return blueprint.mechanism_key.removeprefix("psychology:")

    async def _optional_enqueue(
        self,
        plan_record: ReadingPlanRecord,
        projection: ReadingProjectionRecord,
        baseline: ReadingCandidate,
        created_at: datetime,
        *,
        external_generation_authorized: bool,
    ) -> None:
        if (
            not self._generation_enabled
            or not external_generation_authorized
            or plan_record.plan.tradition is not Tradition.WESTERN
        ):
            return
        if self._content_rewrite_service is not None:
            try:
                request = (
                    compile_daily_rewrite_request(
                        plan_record,
                        projection,
                        baseline,
                        model_version=self._generation_model,
                        prompt_version=self._rewrite_prompt_version,
                    )
                    if plan_record.plan.purpose is ReadingPurpose.DAILY_NOTE
                    else compile_reading_rewrite_request(
                        plan_record,
                        projection,
                        baseline,
                        model_version=self._generation_model,
                        prompt_version=self._rewrite_prompt_version,
                    )
                )
                await self._content_rewrite_service.enqueue(
                    request,
                    now=created_at,
                )
            except Exception:
                logger.warning(
                    "Optional reading rewrite enqueue failed; deterministic content remains active",
                    extra={"purpose": plan_record.plan.purpose.value},
                )
            return
        generation_key = canonical_generation_key(
            plan_key=plan_record.plan_key,
            scope_key=projection.scope_key,
            provider=self._generation_provider,
            model=self._generation_model,
            prompt_version=self._generation_prompt_version,
        )
        try:
            await self._repository.enqueue_generation_attempt(
                GenerationAttemptRecord(
                    id=uuid4(),
                    guest_id=plan_record.guest_id,
                    profile_id=plan_record.profile_id,
                    plan_id=plan_record.id,
                    scope_key=projection.scope_key,
                    generation_key=generation_key,
                    provider=self._generation_provider,
                    model=self._generation_model,
                    prompt_version=self._generation_prompt_version,
                    deletion_epoch=uuid4(),
                    max_attempts=self._generation_max_attempts,
                    next_attempt_at=created_at,
                    created_at=created_at,
                    updated_at=created_at,
                )
            )
        except Exception:
            logger.warning(
                "Optional reading generation enqueue failed; deterministic content remains active",
                extra={"purpose": plan_record.plan.purpose.value},
            )

    async def background_lens_of(
        self, *, guest_id: UUID, profile_id: UUID, revision_id: UUID
    ) -> BackgroundLens | None:
        """The angle one of the owner's revisions was written from; read only (US-30 AC-LC-07)."""

        revision = await self._repository.get_revision(guest_id, profile_id, revision_id)
        if revision is None:
            return None
        plan = await self._repository.get_plan(guest_id, profile_id, revision.plan_id)
        return None if plan is None else plan.plan.background_lens

    async def activate(
        self,
        *,
        guest_id: UUID,
        profile_id: UUID,
        scope_key: str,
        expected_revision_id: UUID,
        expected_chart_snapshot_id: UUID | None = None,
        updated_at: datetime | None = None,
    ) -> ReadingProjection:
        projection = await self._repository.activate_available(
            guest_id,
            profile_id,
            scope_key,
            expected_revision_id=expected_revision_id,
            expected_chart_snapshot_id=expected_chart_snapshot_id,
            updated_at=_aware_utc(updated_at or datetime.now(UTC)),
        )
        if projection is None:
            raise ReadingActivationConflict
        if expected_chart_snapshot_id is None:
            # The repository activated only a plan on the profile's current snapshot, checked
            # in the same transaction; that plan's snapshot is the current one.
            activated = await self._repository.get_revision(
                guest_id, profile_id, expected_revision_id
            )
            plan = await self._revision_plan(guest_id, profile_id, activated) if activated else None
            expected_chart_snapshot_id = plan.chart_snapshot_id if plan else None
        return await self._hydrate(
            guest_id, profile_id, projection, current_snapshot_id=expected_chart_snapshot_id
        )

    async def acknowledge_aura_transition(
        self,
        *,
        guest_id: UUID,
        profile_id: UUID,
        scope_key: str,
        transition_id: str,
        updated_at: datetime | None = None,
        current_snapshot_id: UUID | None = None,
    ) -> ReadingProjection:
        """``current_snapshot_id`` is the profile's current chart snapshot, read by the caller.

        Without it the Daily note offers no action to keep: the waiting update or the active
        reading cannot tell which snapshot is current (Codex critique on #740).
        """

        projection = await self._repository.get_projection(guest_id, profile_id, scope_key)
        if projection is None or projection.available_revision_id is None:
            raise ReadingActivationConflict
        available = await self._repository.get_revision(
            guest_id,
            profile_id,
            projection.available_revision_id,
        )
        if available is None:
            raise ReadingApplicationError("available reading revision is unavailable")
        candidate = available.evaluation.publishable_candidate
        if candidate is None:  # ReadingRevisionRecord already protects this invariant.
            raise ReadingApplicationError("accepted Aura evidence is unavailable")
        mode, _ = _public_mode_and_precision(candidate.evidence.claims)
        current_transition_id = _aura_transition_id(scope_key, available.id)
        if mode is not PlanMode.FULL_SYNTHESIS or transition_id != current_transition_id:
            raise ReadingActivationConflict
        acknowledged = await self._repository.acknowledge_aura_transition(
            guest_id,
            profile_id,
            scope_key,
            expected_revision_id=available.id,
            transition_id=current_transition_id,
            updated_at=_aware_utc(updated_at or datetime.now(UTC)),
        )
        if acknowledged is None:
            raise ReadingActivationConflict
        return await self._hydrate(
            guest_id, profile_id, acknowledged, current_snapshot_id=current_snapshot_id
        )

    async def _daily_sky(
        self,
        chart: DateOnlySunResult | NatalChart,
        purpose: ReadingPurpose,
        observed_at: datetime,
        daily_variety: DailyVariety | None,
    ) -> tuple[TransitToNatalSnapshot | None, tuple[TransitToNatalSnapshot, ...]]:
        """Today's transits and, for a no-repeat Daily, those of the topic's earlier days within
        the window: recomputed from public positions, never read from what was served (AC05).
        Without all of them nothing proves a "why today" sentence is new, so none is offered."""

        transits = await self._optional_transits(chart, purpose, observed_at)
        if transits is None or daily_variety is None or daily_variety.no_repeat_edition is None:
            return transits, ()
        earlier = [
            await self._optional_transits(chart, purpose, observed_at - timedelta(days=days))
            for days in range(NO_REPEAT_TOPICS, NO_REPEAT_WINDOW_DAYS, NO_REPEAT_TOPICS)
        ]
        known = tuple(item for item in earlier if item is not None)
        if len(known) < len(earlier):
            return None, ()
        return transits, known

    async def _optional_transits(
        self,
        chart: DateOnlySunResult | NatalChart,
        purpose: ReadingPurpose,
        observed_at: datetime,
    ) -> TransitToNatalSnapshot | None:
        if (
            self._engine is None
            or not isinstance(chart, NatalChart)
            or chart.time_precision is not TimePrecision.EXACT
            or chart.config.tradition is Tradition.JYOTISH
            or purpose not in _TRANSIT_PURPOSES
        ):
            return None
        try:
            return await to_thread(self._engine.calculate_transit_to_natal, chart, observed_at)
        except Exception:
            logger.exception(
                "Optional transit calculation failed; continuing with natal reading",
                extra={"purpose": purpose.value},
            )
            return None

    async def _revision_plan(
        self, guest_id: UUID, profile_id: UUID, revision: ReadingRevisionRecord
    ) -> ReadingPlanRecord | None:
        # The public precision comes from the stored plan; evidence alone cannot tell an
        # approximate-time synthesis (#143 E1) from an exact one.
        return await self._repository.get_plan(guest_id, profile_id, revision.plan_id)

    def _keep_policy(
        self, plan: ReadingPlanRecord | None, current_snapshot_id: UUID | None
    ) -> _KeepPolicy:
        """Whether the Daily note may offer its action to keep (#716, Codex P1 on #740).

        The experiment endpoint accepts a keep only for the active revision of a plan on the
        profile's current chart snapshot. A note left active after a new birth time or place
        is still shown, but offers nothing it could not keep. ``current_snapshot_id`` is the
        profile's current snapshot as the caller read it; unknown (``None``), or a plan without
        a snapshot, offers nothing (fail closed).
        """

        on_current = (
            plan is not None
            and current_snapshot_id is not None
            and plan.chart_snapshot_id == current_snapshot_id
        )
        return _KeepPolicy(
            all_profiles=self._keep_action_all_profiles,
            on_current=on_current,
            quiet_days=self._daily_quiet_days,
            la_line=self._line_memory_on(),
        )

    async def _hydrate(
        self,
        guest_id: UUID,
        profile_id: UUID,
        projection: ReadingProjectionRecord,
        *,
        voice: ReadingVoice = ReadingVoice.DIRECT,
        deterministic_baseline: ReadingRevisionRecord | None = None,
        current_snapshot_id: UUID | None = None,
    ) -> ReadingProjection:
        if projection.active_revision_id is None:
            raise ReadingApplicationError("reading projection has no active revision")
        active_record = await self._repository.get_revision(
            guest_id, profile_id, projection.active_revision_id
        )
        if active_record is None:
            raise ReadingApplicationError("active reading revision is unavailable")
        active_plan = await self._revision_plan(guest_id, profile_id, active_record)
        available_record = None
        available_plan = None
        if projection.available_revision_id is not None:
            available_record = await self._repository.get_revision(
                guest_id, profile_id, projection.available_revision_id
            )
            if available_record is None:
                raise ReadingApplicationError("available reading revision is unavailable")
            available_plan = await self._revision_plan(guest_id, profile_id, available_record)
        active = _voiced_content(
            active_record,
            projection,
            voice,
            deterministic_baseline,
            plan_precision=active_plan.plan.precision if active_plan else None,
            keep=self._keep_policy(active_plan, current_snapshot_id),
        )

        available_update = None
        if available_record is not None:
            available = _voiced_content(
                available_record,
                projection,
                voice,
                deterministic_baseline,
                plan_precision=available_plan.plan.precision if available_plan else None,
                keep=self._keep_policy(available_plan, current_snapshot_id),
            )
            available_update = AvailableReadingUpdate(
                revision_id=available.revision_id,
                content=available,
            )
        aura_record = available_record or active_record
        aura_candidate = aura_record.evaluation.publishable_candidate
        if aura_candidate is None:  # ReadingRevisionRecord already protects this invariant.
            raise ReadingApplicationError("accepted Aura evidence is unavailable")
        aura_mode, _ = _public_mode_and_precision(aura_candidate.evidence.claims)
        if aura_mode is PlanMode.FULL_SYNTHESIS:
            transition_id = _aura_transition_id(projection.scope_key, aura_record.id)
            unlock_layers = _aura_unlock_layers(aura_candidate.evidence.claims)
            profile_readiness = ProfileReadiness.AURA_READY
        elif aura_mode is PlanMode.LIMITED:
            transition_id = None
            unlock_layers = ()
            profile_readiness = ProfileReadiness.LIMITED
        else:
            transition_id = None
            unlock_layers = ()
            profile_readiness = ProfileReadiness.VIBE
        return ReadingProjection(
            scope_key=projection.scope_key,
            active=active,
            available_update=available_update,
            aura_transition=AuraTransitionProjection(
                profile_readiness=profile_readiness,
                transition_id=transition_id,
                acknowledged=(
                    profile_readiness is ProfileReadiness.AURA_READY
                    and (
                        (available_record is None and active.mode is PlanMode.FULL_SYNTHESIS)
                        or projection.acknowledged_aura_transition_id == transition_id
                    )
                ),
                unlock_layers=unlock_layers,
            ),
        )


def _requires_forced_copy_repair(
    active: ReadingRevisionRecord,
    replacement: ReadingRevisionRecord,
) -> bool:
    if (
        active.source is not ReadingRevisionSource.DETERMINISTIC
        or replacement.source is not ReadingRevisionSource.DETERMINISTIC
        or active.plan_id != replacement.plan_id
    ):
        return False
    candidate = active.evaluation.publishable_candidate
    if candidate is None:
        return True
    if (
        JYOTISH_MEANINGS_VERSION in replacement.renderer_version
        and JYOTISH_MEANINGS_VERSION not in active.renderer_version
    ):
        # Position-only Jyotish prose is replaced by the planet x sign x house reading.
        return True
    replacement_candidate = replacement.evaluation.publishable_candidate
    if (
        replacement_candidate is not None
        and replacement_candidate.semantic_blueprint is not None
        and replacement_candidate.semantic_blueprint.daily_meaning is not None
        and candidate.semantic_blueprint != replacement_candidate.semantic_blueprint
    ):
        return True
    folded = " ".join(
        part.casefold()
        for part in (
            candidate.hook,
            candidate.thesis,
            candidate.manifestation,
            candidate.transit or "",
            candidate.micro_action,
        )
    )
    return any(fragment in folded for fragment in BANNED_CORE_FRAGMENTS)


def _takeaway_issue(candidate: ReadingCandidate) -> str | None:
    """The Daily issue of a card that stored its takeaway sentence; the Roast voice scopes the
    stored sentence to it (Codex r6 on #1299)."""

    if candidate.takeaway_direct is None or candidate.semantic_blueprint is None:
        return None
    key = candidate.semantic_blueprint.mechanism_key
    return key.removeprefix("psychology:") if key.startswith("psychology:") else None


@dataclass(frozen=True)
class _FrozenDaily:
    """Today's opened Daily card: its accepted plan and the revision that is active."""

    plan_record: ReadingPlanRecord
    active: ReadingRevisionRecord


def _content_version(candidate: ReadingCandidate) -> str:
    """The content version a deterministic card is stored under.

    A plan with a chosen line of Lá (#626) can be rendered with any line of its issue, so the
    line is part of the version and of the revision key made from it: two requests that raced
    with different device memories store two revisions, and the first one activated wins.
    """

    if candidate.companion_pair is None:
        return DETERMINISTIC_CONTENT_VERSION
    line = "\x1f".join(
        (candidate.companion_pair, candidate.companion or "", candidate.companion_roast or "")
    )
    return f"{DETERMINISTIC_CONTENT_VERSION}+la-{sha256(line.encode()).hexdigest()[:12]}"


def _with_line(
    plan: ReadingPlan, candidate: ReadingCandidate, *, pair: str, direct: str, roast: str
) -> tuple[ReadingCandidate, CandidateEvaluation] | None:
    """``candidate`` carrying that line of Lá, or ``None`` when a gate refuses the card with it."""

    lined = candidate.model_copy(
        update={
            "companion": direct,
            "companion_roast": roast,
            "companion_pair": pair,
            "schema_version": LINE_PAIR_CANDIDATE_SCHEMA_VERSION,
        }
    )
    evaluation = evaluate_candidate(plan, lined)
    if not evaluation.accepted or evaluation.publishable_candidate is None:
        return None
    return lined, evaluation


def _with_stored_line(
    plan: ReadingPlan,
    candidate: ReadingCandidate,
    evaluation: CandidateEvaluation,
    served: ReadingRevisionRecord,
) -> tuple[ReadingCandidate, CandidateEvaluation]:
    """The re-rendered card with the line its first showing stored; unchanged when that card
    stored none (served before the memory was on, or an issue with one line)."""

    stored = served.evaluation.publishable_candidate
    if (
        stored is None
        or stored.companion_pair is None
        or stored.companion is None
        or stored.companion_roast is None
        or _mechanism_key(stored) != _mechanism_key(candidate)
    ):
        return candidate, evaluation
    lined = _with_line(
        plan,
        candidate,
        pair=stored.companion_pair,
        direct=stored.companion,
        roast=stored.companion_roast,
    )
    return lined or (candidate, evaluation)


def _with_next_line(
    plan: ReadingPlan,
    candidate: ReadingCandidate,
    evaluation: CandidateEvaluation,
    variety: DailyVariety,
    line_memory: Mapping[str, str] | None,
) -> tuple[ReadingCandidate, CandidateEvaluation]:
    """A new card with the line after the one the device remembers for its issue (W1, #626).

    A line the gates refuse on this card is skipped. Without any other line the card stays as it
    was: Lá says the authored line and nothing about it is stored.
    """

    issue = issue_key_of(_mechanism_key(candidate))
    if issue is None:
        return candidate, evaluation
    for item in companion_pairs_after(issue, variety, (line_memory or {}).get(issue)):
        lined = _with_line(
            plan, candidate, pair=item.pair, direct=item.line.direct, roast=item.line.roast
        )
        if lined is not None:
            return lined
    return candidate, evaluation


def _la_line(candidate: ReadingCandidate) -> LaLineProjection | None:
    """The id of the catalog line this card shows, or ``None`` when its line has no id: Luna's
    own line, or the general line that belongs to no issue."""

    issue = issue_key_of(_mechanism_key(candidate))
    if issue is None or issue not in COMPANION_ISSUE_LINES:
        return None
    if candidate.companion_pair is not None:
        return LaLineProjection(issue=issue, pair=candidate.companion_pair)
    return None if candidate.companion else LaLineProjection(issue=issue, pair=AUTHORED_PAIR)


def _companion_line(candidate: ReadingCandidate, purpose: ReadingPurpose) -> str | None:
    """Lá's line for a Daily card: Luna's line when generated, else the authored one."""

    if purpose is not ReadingPurpose.DAILY_NOTE:
        return None
    if candidate.companion:
        return candidate.companion
    blueprint = candidate.semantic_blueprint
    return companion_issue_entry(blueprint.mechanism_key if blueprint else None).line.direct


@dataclass(frozen=True)
class _KeepPolicy:
    """What decides a Daily note's offer to keep its action (#716)."""

    all_profiles: bool = False
    on_current: bool = True
    # US-03 section 26: send the `quiet_day` flag on the Daily note (off by default).
    quiet_days: bool = False
    # W1 (#626): send the id of the catalog line the card shows (`la_line`; off by default).
    la_line: bool = False


def _content_projection(
    revision: ReadingRevisionRecord,
    projection: ReadingProjectionRecord,
    *,
    plan_precision: TimePrecision | None = None,
    keep: _KeepPolicy | None = None,
) -> ReadingContentProjection:
    candidate = revision.evaluation.publishable_candidate
    if candidate is None:  # The revision model protects this invariant too.
        raise ReadingApplicationError("accepted reading content is unavailable")
    mode, precision = _public_mode_and_precision(candidate.evidence.claims, plan_precision)
    experiment = None
    keep = keep or _KeepPolicy()
    exact = mode is PlanMode.FULL_SYNTHESIS and precision is TimePrecision.EXACT
    # The Daily note offers its action to an exact-time synthesis, and to every kind of profile
    # (date only, approximate time) once `keep_action_all_profiles` is on (#716). It never
    # offers it on a note whose plan is no longer on the current chart snapshot: the keep
    # would be refused. Outside the Daily note the offer stays with the exact synthesis.
    if (
        (keep.on_current and (exact or keep.all_profiles))
        if projection.purpose is ReadingPurpose.DAILY_NOTE
        else exact
    ):
        experiment = experiment_projection_for(
            revision.id,
            candidate.micro_action,
            blueprint=candidate.semantic_blueprint,
        )
    return ReadingContentProjection(
        revision_id=revision.id,
        source=revision.source,
        mode=mode,
        purpose=projection.purpose,
        tradition=projection.tradition,
        precision=precision,
        sections=ReadingSectionsProjection(
            hook=candidate.hook,
            thesis=candidate.thesis,
            manifestation=candidate.manifestation,
            transit=candidate.transit,
            micro_action=candidate.micro_action,
            companion=_companion_line(candidate, projection.purpose),
            companion_roast=candidate.companion_roast
            if projection.purpose is ReadingPurpose.DAILY_NOTE
            else None,
            takeaway_roast=candidate.takeaway_roast
            if projection.purpose is ReadingPurpose.DAILY_NOTE
            else None,
            takeaway_direct=candidate.takeaway_direct
            if projection.purpose is ReadingPurpose.DAILY_NOTE
            else None,
            takeaway_issue=_takeaway_issue(candidate)
            if projection.purpose is ReadingPurpose.DAILY_NOTE
            else None,
            direct_only=wheel_action_slot("light", _card_action_key(candidate)) is not None,
        ),
        evidence=ReadingEvidenceProjection(
            title=candidate.evidence.title,
            claims=tuple(claim.display_text for claim in candidate.evidence.claims),
            framework_disclosure=candidate.evidence.framework_disclosure,
        ),
        disclaimer=candidate.disclaimer,
        created_at=revision.created_at,
        experiment=experiment,
        lighter_action=(
            lighter_action_projection(
                revision.id,
                keepable=experiment is not None,
                mechanism_key=(
                    candidate.semantic_blueprint.mechanism_key
                    if candidate.semantic_blueprint
                    else None
                ),
                action_key=_card_action_key(candidate),
            )
            if projection.purpose is ReadingPurpose.DAILY_NOTE
            else None
        ),
        **(
            {
                f"{kind}_action": mood_action_projection(
                    kind,
                    revision.id,
                    keepable=experiment is not None,
                    mechanism_key=(
                        candidate.semantic_blueprint.mechanism_key
                        if candidate.semantic_blueprint
                        else None
                    ),
                    action_key=_card_action_key(candidate),
                )
                for kind in ("slow", "clear")
            }
            if projection.purpose is ReadingPurpose.DAILY_NOTE
            else {}
        ),
        # #703: a no-contact action next to an action that asks to reach someone, and the
        # "others meet this too" line. Picked by the card's issue only, never by the reader.
        alone_action=(
            alone_action_projection(
                revision.id,
                keepable=experiment is not None,
                mechanism_key=_mechanism_key(candidate),
                card_action=candidate.micro_action,
                action_key=_card_action_key(candidate),
            )
            if projection.purpose is ReadingPurpose.DAILY_NOTE
            else None
        ),
        common_line=(
            common_line_for(revision.id, _mechanism_key(candidate))
            if projection.purpose is ReadingPurpose.DAILY_NOTE
            else None
        ),
        # US-21 AC15: the same pack for every reader; the device picks by its own chip.
        situation_variants=(
            situation_variants_for(revision.id, _mechanism_key(candidate), card_hook=candidate.hook)
            if projection.purpose is ReadingPurpose.DAILY_NOTE
            else None
        ),
        # US-03 section 26: the day's calendar answer, from the seed and the date only.
        quiet_day=(
            quiet_day(projection.local_date.isoformat(), projection.local_date)
            if projection.purpose is ReadingPurpose.DAILY_NOTE
            and keep.quiet_days
            and quiet_copy_approved()
            else None
        ),
        la_line=(
            _la_line(candidate)
            if projection.purpose is ReadingPurpose.DAILY_NOTE and keep.la_line
            else None
        ),
    )


def _card_action_key(candidate: ReadingCandidate) -> str | None:
    return candidate.semantic_blueprint.action_key if candidate.semantic_blueprint else None


def _mechanism_key(candidate: ReadingCandidate) -> str | None:
    return candidate.semantic_blueprint.mechanism_key if candidate.semantic_blueprint else None


def _voiced_content(
    revision: ReadingRevisionRecord,
    projection: ReadingProjectionRecord,
    voice: ReadingVoice,
    deterministic_baseline: ReadingRevisionRecord | None,
    *,
    plan_precision: TimePrecision | None = None,
    keep: _KeepPolicy | None = None,
) -> ReadingContentProjection:
    """Apply a read-time voice without ever mixing generated and voiced wording."""

    content = _content_projection(revision, projection, plan_precision=plan_precision, keep=keep)
    if voice is ReadingVoice.DIRECT:
        return content
    baseline = None
    if (
        revision.source is ReadingRevisionSource.GENERATED
        and deterministic_baseline is not None
        and deterministic_baseline.source is ReadingRevisionSource.DETERMINISTIC
        and deterministic_baseline.guest_id == revision.guest_id
        and deterministic_baseline.profile_id == revision.profile_id
        and deterministic_baseline.plan_id == revision.plan_id
    ):
        baseline = _content_projection(
            deterministic_baseline, projection, plan_precision=plan_precision, keep=keep
        )
    return voice_from_baseline(content, baseline, voice)


def _aura_transition_id(scope_key: str, revision_id: UUID) -> str:
    return sha256(f"aura-transition-v1\x1f{scope_key}\x1f{revision_id}".encode()).hexdigest()


def _aura_unlock_layers(claims: tuple[EvidenceClaim, ...]) -> tuple[AuraUnlockLayer, ...]:
    template_ids = {claim.template_id for claim in claims}
    layers = [AuraUnlockLayer.MULTI_FACTOR]
    if ClaimTemplateId.PLANET_IN_HOUSE in template_ids:
        layers.append(AuraUnlockLayer.HOUSE_ARENA)
    if ClaimTemplateId.ANGLE_LONGITUDE in template_ids:
        layers.append(AuraUnlockLayer.RISING_ANGLES)
    if ClaimTemplateId.TRANSIT_CONTACT in template_ids:
        layers.append(AuraUnlockLayer.CURRENT_SKY)
    return tuple(layers)


def _public_mode_and_precision(
    claims: tuple[EvidenceClaim, ...],
    plan_precision: TimePrecision | None = None,
) -> tuple[PlanMode, TimePrecision]:
    """Map the closed evidence contract to public metadata without exposing the plan."""

    if any(claim.template_id is ClaimTemplateId.DATE_ONLY_VIBE for claim in claims):
        return PlanMode.VIBE_FALLBACK, TimePrecision.UNKNOWN
    if not claims:
        return PlanMode.LIMITED, TimePrecision.APPROXIMATE
    # An approximate-time synthesis reads only time-stable factors (#143 E1); it is never
    # labelled exact, so exact-only features stay closed for it; keeping the Daily action opens
    # to it only through `keep_action_all_profiles` (#716).
    if plan_precision is TimePrecision.APPROXIMATE:
        return PlanMode.FULL_SYNTHESIS, TimePrecision.APPROXIMATE
    return PlanMode.FULL_SYNTHESIS, TimePrecision.EXACT


def _scope_key(
    chart: DateOnlySunResult | NatalChart,
    purpose: ReadingPurpose,
    local_date: date,
    observed_at: datetime,
    background_lens: BackgroundLens | None,
) -> str:
    """Projection scope from the chart's own identity, the same values the plan carries."""

    if isinstance(chart, DateOnlySunResult):
        tradition, config_hash = chart.provenance.tradition, chart.provenance.config_hash
    else:
        tradition, config_hash = chart.config.tradition, chart.config_hash
    return canonical_projection_scope_key(
        purpose=purpose,
        tradition=tradition,
        config_hash=config_hash,
        local_date=local_date,
        timezone_name=MVP_TIMEZONE,
        observed_at=observed_at,
        lens_variant=canonical_lens_variant(background_lens),
    )


def _scope_time(
    purpose: ReadingPurpose,
    snapshot_created_at: datetime,
    requested_at: datetime,
) -> tuple[date, datetime]:
    timezone = ZoneInfo(MVP_TIMEZONE)
    if purpose in _TRANSIT_PURPOSES:
        local_date = requested_at.astimezone(timezone).date()
        return local_date, datetime.combine(
            local_date,
            time(hour=DAILY_OBSERVED_HOUR_UTC),
            tzinfo=UTC,
        )
    observed_at = _aware_utc(snapshot_created_at)
    return observed_at.astimezone(timezone).date(), observed_at


def _aware_utc(value: datetime) -> datetime:
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("reading timestamps must be timezone-aware")
    return value.astimezone(UTC)
