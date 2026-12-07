"""#1078: approved Daily bundles share the calendar with the authored rotation.

Serving only bundles brought a whole card back after (bundles x days between appearances), 18 days
for 9 bundles of a situation served every second day, against US-21 AC03 (90 days) and the 365-day
promise of plans without rotation. A bundle now takes one calendar day of every window
(``bundle_on_day``); every other day is the authored rotation, unchanged.

Synthetic sentences only; no personal data.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import date, timedelta
from itertools import pairwise

import pytest

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import DateOnlySunResult, NatalChart, ZodiacSign
from app.domains.readings import daily_psychology
from app.domains.readings.daily_psychology import (
    DAILY_ISSUES,
    apply_daily_psychology,
    daily_content_fingerprint,
)
from app.domains.readings.daily_rotation import (
    BUNDLE_WINDOW_DAYS,
    LEGACY_BUNDLE_WINDOW_DAYS,
    bundle_on_day,
    daily_variety_seed,
)
from app.domains.readings.knowledge import full_frame
from app.domains.readings.models import BackgroundLens, DailyVariety, ReadingPlan, ReadingPurpose
from app.domains.readings.planner import ReadingPlanner
from tests.readings.test_application import _date_only_snapshot, _exact_snapshot
from tests.readings.test_daily_bundles import _all_bundles, _use
from tests.readings.test_daily_rotation import GUEST, KEY, OWNER_A, OWNER_B, START, _variety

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


def _assert_schedule(
    with_bundles: list[Note],
    rotation: list[Note],
    count: int,
    *,
    window: int = 90,
    whole_cards_unique: bool = True,
    axes_change: bool = True,
) -> None:
    """The contract, checked on the rendered text (not on counts)."""

    assert len(with_bundles) == len(rotation)
    served = 0
    for (situation, key, card), authored in zip(with_bundles, rotation, strict=True):
        if ":bundle-" not in key:
            # Every other day is the authored rotation, byte for byte.
            assert (situation, key, card) == authored
            continue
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
    if whole_cards_unique:
        # No whole card (bundle or not) twice within the window (US-21 AC03).
        for start in range(len(with_bundles) - window + 1):
            cards = [card for _, _, card in with_bundles[start : start + window]]
            assert len(set(cards)) == window, start

    # Consecutive appearances of a situation differ on every axis (AC02), and two consecutive
    # days share at most 60% of situation, title, scene and action (owner rule 21.10). Where the
    # authored rotation alone already breaks either (``axes_change=False``: a switch, the natal
    # axis cycles, plans without rotation), only two authored cards may break it, never a bundle.
    def is_bundle(card: Card) -> bool:
        return card in bundle_cards

    bundle_cards = {card for _, key, card in with_bundles if ":bundle-" in key}
    by_situation: dict[str, list[Card]] = {}
    for situation, _, card in with_bundles:
        by_situation.setdefault(situation, []).append(card)
    for cards in by_situation.values():
        for earlier, later in pairwise(cards):
            if all(a != b for a, b in zip(earlier, later, strict=True)):
                continue
            assert not axes_change, (earlier, later)
            assert not is_bundle(earlier) and not is_bundle(later), (earlier, later)
    for (s1, _, c1), (s2, _, c2) in pairwise(with_bundles):
        same = (s1 == s2) + sum(a == b for a, b in zip(c1, c2, strict=True))
        if same / 4 <= 0.6:
            continue
        assert not axes_change, (c1, c2)
        assert not is_bundle(c1) and not is_bundle(c2), (c1, c2)


def _compare(
    monkeypatch: pytest.MonkeyPatch, plans: list[ReadingPlan], count: int
) -> tuple[list[Note], list[Note]]:
    _use(monkeypatch, [])
    rotation = _run(plans)
    _bundle_count(count)(monkeypatch)
    return _run(plans), rotation


# ------------------------------------------------------------------ pure schedule


@pytest.mark.parametrize("count", [1, 4, 9, 13])
@pytest.mark.parametrize("window", [BUNDLE_WINDOW_DAYS, LEGACY_BUNDLE_WINDOW_DAYS])
def test_every_bundle_takes_one_day_of_every_window(count: int, window: int) -> None:
    seed = daily_variety_seed(KEY, OWNER_A, "catalog-x")
    days = [bundle_on_day(seed, "quick-reply", count, day, window) for day in range(window * 4)]
    for start in range(0, len(days), window):
        served = [slot for slot in days[start : start + window] if slot is not None]
        assert sorted(served) == list(range(count))  # each bundle exactly once per window
    for slot in range(count):
        seen = [day for day, value in enumerate(days) if value == slot]
        assert all(b - a == window for a, b in pairwise(seen))  # back exactly every window
    seen = [day for day, value in enumerate(days) if value is not None]
    assert all(b - a >= window // count for a, b in pairwise(seen))  # spread evenly
    # Per person and per situation: other readers get other days and another order.
    other = daily_variety_seed(KEY, OWNER_B, "catalog-x")
    assert days != [bundle_on_day(other, "quick-reply", count, day, window) for day in range(400)]
    assert bundle_on_day(seed, "quick-reply", 0, 5, window) is None


def test_more_bundles_than_days_in_a_window_serves_each_day_and_never_sooner() -> None:
    days = [bundle_on_day("ab" * 16, "quick-reply", 5, day, 3) for day in range(30)]
    assert all(value is not None for value in days)
    assert len(set(days[:3])) == 3 and len(set(days)) == 3  # the extra bundles are never served
    assert days == days[:3] * 10
    with pytest.raises(ValueError):
        bundle_on_day("ab" * 16, "quick-reply", 2, -1, 97)
    with pytest.raises(ValueError):
        bundle_on_day("ab" * 16, "quick-reply", 2, 1, 0)


# ------------------------------------------------------------------ real caller


def _date_only(variety: Callable[[date], DailyVariety | None], start: date) -> list[ReadingPlan]:
    snapshot = _date_only_snapshot(GUEST, OWNER_A)
    planner = ReadingPlanner()
    return [
        planner.plan(
            snapshot.result,
            purpose=ReadingPurpose.DAILY_NOTE,
            editorial_seed=(start + timedelta(days=offset)).isoformat(),
            daily_variety=variety(start + timedelta(days=offset)),
        )
        for offset in range(DAYS)
    ]


@pytest.mark.parametrize("count", [1, 4, 9, 13])
@pytest.mark.parametrize("start", STARTS, ids=lambda day: day.isoformat())
def test_date_only_reader_meets_every_bundle_and_no_card_twice_in_90_days(
    count: int, start: date, monkeypatch: pytest.MonkeyPatch
) -> None:
    plans = _date_only(lambda day: _variety(OWNER_A, day), start)
    with_bundles, rotation = _compare(monkeypatch, plans, count)
    _assert_schedule(with_bundles, rotation, count)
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
    # Whole-card repeats of the authored rotation at a switch are measured on the rotation alone
    # (they exist without bundles); bundles add none and keep their own 90 days.
    _assert_schedule(with_bundles, rotation, count, whole_cards_unique=False, axes_change=False)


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
    # cards may already come back within 90 days without bundles (measured on the rotation
    # alone); bundles keep their own 90 days and leave every other day unchanged.
    _assert_schedule(with_bundles, rotation, count, whole_cards_unique=False, axes_change=False)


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
    # Plans without rotation promise 365 distinct cards, not the per-axis change of AC02.
    _assert_schedule(with_bundles, rotation, count, window=365, axes_change=False)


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
