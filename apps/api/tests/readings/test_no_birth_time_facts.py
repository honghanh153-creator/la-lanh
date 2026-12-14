"""#1116 (Plan week 3): without a birth time only facts that hold over the whole window are read.

Requirement -> caller -> test table: ``docs/reviews/1116-no-birth-time-facts-traceability.md``.
Charts are built at synthetic instants; nothing here is a real person's data.
"""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from uuid import UUID

import pytest

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import (
    BodyName,
    ChartInput,
    NatalChart,
    TimePrecision,
)
from app.domains.birth.models import BirthSnapshotRecord
from app.domains.readings.application import ReadingApplicationService
from app.domains.readings.models import FactorKind, PlanMode, ReadingPurpose
from app.domains.readings.planner import ReadingPlanner, time_stable_bodies
from app.domains.readings.service import InsightReadingService
from tests.readings.test_application import NOW, MemoryReadingRepository

_VN_OFFSET = timedelta(hours=7)
_NARROW_HALF_DAYS = 3.0 / 24.0
_NIGHT_HALF_DAYS = 25.0 / 24.0
_ENGINE = NatalChartEngine()


def _approximate_chart(local_date: date, hour: int, minute: int = 0) -> NatalChart:
    """The chart the birth service stores for a window midpoint: houses and angles kept."""

    utc = datetime(local_date.year, local_date.month, local_date.day, hour, minute) - _VN_OFFSET
    chart = _ENGINE.calculate_chart(
        ChartInput(utc_datetime=utc.replace(tzinfo=UTC), latitude=10.8231, longitude=106.6297)
    )
    assert chart.houses is not None and chart.angles is not None
    return chart.model_copy(update={"time_precision": TimePrecision.APPROXIMATE})


def _one_sign(domain: tuple[float, float]) -> bool:
    low, high = domain
    return high - low < 30.0 and int(low // 30.0) == int(high // 30.0)


_SAMPLE_DATES = [date(1990, 1, 1) + timedelta(days=11 * step) for step in range(0, 100)]


@pytest.mark.parametrize(
    ("hour", "minute", "half_width"),
    [
        (3, 0, _NARROW_HALF_DAYS),
        (8, 0, _NARROW_HALF_DAYS),
        (12, 0, _NARROW_HALF_DAYS),
        (15, 0, _NARROW_HALF_DAYS),
        (19, 0, _NARROW_HALF_DAYS),
        # The night window is stored at 23:00 and may hold any birth of that civil date (PL-37).
        (23, 0, _NIGHT_HALF_DAYS),
        # A midpoint that is not one of the five narrow ones is read as the wide window.
        (7, 30, _NIGHT_HALF_DAYS),
    ],
)
def test_every_time_stable_sign_holds_over_the_whole_birth_time_window(
    hour: int, minute: int, half_width: float
) -> None:
    """AC2/AC3 interval: a sign is read only when the engine proves it over the real window."""

    checked = 0
    for local_date in _SAMPLE_DATES:
        chart = _approximate_chart(local_date, hour, minute)
        domains = _ENGINE.longitude_domains(chart, half_width_days=half_width)
        for body in time_stable_bodies(chart):
            checked += 1
            assert _one_sign(domains[body]), (
                f"{body.value} on {local_date} {hour:02d}:{minute:02d} leaves its sign"
            )
    assert checked > 100


def test_a_sun_that_leaves_its_sign_during_the_night_window_is_not_read() -> None:
    """AC3 cusp: the Sun is at 0 deg Aries within a day of the stored 23:00 midpoint."""

    chart = _approximate_chart(date(1990, 3, 21), 23)
    low, high = _ENGINE.longitude_domains(chart, half_width_days=_NIGHT_HALF_DAYS)[BodyName.SUN]
    assert not _one_sign((low, high)), "the fixture must straddle a sign boundary"

    assert BodyName.SUN not in time_stable_bodies(chart)
    assert BodyName.SUN not in {p.body for p in InsightReadingService.readable_chart(chart).bodies}
    plan = ReadingPlanner().plan(chart, purpose=ReadingPurpose.READING_DETAIL)
    assert "sun" not in {subject for factor in plan.factors for subject in factor.subjects}


def test_no_sure_fact_gives_a_limited_plan_and_never_a_higher_precision() -> None:
    """AC3 no sure fact: every planet next to a boundary leaves nothing to read."""

    chart = _approximate_chart(date(1990, 5, 5), 12)
    edge = tuple(
        position.model_copy(update={"degree_in_sign": 0.0, "longitude_speed": 1.0})
        for position in chart.bodies
    )
    edge_chart = chart.model_copy(update={"bodies": edge})
    assert time_stable_bodies(edge_chart) == frozenset()

    for purpose in (
        ReadingPurpose.DAILY_NOTE,
        ReadingPurpose.READING_DETAIL,
        ReadingPurpose.AURA,
    ):
        plan = ReadingPlanner().plan(edge_chart, purpose=purpose)
        assert plan.mode is PlanMode.LIMITED
        assert plan.factors == () and plan.hero_factor_refs == ()
        assert plan.precision is TimePrecision.APPROXIMATE
    assert InsightReadingService.readable_chart(edge_chart).bodies == ()


@pytest.mark.parametrize("hour", [3, 12, 23])
@pytest.mark.parametrize(
    "purpose",
    [ReadingPurpose.DAILY_NOTE, ReadingPurpose.READING_DETAIL, ReadingPurpose.AURA],
)
def test_approximate_plan_reads_only_sign_placements_that_trace_to_the_chart(
    hour: int, purpose: ReadingPurpose
) -> None:
    """AC2 + AC3 evidence: even when the stored chart still carries houses and angles."""

    chart = _approximate_chart(date(1990, 8, 17), hour)
    plan = ReadingPlanner().plan(chart, purpose=purpose)

    stable = {body.value for body in time_stable_bodies(chart)}
    assert plan.precision is TimePrecision.APPROXIMATE
    assert plan.config_hash == chart.config_hash
    for factor in plan.factors:
        assert factor.kind is FactorKind.PLANET_PLACEMENT
        assert factor.subjects[0] in stable
        assert factor.evidence_refs == (factor.id,)
        assert factor.id.startswith("natal:") and ":sign:" in factor.id
    refs = " ".join(ref for f in plan.factors for ref in (f.id, *f.evidence_refs, *f.child_refs))
    for forbidden in (":house", ":angle", "ascendant", "midheaven", ":aspect:", ":orb:", "moon"):
        assert forbidden not in refs


@pytest.mark.asyncio
@pytest.mark.parametrize("hour", [8, 23])
async def test_projection_of_an_approximate_chart_keeps_versions_and_never_reads_houses(
    hour: int,
) -> None:
    """AC3 evidence versions + AC4 snapshot/replay, through the application caller."""

    repository = MemoryReadingRepository()
    service = ReadingApplicationService(repository, _ENGINE)
    guest_id = UUID("20000000-0000-4000-8000-000000001116")
    profile_id = UUID("30000000-0000-4000-8000-000000001116")
    chart = _approximate_chart(date(1990, 8, 17), hour)
    snapshot = BirthSnapshotRecord(
        id=UUID("10000000-0000-4000-8000-000000001116"),
        guest_id=guest_id,
        profile_id=profile_id,
        input_hash=b"approx",
        birth_date_ciphertext="encrypted",
        result=chart,
        created_at=NOW,
    )

    first = await service.project(
        guest_id=guest_id,
        snapshot=snapshot,
        purpose=ReadingPurpose.READING_DETAIL,
        requested_at=NOW,
    )
    replay = await service.project(
        guest_id=guest_id,
        snapshot=snapshot,
        purpose=ReadingPurpose.READING_DETAIL,
        requested_at=NOW,
    )

    assert first.active.precision is TimePrecision.APPROXIMATE
    assert first.active.revision_id == replay.active.revision_id
    serialized = first.active.model_dump_json().lower()
    for forbidden in ("nhà ", "ascendant", "cung mọc", "midheaven"):
        assert forbidden not in serialized
    revision = repository.revisions[(guest_id, profile_id, first.active.revision_id)]
    plan_record = next(r for r in repository.plans.values() if r.id == revision.plan_id)
    assert plan_record.plan.config_hash == chart.config_hash
    assert plan_record.plan.knowledge_version
    assert (revision.renderer_version, revision.content_version, revision.rules_version) != (
        "",
    ) * 3
    reading = InsightReadingService().overview(chart, observed_at=NOW)
    assert reading.provenance == chart.provenance
    assert reading.provenance.ephemeris_set and reading.provenance.version
    assert reading.config_hash == chart.config_hash
