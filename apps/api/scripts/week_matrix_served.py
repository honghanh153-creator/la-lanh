"""Week-versus-SERVED-day matrix (matrix doc §3 step 1, #1114 gap "chưa so với Daily đang phục vụ").

    uv run python -m scripts.week_matrix_served --sha <HEAD> [--out report.json]

``scripts.week_matrix`` compares a week with ``day_factor_keys``, the planner functions the Daily
plans with. This module compares the same week, for the same units and days of the same frozen
manifest, with what ``ReadingApplicationService.project(DAILY_NOTE)`` actually serves: the caller
behind ``GET /v1/daily-note``, built with the settings production uses (variety key, rotation,
topic schedule and date-only sky switched on). The served day's factors are read from the
published revision (the evidence of the accepted candidate and the plan it was served from). Then
the SAME ``contradictions()`` (C1-C6) runs over that served view.

The exit code is 0 only when all of ``exit_gates`` hold (matrix 4): 0 contradicting pairs, at least
``week_matrix.MIN_PASSING_PAIRS`` ready pairs served AND checked without contradiction, and the
reference matrix green. A day with no published Daily is listed, never counted as a pass.

Nothing here changes a threshold, a class, a predicate or a manifest ID. A contradiction is a
finding that the report lists; it is never tuned away. Facts the Daily serves but the week has no
concept of (natal aspects, houses, angles, the date-only vibe) are counted as ``served_only`` and
reported, not scored as pass or fail. Synthetic profiles only.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time
from pathlib import Path
from typing import Any
from uuid import UUID

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import DateOnlySunResult, NatalChart, TimePrecision
from app.domains.birth.models import BirthSnapshotRecord
from app.domains.readings.application import ReadingApplicationService
from app.domains.readings.models import (
    DerivedFactor,
    ReadingPlan,
    ReadingProjection,
    ReadingPurpose,
)
from app.domains.readings.models import FactorKind as PlannerFactorKind
from app.domains.readings.week_consistency import DayView, contradictions, week_universe
from app.domains.readings.week_note import (
    WEEK_RULES_VERSION,
    FactorKey,
    FactorKind,
    SkyReader,
    WeekNote,
    WeekPrecision,
    _natal_key,
    _tone_of_aspect,
    _transit_key,
    build_week,
    current_versions,
)
from scripts import week_matrix as base
from tests.readings.test_application import MemoryReadingRepository

# What the Daily puts on the screen as a house or an angle (contract §4.1: not for approx or
# date-only); counted so the C3 predicate sees what was really served.
_HOUSE_OR_ANGLE = frozenset({PlannerFactorKind.HOUSE_PLACEMENT, PlannerFactorKind.ANGLE})
# Kinds of served factor the week has no concept of: counted, never scored.
_SERVED_ONLY = frozenset(
    {
        PlannerFactorKind.NATAL_ASPECT,
        PlannerFactorKind.HOUSE_PLACEMENT,
        PlannerFactorKind.ANGLE,
        PlannerFactorKind.DATE_ONLY_VIBE,
        PlannerFactorKind.NAKSHATRA,
        PlannerFactorKind.GRAHA_DRISHTI,
    }
)
# Hour 02:00 UTC is 09:00 in Ho Chi Minh City, the time of day the Daily tests open a note at.
_OPEN_HOUR_UTC = 2
_GUEST = UUID(int=0x3000)


@dataclass
class ServedPair:
    unit: str
    day: date
    view: DayView | None
    served_only: tuple[str, ...] = ()
    unavailable: bool = False


@dataclass
class ServedUnit:
    unit: str
    tier: str
    state: str
    pairs: list[ServedPair] = field(default_factory=list)
    classes: dict[str, int] = field(default_factory=dict)
    failures: list[dict[str, object]] = field(default_factory=list)
    verbatim_renderer_c4_pairs: int = 0
    week_factor_in_served_day_pairs: int = 0


def make_daily_service(
    engine: NatalChartEngine, repository: MemoryReadingRepository
) -> ReadingApplicationService:
    """The Daily caller with production's settings: rotation, topic schedule, date-only sky."""

    return ReadingApplicationService(
        repository,
        engine,
        daily_variety_key=base.VARIETY_KEY,
        daily_variety_from=base.DATE_ONLY_SKY_FROM,
        daily_topic_schedule_from=base.DATE_ONLY_SKY_FROM,
        daily_date_only_sky_from=base.DATE_ONLY_SKY_FROM,
    )


def _week_precision(plan: ReadingPlan) -> WeekPrecision:
    if plan.precision is TimePrecision.EXACT:
        return WeekPrecision.EXACT
    if plan.precision is TimePrecision.APPROXIMATE:
        return WeekPrecision.APPROX
    return WeekPrecision.DATE_ONLY


def served_view(
    plan: ReadingPlan,
    served_refs: frozenset[str],
    chart: NatalChart | DateOnlySunResult,
    note_date: date,
    renderer_version: str,
    *,
    verbatim_renderer: bool = False,
) -> tuple[DayView, tuple[str, ...]]:
    """The structured view of one SERVED Daily, and the served factors the week cannot model."""

    keys: set[FactorKey] = set()
    served_only: list[str] = []
    shows_house_or_angle = False
    for factor in plan.factors:
        if factor.id not in served_refs:
            continue
        key = _key_of(factor)
        if key is not None:
            keys.add(key)
        if factor.kind in _HOUSE_OR_ANGLE:
            shows_house_or_angle = True
        if factor.kind in _SERVED_ONLY:
            served_only.append(factor.kind.value)
    # The date-only sky the served plan carries: the Daily read these whole-sign contacts today.
    if isinstance(chart, DateOnlySunResult) and chart.sign is not None:
        for code in plan.daily_variety.sky_contacts or () if plan.daily_variety else ():
            body, kind = code.split(":")
            keys.add(
                FactorKey(
                    ref=f"sky:{body}:{kind}:{chart.sign.value}",
                    kind=FactorKind.SKY,
                    tone=_tone_of_aspect(kind),
                )
            )
    mine = current_versions()
    # Versions the served output carries (planner rules, knowledge, renderer) come from it; the
    # week's own pieces (week rules prefix, content, catalog) and the transit orb version, which
    # a served revision does not carry, are the week's own and are listed in ``not_covered``.
    # The renderer is compared by its base version: the served string also carries the Daily's
    # content-pool fingerprint ("+daily-<hash>", "+ax1"), which the week's renderer does not have
    # and which is not an engine version. ``verbatim_renderer=True`` compares the whole string and
    # the report counts those pairs too, so the choice is visible.
    versions = type(mine)(
        rules=f"{WEEK_RULES_VERSION}+{plan.rules_version}",
        knowledge=plan.knowledge_version,
        renderer=renderer_version if verbatim_renderer else renderer_base(renderer_version),
        content=mine.content,
        week_catalog=mine.week_catalog,
        transit=mine.transit,
    )
    return (
        DayView(
            note_date=note_date,
            precision=_week_precision(plan),
            factors=frozenset(keys),
            versions=versions,
            shows_house_or_angle=shows_house_or_angle,
        ),
        tuple(sorted(served_only)),
    )


# Matrix 6.4 (decision on the owner's 19.12.2026 order): C4 compares the renderer by its base
# version. ``verbatim_renderer_c4_pairs`` is information only and is never a gate.
RENDERER_COMPARISON = "base_version"


def renderer_base(version: str) -> str:
    """The renderer's own version, without the Daily content-pool fingerprint suffixes."""

    return version.split("+", 1)[0]


def _key_of(factor: DerivedFactor) -> FactorKey | None:
    if factor.kind is PlannerFactorKind.PLANET_PLACEMENT:
        return _natal_key(factor)
    if factor.kind is PlannerFactorKind.TRANSIT_CONTACT:
        return _transit_key(factor)
    return None


async def served_daily(
    service: ReadingApplicationService,
    repository: MemoryReadingRepository,
    snapshot: BirthSnapshotRecord,
    day: date,
) -> ServedPair | tuple[ReadingPlan, frozenset[str], str]:
    """Open the Daily for ``day`` as the route does; return the published plan and evidence."""

    projection: ReadingProjection = await service.project(
        guest_id=snapshot.guest_id,
        snapshot=snapshot,
        purpose=ReadingPurpose.DAILY_NOTE,
        requested_at=datetime.combine(day, time(_OPEN_HOUR_UTC), UTC),
    )
    revision = repository.revisions[
        (snapshot.guest_id, snapshot.profile_id, projection.active.revision_id)
    ]
    candidate = revision.evaluation.publishable_candidate
    if candidate is None:
        return ServedPair(unit="", day=day, view=None, unavailable=True)
    plan = next(r.plan for r in repository.plans.values() if r.id == revision.plan_id)
    refs = {claim.factor_ref for claim in candidate.evidence.claims}
    if candidate.semantic_blueprint is not None:
        refs |= set(candidate.semantic_blueprint.evidence_factor_refs)
    return plan, frozenset(refs), candidate.renderer_version


async def evaluate_unit(
    engine: NatalChartEngine, sky: SkyReader, unit: dict[str, Any]
) -> ServedUnit:
    profile = base._profile(engine, unit)
    week: WeekNote = build_week(
        profile.chart,
        chart_snapshot_id=UUID(int=0x2000 + int(profile.unit[1:])),
        owner_scope=profile.owner,
        local_date=profile.week_start,
        sky=sky,
        variety_key=base.VARIETY_KEY,
        date_only_sky_from=base.DATE_ONLY_SKY_FROM,
    )
    universe = week_universe(
        profile.chart, profile.week_start, sky, date_only_sky_from=base.DATE_ONLY_SKY_FROM
    )
    repository = MemoryReadingRepository()
    service = make_daily_service(engine, repository)
    snapshot = BirthSnapshotRecord(
        id=UUID(int=0x2000 + int(profile.unit[1:])),
        guest_id=_GUEST,
        profile_id=profile.owner,
        input_hash=b"week-matrix-served",
        birth_date_ciphertext="synthetic",
        result=profile.chart,
        created_at=datetime(2026, 1, 1, tzinfo=UTC),
    )
    result = ServedUnit(unit=profile.unit, tier=profile.tier, state=week.state.value)
    result.classes = {f"C{n}": 0 for n in range(1, 7)}
    for day in profile.days:
        served = await served_daily(service, repository, snapshot, day)
        if isinstance(served, ServedPair):
            served.unit = profile.unit
            result.pairs.append(served)
            continue
        plan, refs, renderer = served
        view, only = served_view(plan, refs, profile.chart, day, renderer)
        verbatim, _ = served_view(plan, refs, profile.chart, day, renderer, verbatim_renderer=True)
        if "C4" in contradictions(week, verbatim, universe):
            result.verbatim_renderer_c4_pairs += 1
        if {f.ref for f in week.factors} & {k.ref for k in view.factors}:
            result.week_factor_in_served_day_pairs += 1
        result.pairs.append(ServedPair(profile.unit, day, view, only))
        names = contradictions(week, view, universe)
        for name in names:
            result.classes[name] += 1
        if names:
            result.failures.append({"unit": profile.unit, "day": day.isoformat(), "classes": names})
    return result


def exit_gates(
    *, contradicting_pairs: int, passing_ready_pairs: int, reference_ok: bool
) -> dict[str, bool]:
    """The conditions of matrix 4 that the command's exit code answers to (#1199)."""

    return {
        "no_contradicting_pairs": contradicting_pairs == 0,
        "passing_ready_pairs_at_least_min": passing_ready_pairs >= base.MIN_PASSING_PAIRS,
        "reference_matrix_all_checks_pass": reference_ok,
    }


def run(sha: str) -> dict[str, object]:
    """Same units as ``week_matrix.run`` (the 40 manifest units and the reserves it used)."""

    reference = base.run(sha)
    manifest = json.loads(base.MANIFEST_PATH.read_text())
    wanted = {u["unit"]: u for u in manifest["units"]}
    wanted.update(
        {r["unit"]: r for r in manifest["reserves"] if r["unit"] in reference["reserve_units_used"]}  # type: ignore[operator]
    )
    engine = NatalChartEngine()
    sky = SkyReader(engine.calculate_transit_to_natal, engine.transiting_positions)

    async def go() -> list[ServedUnit]:
        return [await evaluate_unit(engine, sky, unit) for unit in wanted.values()]

    units = asyncio.run(go())
    ready = [u for u in units if u.state == "ready"]
    pairs = [p for u in units for p in u.pairs]
    served_pairs = [p for p in pairs if p.view is not None]
    ready_pairs = [p for u in ready for p in u.pairs]
    failures = [f for u in units for f in u.failures]
    ready_unavailable = [
        {"unit": p.unit, "day": p.day.isoformat()} for p in ready_pairs if p.view is None
    ]
    ready_checked = sum(1 for p in ready_pairs if p.view is not None)
    passing = ready_checked - sum(len(u.failures) for u in ready)
    per_class = {f"C{n}": sum(u.classes.get(f"C{n}", 0) for u in units) for n in range(1, 7)}
    served_only: dict[str, int] = {}
    for pair in served_pairs:
        for kind in pair.served_only:
            served_only[kind] = served_only.get(kind, 0) + 1
    by_tier: dict[str, dict[str, int]] = {}
    for pair_unit in units:
        row = by_tier.setdefault(
            pair_unit.tier, {"pairs": 0, "served": 0, "with_served_only_facts": 0}
        )
        row["pairs"] += len(pair_unit.pairs)
        row["served"] += sum(1 for p in pair_unit.pairs if p.view is not None)
        row["with_served_only_facts"] += sum(1 for p in pair_unit.pairs if p.served_only)
    return {
        "sha": sha,
        "manifest_version": manifest["manifest_version"],
        "units_evaluated": [u.unit for u in units],
        "evaluated_pairs": len(pairs),
        "served_daily_available_pairs": len(served_pairs),
        "served_daily_unavailable_pairs": len(pairs) - len(served_pairs),
        "ready_unit_pairs": len(ready_pairs),
        # Only a pair that was served AND checked can pass (matrix 4): a day with no published
        # Daily was never compared, so it is listed apart and is not a pass.
        "ready_unit_pairs_passing_against_served_daily": passing,
        "ready_unavailable_pairs": ready_unavailable,
        "insufficient_units_not_counted": [u.unit for u in units if u.state == "insufficient"],
        "contradictions_by_class": per_class,
        "contradicting_pairs": len(failures),
        "failures": failures,
        "renderer_comparison": RENDERER_COMPARISON,
        "c4_pairs_if_renderer_compared_verbatim": sum(u.verbatim_renderer_c4_pairs for u in units),
        "ready_pairs_whose_served_day_names_a_week_factor": sum(
            u.week_factor_in_served_day_pairs for u in ready
        ),
        "served_only_facts_by_kind": dict(sorted(served_only.items())),
        "by_tier": by_tier,
        "reference_matrix_all_checks_pass": reference["all_checks_pass"],
        "exit_gates": exit_gates(
            contradicting_pairs=len(failures),
            passing_ready_pairs=passing,
            reference_ok=reference["all_checks_pass"] is True,
        ),
        "not_covered": [
            "the transit orb version: a served revision does not carry it, the week's is used",
            "the week's own rules prefix, content and catalog versions are the week's, not served",
            "variety_exception pairs: not modelled, as in scripts.week_matrix",
            "served-only facts (natal aspects, houses, angles, date-only vibe) are counted, "
            "not scored: the week states no claim about them",
            "an in-memory reading repository stands in for the database; the Daily code path "
            "(project, planner, renderer, gates) is the real one",
            "no statistical bound is claimed from these pairs (matrix 4)",
        ],
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sha", default="unknown")
    parser.add_argument("--out", type=Path)
    args = parser.parse_args(argv)
    report = run(args.sha)
    text = json.dumps(report, indent=1, ensure_ascii=False)
    if args.out:
        args.out.write_text(text + "\n")
    print(text)
    gates = report["exit_gates"]
    return 0 if isinstance(gates, dict) and all(gates.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
