"""#701 AC5 successor C: an approximate-time Daily reuses the Sun sign's angles (root 09.12.2026).

An approximate Daily composes at most four time-stable placements, one situation each, so it met
at most four stories in 14 days (census 09.12: 37 of 37 approximate readers failed). With the
topic schedule on, the certain Sun placement already in the plan also opens the Sun sign's
modality situation and its approved extra angles, as a birth date alone does. Nothing is added to
the plan: no factor, fact, sky contact or date-only factor; the cap of four, the lens filter, the
chooser and frozen selections stay as they are. Exact, date-only and schedule-off plans do not
change. Readers whose actual eligible pool stays under five are reported apart, never counted as
meeting AC5.
"""

from datetime import timedelta
from itertools import pairwise
from typing import Any

import pytest

from app.domains.astro.models import TimePrecision
from app.domains.content import copy_approval
from app.domains.content.copy_approval import REGISTRY_PATH, parse_registry
from app.domains.readings.daily_personalization import (
    PERSONALIZATION_VERSION,
    PLACEMENT_ISSUES,
    SIGN_ELEMENTS,
    SUN_ISSUES,
    eligible_daily_situations,
)
from app.domains.readings.daily_psychology import DAILY_ISSUES, _situation_pool
from app.domains.readings.knowledge import semantic_arena
from app.domains.readings.models import (
    BackgroundLens,
    FactorConfidence,
    FactorKind,
    ReadingDomain,
    ReadingPlan,
    ReadingPurpose,
    SemanticArena,
)
from app.domains.readings.planner import ReadingPlanner
from app.domains.readings.renderers import DeterministicVietnameseRenderer
from tests.readings.test_application import MemoryReadingRepository
from tests.readings.test_daily_rotation import (
    OWNER_A,
    START,
    _open,
    _served,
    _service,
    _snapshots,
    _stored_plan,
    _topic_service,
    _variety,
)

SUN_ANGLE_RULES = ("element-sun-", "modality-sun-", "extra-sun-")
# The money lens only exists for the Daily context request with a MoneySituation (#711); a plan
# without one is refused, so it has its own tests and is not one of the reader-chosen lenses here.
LENSES = [
    lens for lens in BackgroundLens if lens not in (BackgroundLens.AUTO, BackgroundLens.MONEY)
]


def _approximate(snapshot: Any) -> Any:
    from dataclasses import replace

    chart = snapshot.result.model_copy(
        update={"time_precision": TimePrecision.APPROXIMATE, "houses": None, "angles": None}
    )
    return replace(snapshot, result=chart)


def _sun_angles(plan: ReadingPlan) -> list[str]:
    return [
        situation.rule_key
        for situation in eligible_daily_situations(plan)
        if situation.rule_key.startswith(SUN_ANGLE_RULES)
    ]


def _plan(chart: Any, *, schedule: bool = True, lens: BackgroundLens | None = None) -> ReadingPlan:
    variety = _variety(OWNER_A, START)
    if schedule:
        variety = variety.model_copy(update={"topic_history": ()})
    return ReadingPlanner().plan(
        chart,
        purpose=ReadingPurpose.DAILY_NOTE,
        editorial_seed=START.isoformat(),
        daily_variety=variety,
        background_lens=lens,
    )


def _sun(plan: ReadingPlan) -> Any:
    return next(
        (
            f
            for f in plan.factors
            if f.kind is FactorKind.PLANET_PLACEMENT and f.subjects == ("sun",)
        ),
        None,
    )


async def _days(snapshot: Any, *, schedule: bool, days: int = 28) -> list[tuple[str, ReadingPlan]]:
    repository = MemoryReadingRepository()
    service = _topic_service(repository) if schedule else _service(repository, START)
    served = []
    for offset in range(days):
        projection = await _open(service, snapshot, START + timedelta(days=offset))
        issue = _served(repository, projection).semantic_blueprint.mechanism_key
        served.append(
            (
                issue.removeprefix("psychology:"),
                _stored_plan(repository, projection.active.revision_id),
            )
        )
    return served


def test_the_personalization_version_moves_with_the_new_eligibility() -> None:
    assert PERSONALIZATION_VERSION == "daily-semantic-eligibility-v7"


async def test_qualified_approximate_readers_meet_five_stories_in_every_fourteen_days() -> None:
    """Production caller, topic schedule on. A reader qualifies when the actual eligible pool of
    their plan (after the lens filter, here the general one) holds five stories or more; each of
    their 14-day windows must then serve five or more. The others are listed, not counted.
    Before successor C no approximate pool exceeded four, so no reader qualified (RED)."""

    qualified: list[int] = []
    insufficient: list[tuple[int, int, bool]] = []
    for number, snapshot in enumerate(_snapshots(8)):
        snapshot = _approximate(snapshot)
        days = await _days(snapshot, schedule=True)
        plans = [plan for _, plan in days]
        # The composed plan is the same every day: a stable pool, never more than four factors.
        assert len({tuple(f.id for f in plan.factors) for plan in plans}) == 1
        plan = plans[0]
        assert 0 < len(plan.factors) <= 4
        assert all(f.kind is FactorKind.PLANET_PLACEMENT for f in plan.factors)
        assert all(p.daily_selection and p.daily_selection.transit_ref is None for p in plans)
        pool = {s.issue_key for s in _situation_pool(plan, eligible_daily_situations(plan))}
        issues = [issue for issue, _ in days]
        assert set(issues) <= pool
        # US-21 AC05: a stable pool never serves a situation two days running, across the
        # 12-day block boundaries too.
        assert all(a != b for a, b in pairwise(issues)), (number, issues)
        if len(pool) < 5:
            insufficient.append((number, len(pool), _sun(plan) is not None))
            continue
        qualified.append(number)
        for start in (0, 14):
            served = set(issues[start : start + 14])
            assert len(served) >= 5, (number, start, served, pool)
    assert qualified, ("no approximate reader has five eligible stories", insufficient)


@pytest.mark.parametrize("sign", sorted(SIGN_ELEMENTS))
def test_the_sun_sign_element_angle_opens_like_a_birth_date_alone(sign: str) -> None:
    """Plan C lists the element, modality and approved extras. The Sun placement's own situation
    is the sign's (Gemini: too-many-open-loops), not the element's (air: group-pressure), so the
    element angle is its own situation on the same Sun factor, ranked right below it, and is
    left out only when it repeats the sign's situation (Aries: quick-reply both ways)."""

    chart = _approximate(_snapshots(1)[0]).result
    plan = _plan(chart)
    sun = _sun(plan)
    assert sun is not None
    sun_id = f"natal:sun:sign:{sign}"
    moved = sun.model_copy(update={"id": sun_id, "evidence_refs": (sun_id,)})
    plan = plan.model_copy(
        update={
            "factors": tuple(moved if f is sun else f for f in plan.factors),
            "hero_factor_refs": tuple(
                sun_id if ref == sun.id else ref for ref in plan.hero_factor_refs
            ),
        }
    )
    on_sun = [s for s in eligible_daily_situations(plan) if s.factor_refs == (sun_id,)]
    element = PLACEMENT_ISSUES["sun"][SIGN_ELEMENTS[sign]]
    elements = [s for s in on_sun if s.rule_key == f"element-sun-{sign}"]
    assert on_sun[0].rule_key == f"placement-sun-{sign}"
    assert on_sun[0].issue_key == SUN_ISSUES[sign]
    if element == SUN_ISSUES[sign]:
        assert not elements
    else:
        assert [s.issue_key for s in elements] == [element]
        assert on_sun[1].rule_key == f"element-sun-{sign}"
    keys = [s.issue_key for s in on_sun]
    assert len(keys) == len(set(keys))


@pytest.mark.parametrize("lens", LENSES)
def test_the_lens_filter_still_decides_and_never_changes_factors_or_evidence(
    lens: BackgroundLens,
) -> None:
    """US-03 AC22 and the lens arena: factors and evidence are the lens-free ones; the chosen
    situation belongs to the lens arena (or the note falls back as before)."""

    renderer = DeterministicVietnameseRenderer()
    issues = {issue.key: issue for issue in DAILY_ISSUES}
    for snapshot in _snapshots(4):
        chart = _approximate(snapshot).result
        plain = _plan(chart)
        framed = _plan(chart, lens=lens)
        assert framed.factors == plain.factors
        assert renderer.render(framed).evidence == renderer.render(plain).evidence
        selection = framed.daily_selection
        assert selection is not None
        arena = semantic_arena(lens)
        if selection.issue_key in issues:
            assert arena is SemanticArena.GENERAL or arena in issues[selection.issue_key].arenas


def test_schedule_off_exact_and_date_only_plans_get_no_approximate_sun_angles() -> None:
    snapshot = _snapshots(1)[0]
    approximate = _approximate(snapshot).result
    assert not _sun_angles(_plan(approximate, schedule=False))
    exact = _plan(snapshot.result)
    assert exact.precision is TimePrecision.EXACT
    assert not _sun_angles(exact)


def _with(plan: ReadingPlan, **update: Any) -> ReadingPlan:
    sun = _sun(plan)
    factors = tuple(f.model_copy(update=update) if f is sun else f for f in plan.factors)
    return plan.model_copy(update={"factors": factors})


@pytest.mark.parametrize(
    "update",
    [
        {"confidence": FactorConfidence.MEDIUM},
        {"confidence": FactorConfidence.LIMITED},
        {"domain": ReadingDomain.EMOTIONS},
        {"subjects": ("sun", "moon")},
        {"kind": FactorKind.HOUSE_PLACEMENT},
        {"evidence_refs": ()},
        {"child_refs": ("natal:placement:moon:aries",)},
    ],
)
def test_an_uncertain_or_malformed_sun_opens_no_angle(update: dict[str, Any]) -> None:
    chart = _approximate(_snapshots(1)[0]).result
    plan = _plan(chart)
    assert _sun(plan) is not None and _sun_angles(plan)
    assert not _sun_angles(_with(plan, **update))


def test_without_a_sun_placement_no_angle_opens() -> None:
    chart = _approximate(_snapshots(1)[0]).result
    plan = _plan(chart)
    sun = _sun(plan)
    assert sun is not None
    without = plan.model_copy(update={"factors": tuple(f for f in plan.factors if f is not sun)})
    assert not _sun_angles(without)


@pytest.mark.parametrize("phase", ["pending", "bad-digest"])
def test_pending_or_broken_sun_sentences_never_open_an_extra_angle(
    phase: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    import json

    raw = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
    entries = []
    for item in raw["entries"]:
        if item["id"].startswith("situation.sun.") and item.get("status") == "approved":
            item = (
                {k: item[k] for k in ("id", "category", "text")} | {"status": "pending"}
                if phase == "pending"
                else item | {"digest": "0" * 64}
            )
        entries.append(item)
    registry = parse_registry({"version": raw["version"], "entries": entries})
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)
    chart = _approximate(_snapshots(1)[0]).result
    rules = _sun_angles(_plan(chart))
    assert not [rule for rule in rules if rule.startswith("extra-sun-")]


async def test_an_approximate_daily_replays_its_frozen_situation() -> None:
    snapshot = _approximate(_snapshots(1)[0])
    repository = MemoryReadingRepository()
    service = _topic_service(repository)
    day = START + timedelta(days=3)
    first = await _open(service, snapshot, day)
    again = await _open(service, snapshot, day, hour=15)
    assert again.active.revision_id == first.active.revision_id
    plan = _stored_plan(repository, first.active.revision_id)
    assert plan.daily_selection is not None
    DeterministicVietnameseRenderer().render(plan)  # the frozen selection still matches
