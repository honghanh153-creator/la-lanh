"""#1394: a Daily headline does not come back inside a week more often than before #1256.

The release gate on 1000 synthetic people counts the days whose headline already showed in the
six days before. #1256 walked a situation that is not counted by appearance (a frozen natal
selection) by the plain calendar day, so its headline came back exactly every 6 days: 6004 such
days against 2726 on the running release (22% of days against 9%). This test goes through the
real caller, ``ReadingApplicationService.project``, like ``test_daily_card_90_days``, and counts
the same thing for exact, approximate and date-only readers, with the topic schedule and the
date-only sky off (release-like) and on.

Synthetic data only; nothing real.
"""

from __future__ import annotations

import pytest

from tests.readings.test_daily_card_90_days import _normalise, _readers, _served_cards

DAYS = 60
WINDOW = 7  # the gate: a day repeats when its headline showed in the 6 days before it

# Share of served days whose headline showed in the 6 days before, per group of readers. Measured
# with these readers: the plain calendar day gave 0.09 to 0.71 for exact and approximate readers;
# the running release (M, independent per-axis cycles) 0.06 to 0.20; the calendar walk 0.11 at most.
MAX_REPEAT_SHARE = 0.12


def headline_repeat_days(heads: list[str | None], window: int = WINDOW) -> int:
    """Days whose headline already showed in the previous ``window - 1`` days (the gate's rule)."""

    return sum(
        1 for i, head in enumerate(heads) if head and head in heads[max(0, i - window + 1) : i]
    )


def test_counter_matches_the_gate_rule() -> None:
    assert headline_repeat_days(["a", "b", "a"]) == 1
    assert headline_repeat_days(["a", "b", "c", "d", "e", "f", "a"]) == 1  # 6 days apart
    assert headline_repeat_days(["a", "b", "c", "d", "e", "f", "g", "a"]) == 0  # 7 days apart
    assert headline_repeat_days([None, "a", None, "a"]) == 1


@pytest.mark.parametrize("schedule_on", [False, True], ids=["flags-off", "topic-schedule-on"])
@pytest.mark.parametrize(("kind", "count"), [("exact", 6), ("approximate", 6), ("date-only", 12)])
async def test_a_headline_rarely_comes_back_within_a_week(
    kind: str, count: int, schedule_on: bool
) -> None:
    repeats = served = 0
    for owner, snapshot in _readers(kind, count):
        cards = await _served_cards(owner, snapshot, schedule_on=schedule_on, days=DAYS)
        heads = [_normalise(card[0]) if card is not None else None for card in cards]
        repeats += headline_repeat_days(heads)
        served += sum(head is not None for head in heads)
    assert served > 0
    assert repeats / served <= MAX_REPEAT_SHARE, (kind, schedule_on, repeats, served)


@pytest.mark.parametrize("schedule_on", [False, True], ids=["flags-off", "topic-schedule-on"])
@pytest.mark.parametrize(("kind", "count"), [("exact", 6), ("approximate", 6), ("date-only", 12)])
async def test_the_main_text_never_comes_back_within_a_week(
    kind: str, count: int, schedule_on: bool
) -> None:
    """The gate's "main content" repeat (the scene) stays 0 while the headline walk changes."""

    for owner, snapshot in _readers(kind, count):
        cards = await _served_cards(owner, snapshot, schedule_on=schedule_on, days=DAYS)
        scenes = [card[1] if card is not None else None for card in cards]
        assert headline_repeat_days(scenes) == 0, (kind, schedule_on, str(owner)[-3:])
