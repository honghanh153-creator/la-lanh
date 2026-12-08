"""#1078: approved Daily bundles share the calendar with the authored rotation.

Serving only bundles brought a whole card back after (bundles x days between appearances), 18 days
for 9 bundles of a situation served every second day, against US-21 AC03 (90 days) and the 365-day
promise of plans without rotation. A bundle now takes one calendar day of every window
(``bundle_ordinal_on_day``, keyed by the bundle's registry number); every other day is the
authored rotation, unchanged.

Synthetic sentences only; no personal data.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Callable
from dataclasses import replace
from datetime import UTC, date, datetime, time, timedelta
from itertools import pairwise
from typing import Any

import pytest

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import DateOnlySunResult, NatalChart, ZodiacSign
from app.domains.content import copy_approval
from app.domains.content.copy_approval import (
    BUNDLE_MAX_ORDINAL,
    BUNDLE_PARTS,
    approved_bundle_ordinals,
    approved_bundles,
    load_registry,
)
from app.domains.readings import daily_psychology
from app.domains.readings.application import ReadingApplicationService, ReadingContentRejected
from app.domains.readings.daily_personalization import SupportedSituation
from app.domains.readings.daily_psychology import (
    DAILY_ISSUES,
    DAILY_PSYCHOLOGY_MATRIX_VERSION,
    apply_daily_psychology,
    daily_content_fingerprint,
    split_scene_lead,
)
from app.domains.readings.daily_rotation import (
    BUNDLE_WINDOW_DAYS,
    LEGACY_BUNDLE_WINDOW_DAYS,
    bundle_ordinal_on_day,
    daily_variety_seed,
    day_index,
)
from app.domains.readings.headline_rewrites import served_headline
from app.domains.readings.knowledge import full_frame
from app.domains.readings.models import (
    BackgroundLens,
    DailyVariety,
    ReadingCandidate,
    ReadingPlan,
    ReadingPurpose,
)
from app.domains.readings.planner import ReadingPlanner
from tests.readings.test_application import (
    MemoryReadingRepository,
    _date_only_snapshot,
    _exact_snapshot,
)
from tests.readings.test_daily_bundles import _all_bundles, _line, _use
from tests.readings.test_daily_rotation import (
    GUEST,
    KEY,
    OWNER_A,
    OWNER_B,
    START,
    _snapshots,
    _variety,
)

Card = tuple[str, str, str]
Note = tuple[str, str, Card]  # (situation, scene key, card)

# Real offsets: the first rotation day, a date near today's day index, the turn of a year and a
# leap day.
STARTS = (START, date(2026, 12, 7), date(2027, 12, 20), date(2028, 2, 20))
DAYS = 400
ISSUES = {issue.key: issue for issue in DAILY_ISSUES}


def _bundle_count(count: int) -> Callable[[pytest.MonkeyPatch], None]:
    def use(monkeypatch: pytest.MonkeyPatch) -> None:
        _use(monkeypatch, _all_bundles(count))

    return use


def _note(plan: ReadingPlan) -> Note:
    frame = apply_daily_psychology(plan, full_frame(plan))
    situation = frame.scene_key.split(":")[1]
    return situation, frame.scene_key, (frame.hook, frame.manifestation, frame.micro_action)


def _run(plans: list[ReadingPlan]) -> list[Note]:
    return [_note(plan) for plan in plans]


# (rule, what breaks it, the day it breaks). "What" names the card or the axis value, so a new
# failure on a different card is never hidden by a B0 failure that falls on the same day.
Violation = tuple[str, tuple[object, ...], int]
AXES = ("headline", "scene", "action")


def _violations(notes: list[Note], window: int) -> set[Violation]:
    """Every break of a card rule, keyed by what breaks and the day it breaks:

    - ``whole-card``: (card), the day a whole card is seen again within ``window`` days (AC03);
    - ``axis``: (situation, axis, value), the day a situation's appearance repeats a value of its
      previous appearance (AC02);
    - ``adjacent``: (card before, card after), the day sharing more than 60% of situation, title,
      scene and action with the day before (owner rule 21.10).

    Natal reader, 13 bundles: B0 shows one authored card C on days 102, 192, 232 and 278, so B0
    owes (C, 232) and (C, 278). Day 232 becomes a bundle day and only (C, 278) is left, inside B0.
    """

    found: set[Violation] = set()
    last_seen: dict[Card, int] = {}
    previous: dict[str, Card] = {}
    for day, (situation, _, card) in enumerate(notes):
        if card in last_seen and day - last_seen[card] < window:
            found.add(("whole-card", (card,), day))
        last_seen[card] = day
        if situation in previous:
            for axis, before, now in zip(AXES, previous[situation], card, strict=True):
                if before == now:
                    found.add(("axis", (situation, axis, now), day))
        previous[situation] = card
    for day, ((s1, _, c1), (s2, _, c2)) in enumerate(pairwise(notes)):
        if ((s1 == s2) + sum(a == b for a, b in zip(c1, c2, strict=True))) / 4 > 0.6:
            found.add(("adjacent", (c1, c2), day + 1))
    return found


def _assert_schedule(
    with_bundles: list[Note], rotation: list[Note], count: int, *, window: int = 90
) -> set[Violation]:
    """The contract, checked on the rendered text (not on counts). Returns the violations the
    authored rotation already has on this caller without any bundle (B0); bundles may add none.
    Only a caller whose B0 set is empty meets AC02/AC03 outright, so tests claim that explicitly."""

    assert len(with_bundles) == len(rotation)
    served = 0
    for (situation, key, card), authored in zip(with_bundles, rotation, strict=True):
        if ":bundle-" not in key:
            # Every other day is the authored rotation, byte for byte.
            assert (situation, key, card) == authored
            continue
        assert situation == authored[0]  # a bundle never changes the situation of the day
        served += 1
        hook, scene, action = card
        marker = hook.split(" bộ ", 1)[1]  # "<nn> của <situation>."
        assert marker in scene and action.endswith(marker), card  # whole, never mixed
        assert situation in marker
        assert 1 <= int(marker.split(" ", 1)[0]) <= count
    assert served > 0
    # A bundle never comes back within the window, whatever happened in between.
    last_seen: dict[Card, int] = {}
    for day, (_, key, card) in enumerate(with_bundles):
        if ":bundle-" in key:
            assert day - last_seen.get(card, -window) >= window, (card, day)
            last_seen[card] = day
    debt = _violations(rotation, window)
    new = _violations(with_bundles, window) - debt
    assert not new, sorted(new)
    return debt


def _compare(
    monkeypatch: pytest.MonkeyPatch, plans: list[ReadingPlan], count: int
) -> tuple[list[Note], list[Note]]:
    _use(monkeypatch, [])
    rotation = _run(plans)
    _bundle_count(count)(monkeypatch)
    return _run(plans), rotation


# ------------------------------------------------------------------ pure schedule


@pytest.mark.parametrize("window", [BUNDLE_WINDOW_DAYS, LEGACY_BUNDLE_WINDOW_DAYS])
def test_every_bundle_ordinal_takes_one_day_of_every_window(window: int) -> None:
    seed = daily_variety_seed(KEY, OWNER_A, "catalog-x")
    days = [bundle_ordinal_on_day(seed, "quick-reply", day, window) for day in range(window * 4)]
    for start in range(0, len(days), window):
        assert sorted(days[start : start + window]) == list(range(1, window + 1))
    for ordinal in (1, 2, 9, 13, window):
        seen = [day for day, value in enumerate(days) if value == ordinal]
        assert all(b - a == window for a, b in pairwise(seen))  # back exactly every window
    # Root on #1091: the permutation covers the whole window and ignores how many bundles are
    # approved, so it has no count argument at all. It no longer spreads approved bundles evenly
    # inside a window; each one still owns exactly one day of every window.
    # Per person and per situation: other readers get other days and another order. Compared
    # over the same days; a schedule that ignored the seed would make both lists equal.
    other = daily_variety_seed(KEY, OWNER_B, "catalog-x")
    span = range(len(days))
    assert days != [bundle_ordinal_on_day(other, "quick-reply", day, window) for day in span]
    assert days != [bundle_ordinal_on_day(seed, "repair-reply", day, window) for day in span]

    def seed_ignored(_seed: str, *rest: object) -> int:
        return bundle_ordinal_on_day("ignored", *rest)  # type: ignore[arg-type]

    mine = [seed_ignored(seed, "quick-reply", day, window) for day in span]
    assert mine == [seed_ignored(other, "quick-reply", day, window) for day in span]


def test_ordinals_past_the_window_never_get_a_day() -> None:
    days = [bundle_ordinal_on_day("ab" * 16, "quick-reply", day, 3) for day in range(30)]
    assert set(days) == {1, 2, 3} and days == days[:3] * 10
    assert BUNDLE_MAX_ORDINAL == BUNDLE_WINDOW_DAYS  # every valid registry number has a day
    with pytest.raises(ValueError):
        bundle_ordinal_on_day("ab" * 16, "quick-reply", -1, 97)
    with pytest.raises(ValueError):
        bundle_ordinal_on_day("ab" * 16, "quick-reply", 1, 0)


@pytest.mark.parametrize("count", [1, 4, 9, 13])
@pytest.mark.parametrize(
    "window,cycles",
    [(BUNDLE_WINDOW_DAYS, range(1, 7)), (LEGACY_BUNDLE_WINDOW_DAYS, range(2, 7))],
    ids=["rotation", "legacy"],
)
def test_a_situation_on_a_fixed_cycle_meets_every_bundle_once_in_k_windows(
    count: int, window: int, cycles: range
) -> None:
    """Coverage bound fixed before running, independent of the planner (root on #1091). A
    situation served every k days (any phase) has E = window eligible days in any k * window
    consecutive days, counted without ``bundle_ordinal_on_day``. Each bundle owns one residue of the
    window (it comes back exactly every window), and k is prime to 97 and 367, so by the Chinese
    remainder theorem those E days hit every residue once: H = B and D = B. The bound covers
    this calendar span only; it does not promise N/N to a reader with fewer than B eligible days
    (planner-chosen situations are measured in the service test below)."""

    seed = daily_variety_seed(KEY, OWNER_A, "catalog-x")
    for k in cycles:
        for phase in range(k):
            for start in (0, 50, 1000):
                eligible = [day for day in range(start, start + k * window) if day % k == phase]
                assert len(eligible) == window  # E
                ordinals = [
                    bundle_ordinal_on_day(seed, "quick-reply", day, window) for day in eligible
                ]
                hits = [ordinal for ordinal in ordinals if ordinal <= count]  # approved 01..count
                assert sorted(hits) == list(range(1, count + 1)), (k, phase, start)  # H = D = B


def test_fixed_cycle_bound_goes_red_when_the_window_shares_a_factor_with_the_cycle() -> None:
    """Negative control: with a 96-day window a situation served every second day sees only
    one parity of the window, so the bound above must fail for nine bundles."""

    seed = daily_variety_seed(KEY, OWNER_A, "catalog-x")
    eligible = [day for day in range(2 * 96) if day % 2 == 0]
    hits = {bundle_ordinal_on_day(seed, "quick-reply", day, 96) for day in eligible}
    assert not hits >= set(range(1, 10))


# ------------------------------------------------------------------ approval changes

SITUATION = "quick-reply"


def _shown_numbers(
    plans: list[ReadingPlan], approved: set[str], monkeypatch: pytest.MonkeyPatch
) -> list[str | None]:
    """Through the real caller, with ``SITUATION`` served every day: the registry number of the
    bundle shown each day (``None`` on an authored day)."""

    _use(
        monkeypatch, [_line(SITUATION, n, part) for n in sorted(approved) for part in BUNDLE_PARTS]
    )
    shown: list[str | None] = []
    for plan in plans:
        situation, key, card = _note(plan)
        assert situation == SITUATION
        shown.append(card[0].split(" bộ ", 1)[1].split(" ", 1)[0] if ":bundle-" in key else None)
    return shown


def _legacy_plans(days: int) -> list[ReadingPlan]:
    source = DateOnlySunResult(
        status="certain",
        sign=ZodiacSign.CANCER,
        candidates=(ZodiacSign.CANCER,),
        provenance=_date_only_snapshot(GUEST, OWNER_A).result.provenance,
    )
    planner = ReadingPlanner()
    return [
        planner.plan(
            source,
            purpose=ReadingPurpose.DAILY_NOTE,
            editorial_seed=(date(2027, 12, 1) + timedelta(days=offset)).isoformat(),
        )
        for offset in range(days)
    ]


@pytest.mark.parametrize(
    "before,after,kept,legacy",
    [
        ({"01"}, {"01", "02"}, "01", False),  # one more bundle, after the kept one
        ({"05"}, {"02", "05"}, "05", False),  # inserted before the kept one
        ({"01", "02", "03"}, {"01", "03"}, "03", False),  # another one withdrawn
        ({"01", "09"}, {"01", "04", "09"}, "09", False),  # sparse numbers
        ({"05"}, {"02", "05"}, "05", True),  # plan without rotation
    ],
    ids=["count-grows", "insert-before", "withdraw-other", "sparse", "legacy"],
)
def test_approving_or_withdrawing_a_bundle_never_brings_an_unchanged_bundle_back_early(
    before: set[str], after: set[str], kept: str, legacy: bool, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Root on #1091: a bundle whose text did not change must keep its calendar days when other
    bundles of its situation are approved or withdrawn. The approval may land on any day, so
    every switch day of one window is tried; the bundle never comes back within 90 days (365 for
    plans without rotation), and every day without a bundle stays the authored card."""

    window, minimum = (LEGACY_BUNDLE_WINDOW_DAYS, 365) if legacy else (BUNDLE_WINDOW_DAYS, 90)
    supported = SupportedSituation(
        issue_key=SITUATION,
        meaning="Câu thử nghĩa.",
        factor_refs=(),
        rule_key="schedule-fixture",
        rank=(1, 0, 0),
    )
    monkeypatch.setattr(daily_psychology, "eligible_daily_situations", lambda _plan: (supported,))
    days = 4 * window
    plans = (
        _legacy_plans(days)
        if legacy
        else _date_only(lambda day: _variety(OWNER_A, day), START, days=days)
    )
    old, new = (_shown_numbers(plans, numbers, monkeypatch) for numbers in (before, after))
    early: list[tuple[int, int]] = []
    for switch in range(window, 2 * window):
        seen = [day for day in range(days) if (old if day < switch else new)[day] == kept]
        assert any(day < switch for day in seen) and any(day >= switch for day in seen)
        early.extend((switch, b - a) for a, b in pairwise(seen) if b - a < minimum)
    assert not early, early[:5]


# ------------------------------------------------------------------ real caller


def _date_only(
    variety: Callable[[date], DailyVariety | None], start: date, *, days: int = DAYS
) -> list[ReadingPlan]:
    snapshot = _date_only_snapshot(GUEST, OWNER_A)
    planner = ReadingPlanner()
    return [
        planner.plan(
            snapshot.result,
            purpose=ReadingPurpose.DAILY_NOTE,
            editorial_seed=(start + timedelta(days=offset)).isoformat(),
            daily_variety=variety(start + timedelta(days=offset)),
        )
        for offset in range(days)
    ]


@pytest.mark.parametrize("count", [1, 4, 9, 13])
@pytest.mark.parametrize("start", STARTS, ids=lambda day: day.isoformat())
def test_date_only_reader_meets_every_bundle_and_no_card_twice_in_90_days(
    count: int, start: date, monkeypatch: pytest.MonkeyPatch
) -> None:
    plans = _date_only(lambda day: _variety(OWNER_A, day), start)
    with_bundles, rotation = _compare(monkeypatch, plans, count)
    assert _assert_schedule(with_bundles, rotation, count) == set()  # AC02/AC03 met outright
    # Every bundle of each situation the reader meets shows up within 400 days.
    for situation in {situation for situation, _, _ in with_bundles}:
        markers = {
            card[0].split(" bộ ", 1)[1]
            for served, key, card in with_bundles
            if served == situation and ":bundle-" in key
        }
        assert len(markers) == count, (situation, sorted(markers))


@pytest.mark.parametrize("count", [1, 4, 9, 13])
def test_switching_the_topic_schedule_and_the_sky_on_never_brings_a_bundle_back_early(
    count: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    # The occurrence count behind the authored rotation restarts at each switch (top-3, topic
    # schedule, date-only sky); a bundle's calendar days do not.
    start = date(2026, 11, 1)

    def variety(day: date) -> DailyVariety:
        offset = (day - start).days
        base = _variety(OWNER_A, day)
        if offset < 130:
            return base
        if offset < 260:
            return base.model_copy(update={"topic_history": ()})
        return base.model_copy(update={"topic_history": (), "sky_contacts": ()})

    plans = _date_only(variety, start)
    with_bundles, rotation = _compare(monkeypatch, plans, count)
    # At a switch the authored rotation alone can repeat a card or an axis (B0 debt, returned
    # here and not claimed as AC03); bundles add no pair to it and keep their own 90 days.
    _assert_schedule(with_bundles, rotation, count)


@pytest.mark.parametrize("count", [1, 9, 13])
def test_full_chart_reader_through_the_planner_keeps_bundles_90_days_apart(
    count: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    snapshot = _exact_snapshot(GUEST, OWNER_A, NatalChartEngine())
    chart = snapshot.result
    assert isinstance(chart, NatalChart)
    start = date(2026, 12, 7)
    planner = ReadingPlanner()
    plans = [
        planner.plan(
            chart,
            purpose=ReadingPurpose.DAILY_NOTE,
            editorial_seed=(start + timedelta(days=offset)).isoformat(),
            daily_variety=_variety(OWNER_A, start + timedelta(days=offset)),
        )
        for offset in range(DAYS)
    ]
    with_bundles, rotation = _compare(monkeypatch, plans, count)
    # The authored natal rotation walks reshuffled cycles per axis by calendar day, so whole
    # cards and axes already come back without bundles (B0 debt, not claimed as AC03); bundles
    # add no pair to it, keep their own 90 days and leave every other day unchanged.
    assert _assert_schedule(with_bundles, rotation, count)  # the debt is real and measured


@pytest.mark.parametrize("count", [1, 4, 9, 13])
def test_plan_without_rotation_keeps_365_distinct_cards(
    count: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    source = DateOnlySunResult(
        status="certain",
        sign=ZodiacSign.CANCER,
        candidates=(ZodiacSign.CANCER,),
        provenance=_date_only_snapshot(GUEST, OWNER_A).result.provenance,
    )
    planner = ReadingPlanner()
    plans = [
        planner.plan(
            source,
            purpose=ReadingPurpose.DAILY_NOTE,
            editorial_seed=(date(2027, 12, 1) + timedelta(days=offset)).isoformat(),
        )
        for offset in range(LEGACY_BUNDLE_WINDOW_DAYS)
    ]
    with_bundles, rotation = _compare(monkeypatch, plans, count)
    # Plans without rotation promise 365 distinct cards; the per-axis change of AC02 is not their
    # promise, so only the whole-card rule must hold outright, and bundles add no pair.
    debt = _assert_schedule(with_bundles, rotation, count, window=365)
    assert "whole-card" not in {rule for rule, _, _ in debt}


# ------------------------------------------------------------------ production service


class _RecordingRenderer:
    """Keeps each plan the service hands to its renderer, then renders it unchanged."""

    def __init__(self, inner: Any) -> None:
        self.inner = inner
        self.plans: list[ReadingPlan] = []

    def render(self, plan: ReadingPlan) -> ReadingCandidate:
        self.plans.append(plan)
        return self.inner.render(plan)  # type: ignore[no-any-return]


SERVICE_START = date(2026, 11, 1)
TOPIC_FROM = SERVICE_START + timedelta(days=130)
SKY_FROM = SERVICE_START + timedelta(days=260)
_SERVICE_PLANS: dict[str, list[ReadingPlan]] = {}


def _service_snapshot(name: str) -> Any:
    if name == "natal":
        return _exact_snapshot(GUEST, OWNER_A, NatalChartEngine())
    sign, owner = name.split("-")
    snapshot = _date_only_snapshot(GUEST, OWNER_A if owner == "a" else OWNER_B)
    source = DateOnlySunResult(
        status="certain",
        sign=ZodiacSign(sign),
        candidates=(ZodiacSign(sign),),
        provenance=snapshot.result.provenance,
    )
    return replace(snapshot, result=source)


async def _service_plans(name: str, snapshot: Any) -> list[ReadingPlan]:
    """The plan of every day exactly as ``ReadingApplicationService.project`` builds it: rotation
    from the first day, the topic schedule from day 130 and the date-only sky from day 260. Topic
    history (the earlier days of the block, at most six), sky contacts and transits all come from
    the service itself. Built once with an empty registry, where every day must publish: a
    rejected day raises ``ReadingContentRejected`` and fails the test."""

    if name not in _SERVICE_PLANS:
        repository = MemoryReadingRepository()
        service = ReadingApplicationService(
            repository,
            NatalChartEngine(),
            daily_variety_key=KEY,
            daily_variety_from=SERVICE_START,
            daily_topic_schedule_from=TOPIC_FROM,
            daily_date_only_sky_from=SKY_FROM,
        )
        recorder = _RecordingRenderer(service._renderer)
        service._renderer = recorder  # type: ignore[assignment]
        plans = []
        for offset in range(DAYS):
            day = SERVICE_START + timedelta(days=offset)
            # Root P2 on #1091: a rejected day is a failure here, never skipped.
            projection = await service.project(
                guest_id=GUEST,
                snapshot=snapshot,
                purpose=ReadingPurpose.DAILY_NOTE,
                requested_at=datetime.combine(day, time(2), UTC),
            )
            plans.append(recorder.plans[-1])
            served = next(
                revision.evaluation.publishable_candidate
                for key, revision in repository.revisions.items()
                if key[2] == projection.active.revision_id
            )
            assert served is not None and served.semantic_blueprint is not None
            # The recorded plan is the one served: same situation and same card.
            assert _note(plans[-1])[1] == served.semantic_blueprint.scene_key
            assert _note(plans[-1])[2][2] == served.micro_action
        _SERVICE_PLANS[name] = plans
    return _SERVICE_PLANS[name]


async def test_the_service_fixture_fails_on_a_rejected_day(monkeypatch: pytest.MonkeyPatch) -> None:
    """Negative control for the P2 above: a rejection inside the fixture surfaces."""

    def reject(*_args: object, **_kwargs: object) -> None:
        raise ReadingContentRejected

    _use(monkeypatch, [])
    monkeypatch.setattr(ReadingApplicationService, "_deterministic_revision", reject)
    try:
        with pytest.raises(ReadingContentRejected):
            await _service_plans("control", _service_snapshot("pisces-a"))
    finally:
        _SERVICE_PLANS.pop("control", None)


SERVICE_READERS = ("pisces-a", "aries-b", "libra-a", "libra-b", "natal")


@pytest.mark.parametrize("count", [1, 9, 13])
@pytest.mark.parametrize("name", SERVICE_READERS)
async def test_production_service_plans_through_three_phases_add_no_new_violation(
    name: str, count: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Codex QA on #1091: the switch is proven on the plans the production service builds, not on
    a hand-made empty history. Readers: three Sun signs and both seeds date-only, and a full chart
    with its transits; 400 days through top-3, the topic schedule and the date-only sky."""

    _use(monkeypatch, [])
    snapshot = _service_snapshot(name)
    plans = await _service_plans(name, snapshot)
    with_bundles, rotation = _compare(monkeypatch, plans, count)
    debt = _assert_schedule(with_bundles, rotation, count)
    # Bounds fixed before running: eligible days E come from the B0 run (no bundle calendar), and
    # these plans carry no Relationships lens, so every day of a situation is eligible. Hits H
    # stay within E and no bundle shows more than once per window. No lower bound holds for a
    # reader whose situation days miss the calendar slots (measured, kept open in the PR).
    assert all(plan.background_lens is None for plan in plans)
    eligible = Counter(situation for situation, _, _ in rotation)
    hits = Counter(situation for situation, key, _ in with_bundles if ":bundle-" in key)
    shows = Counter((situation, key) for situation, key, _ in with_bundles if ":bundle-" in key)
    assert all(hits[situation] <= eligible[situation] for situation in hits)
    assert all(seen <= -(-DAYS // BUNDLE_WINDOW_DAYS) for seen in shows.values())
    if name == "natal":
        assert debt  # B0 debt of the natal rotation exists and is not claimed as AC03
    # Coverage is exactly the calendar bound: a bundle is served on a day if and only if its
    # calendar slot falls on a day its situation is served; none is lost or added.
    seed = daily_variety_seed(KEY, snapshot.profile_id, DAILY_PSYCHOLOGY_MATRIX_VERSION)
    for offset, (situation, key, _card) in enumerate(with_bundles):
        local_day = day_index(SERVICE_START + timedelta(days=offset))
        ordinal = bundle_ordinal_on_day(seed, situation, local_day, BUNDLE_WINDOW_DAYS)
        assert (":bundle-" in key) == (ordinal <= count), (offset, key, ordinal)
        if ordinal <= count:  # the synthetic bundles are numbered 01..count
            assert key.endswith(f":bundle-{ordinal:02d}"), (key, ordinal)


def test_violation_check_goes_red_on_a_new_pair(monkeypatch: pytest.MonkeyPatch) -> None:
    """Negative controls: the old bundle-only selector brought a bundle back after 18 days, and an
    authored card shown twice is a new whole-card pair; the checks above must catch both."""

    plans = _date_only(lambda day: _variety(OWNER_A, day), START)
    with_bundles, rotation = _compare(monkeypatch, plans, 4)
    assert _violations(rotation, 90) == set()
    first = next(day for day, (_, key, _) in enumerate(with_bundles) if ":bundle-" in key)
    early = list(with_bundles)
    early[first + 18] = (rotation[first + 18][0], *with_bundles[first][1:])
    assert ("whole-card", (with_bundles[first][2],), first + 18) in _violations(early, 90)
    with pytest.raises(AssertionError):
        _assert_schedule(early, rotation, 4)
    authored = list(with_bundles)
    day = next(d for d in range(first + 1, len(rotation)) if ":bundle-" not in rotation[d][1])
    authored[day + 30] = rotation[day]
    assert ("whole-card", (rotation[day][2],), day + 30) in _violations(authored, 90) - _violations(
        rotation, 90
    )
    with pytest.raises(AssertionError):
        _assert_schedule(authored, rotation, 4)


def _by_rule_and_day(found: set[Violation]) -> set[tuple[str, int]]:
    """The old key, kept only to show what it hid."""

    return {(rule, day) for rule, _what, day in found}


def test_a_new_failure_on_another_card_the_same_day_as_b0_debt_is_caught() -> None:
    """Root on #1091: B0 repeats card C on day d; a mutant repeats a different card D on day d.
    Keyed by (rule, day) the mutant hid inside B0's debt; keyed by card it is a new failure. The
    same for an axis: another value repeated on the day B0 repeats one."""

    def card(name: str) -> Card:
        return (f"{name} tiêu đề", f"{name} cảnh", f"{name} việc")

    names = [f"t{n}" for n in range(12)]
    b0: list[Note] = [("s", f"k{n}", card(name)) for n, name in enumerate(names)]
    b0[10] = b0[2]  # B0 debt: card t2 again on day 10
    mutant = list(b0)
    mutant[10] = b0[3]  # day 10 now repeats another card, t3
    debt, found = _violations(b0, 90), _violations(mutant, 90)
    assert ("whole-card", (card("t2"),), 10) in debt
    assert _by_rule_and_day({v for v in found if v[0] == "whole-card"}) <= _by_rule_and_day(debt)
    assert ("whole-card", (card("t3"),), 10) in found - debt

    # Axis: B0's day 5 repeats the scene of day 4; the mutant's day 5 repeats the action instead.
    axis_b0 = [("s", f"k{n}", card(name)) for n, name in enumerate(names)]
    axis_b0[5] = ("s", "k5", ("t5 tiêu đề", "t4 cảnh", "t5 việc"))
    axis_mutant = list(axis_b0)
    axis_mutant[5] = ("s", "k5", ("t5 tiêu đề", "t5 cảnh", "t4 việc"))
    axis_debt, axis_found = _violations(axis_b0, 90), _violations(axis_mutant, 90)
    assert ("axis", ("s", "scene", "t4 cảnh"), 5) in axis_debt
    assert ("axis", 5) in _by_rule_and_day(axis_debt) & _by_rule_and_day(axis_found)
    assert ("axis", ("s", "action", "t4 việc"), 5) in axis_found - axis_debt


async def _published(snapshot: Any, registry: Any, monkeypatch: pytest.MonkeyPatch) -> list[Note]:
    """What the production service publishes over 400 days, nothing mocked but the registry it
    reads: its own scheduler, topic history, sky contacts, transits, gates and bundle days."""

    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)
    repository = MemoryReadingRepository()
    service = ReadingApplicationService(
        repository,
        NatalChartEngine(),
        daily_variety_key=KEY,
        daily_variety_from=SERVICE_START,
        daily_topic_schedule_from=TOPIC_FROM,
        daily_date_only_sky_from=SKY_FROM,
    )
    notes: list[Note] = []
    for offset in range(DAYS):
        projection = await service.project(
            guest_id=GUEST,
            snapshot=snapshot,
            purpose=ReadingPurpose.DAILY_NOTE,
            requested_at=datetime.combine(SERVICE_START + timedelta(days=offset), time(2), UTC),
        )
        served = next(
            revision.evaluation.publishable_candidate
            for key, revision in repository.revisions.items()
            if key[2] == projection.active.revision_id
        )
        assert served is not None and served.semantic_blueprint is not None
        blueprint = served.semantic_blueprint
        notes.append(
            (
                blueprint.mechanism_key.split(":")[1],
                blueprint.scene_key,
                (served.hook, served.manifestation, served.micro_action),
            )
        )
    return notes


async def test_production_service_end_to_end_with_the_real_registry(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Unmocked: the real registry (its approved bundles) against the same registry without any
    bundle (B0), through the service, for synthetic full charts that meet comparison-loop. No day
    is rejected; bundle days are whole approved bundles; every other day is B0; no new violation;
    a bundle shows exactly on its calendar slot. Exposure is measured, not promised: a bundle
    shows only when its calendar day meets a day of its situation (see the PR for the numbers)."""

    real = copy_approval._runtime_registry()
    without = {key: entry for key, entry in real.items() if not key.startswith("daily.bundle.")}
    bundle_days = 0
    for snapshot in _snapshots(7)[0::3]:
        with_bundles = await _published(snapshot, real, monkeypatch)
        b0 = await _published(snapshot, without, monkeypatch)
        monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: real)
        seed = daily_variety_seed(KEY, snapshot.profile_id, DAILY_PSYCHOLOGY_MATRIX_VERSION)
        for offset, ((situation, key, card), authored) in enumerate(
            zip(with_bundles, b0, strict=True)
        ):
            assert situation == authored[0]
            bundles = approved_bundle_ordinals(situation)
            ordinal = bundle_ordinal_on_day(
                seed,
                situation,
                day_index(SERVICE_START + timedelta(days=offset)),
                BUNDLE_WINDOW_DAYS,
            )
            assert (":bundle-" in key) == (ordinal in bundles), (offset, key)
            if ordinal not in bundles:
                assert (situation, key, card) == authored
                continue
            bundle_days += 1
            assert key == f"psychology:{situation}:bundle-{ordinal:02d}"
            headline, scene, action = bundles[ordinal]
            assert (card[0], split_scene_lead(card[1])[1], card[2]) == (headline, scene, action)
        assert not _violations(with_bundles, 90) - _violations(b0, 90)
    assert bundle_days > 0


# ------------------------------------------------------------------ real registry


def _bundle_overlaps(registry_bundles: Callable[[str], tuple[Card, ...]]) -> list[str]:
    """Bundle lines that equal an authored line of their situation as served (headline after
    ``served_headline``; scenes get the same arena lead on both paths, so they compare raw). One
    shared line would let a bundle day and an authored day share an axis."""

    found = []
    for issue in DAILY_ISSUES:
        headlines = {*issue.headlines, *map(served_headline, issue.headlines)}
        actions = {*issue.advice, *issue.relationship_advice}
        for number, (headline, scene, action) in enumerate(registry_bundles(issue.key)):
            for part, line, pool in (
                ("headline", headline, headlines),
                ("scene", scene, set(issue.scenes)),
                ("action", action, actions),
            ):
                if line in pool:
                    found.append(f"{issue.key}:{number}:{part}")
    return found


def test_approved_bundles_share_no_line_with_the_authored_rotation() -> None:
    assert _bundle_overlaps(approved_bundles) == []


def _full_bundles(situation: str) -> tuple[Card, ...]:
    """Every bundle of ``situation`` in the checked-in registry with all three parts, whatever
    their status: what approval could later make servable."""

    registry = load_registry()
    prefix = f"daily.bundle.{situation}."
    numbers = sorted(
        {key[len(prefix) :].split(".")[0] for key in registry if key.startswith(prefix)}
    )
    found = []
    for number in numbers:
        parts = [registry.get(f"{prefix}{number}.{part}") for part in BUNDLE_PARTS]
        if all(part is not None for part in parts):
            found.append(tuple(part.text for part in parts if part is not None))
    return tuple(found)  # type: ignore[arg-type]


def test_pending_full_bundles_share_no_line_with_the_authored_rotation() -> None:
    """Root P2 on #1091: approving a pending bundle later must not create a shared line either."""

    assert sum(len(_full_bundles(issue.key)) for issue in DAILY_ISSUES) > len(
        [b for issue in DAILY_ISSUES for b in approved_bundles(issue.key)]
    )
    assert _bundle_overlaps(_full_bundles) == []


def test_bundle_overlap_check_goes_red_on_a_shared_line() -> None:
    issue = ISSUES["comparison-loop"]
    mutant = (issue.headlines[0], "Một cảnh mới chưa ai viết.", issue.advice[0])
    found = _bundle_overlaps(lambda key: (mutant,) if key == issue.key else ())
    assert found == ["comparison-loop:0:headline", "comparison-loop:0:action"]


def test_no_situation_has_more_approved_bundles_than_days_in_a_window() -> None:
    # One ordinal a day, 01..97: more than a window's worth would leave some never served; the
    # registry gate (``bundle_problems``) also refuses numbers past 97.
    for issue in DAILY_ISSUES:
        assert len(approved_bundles(issue.key)) <= BUNDLE_WINDOW_DAYS < LEGACY_BUNDLE_WINDOW_DAYS


# ------------------------------------------------------------------ Relationships lens (B5)


def test_relationships_lens_keeps_the_actions_written_for_the_other_person(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Codex 07.12 on #1078: a reader who chose Relationships, on a situation with actions written
    for the other person, keeps those actions; a bundle is never served there and never has its
    action swapped. Other lenses still get the whole bundle on its days."""

    _bundle_count(4)(monkeypatch)
    snapshot = _date_only_snapshot(GUEST, OWNER_A)
    planner = ReadingPlanner()
    compared = bundle_days = 0
    for offset in range(DAYS):
        day = START + timedelta(days=offset)
        plans = {
            lens: planner.plan(
                snapshot.result,
                purpose=ReadingPurpose.DAILY_NOTE,
                editorial_seed=day.isoformat(),
                daily_variety=_variety(OWNER_A, day),
                background_lens=lens,
            )
            for lens in (None, BackgroundLens.RELATIONSHIPS)
        }
        general, relationship = (_note(plan) for plan in plans.values())
        issue = ISSUES[relationship[0]]
        if issue.relationship_advice:
            assert ":bundle-" not in relationship[1]
            assert relationship[2][2] in issue.relationship_advice
        if general[0] == relationship[0] and ":bundle-" in general[1]:
            bundle_days += 1
            if issue.relationship_advice:
                compared += 1
                # Not the same card with another id: the action now names the other person.
                assert relationship[2][2] != general[2][2]
                assert "người kia" in relationship[2][2] or "nhóm" in relationship[2][2]
    assert bundle_days and compared


# ------------------------------------------------------------------ fingerprint (B0)


def test_schedule_rule_joins_the_fingerprint_only_with_an_approved_bundle(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _use(monkeypatch, [])
    without = daily_content_fingerprint()
    monkeypatch.setattr(daily_psychology, "DAILY_BUNDLE_SCHEDULE_RULE", "another-rule")
    assert daily_content_fingerprint() == without  # no bundle: revision unchanged
    _bundle_count(1)(monkeypatch)
    changed = daily_content_fingerprint()
    monkeypatch.setattr(
        daily_psychology, "DAILY_BUNDLE_SCHEDULE_RULE", "bundle-days-97-legacy-367-v0"
    )
    assert daily_content_fingerprint() != changed
