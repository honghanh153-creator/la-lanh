"""US-21 AC03 through the real caller: a whole Daily card does not come back within 90 days.

The card is the (headline, scene, action) triple after normalisation. Every reader is a synthetic
person and every day goes through ``ReadingApplicationService.project``, the same path
``GET /v1/daily-note`` uses, in each birth-time kind (exact, approximate, date only) with the
topic-schedule and date-only-sky switches off (release-like) and on. Days served as
``variety_exception`` are excluded, never counted as passing (US-21, definition of "Ngoại lệ").

Synthetic data only; nothing real.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import replace
from datetime import UTC, date, datetime, time, timedelta
from itertools import pairwise
from typing import Any
from uuid import UUID

import pytest

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import TimePrecision
from app.domains.readings.application import ReadingApplicationService
from app.domains.readings.daily_psychology import DAILY_ISSUES
from app.domains.readings.daily_rotation import staircase_slots
from app.domains.readings.models import ReadingPurpose
from tests.readings.test_application import MemoryReadingRepository, _date_only_snapshot
from tests.readings.test_daily_rotation import GUEST, KEY, _snapshots

WINDOW_DAYS = 90
DAYS = 120
FIRST_DAY = date(2026, 11, 14)

Card = tuple[str, str, str]


def _normalise(text: str) -> str:
    text = unicodedata.normalize("NFC", text).lower()
    text = re.sub(r"[^\w\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def repeats_within(cards: list[Card | None], window: int = WINDOW_DAYS) -> list[tuple[int, int]]:
    """Pairs of days (earlier, later) that serve the same card less than ``window`` days apart.

    ``None`` marks an exception day: it is skipped and can never make a pair "pass" or "fail".
    """

    last_seen: dict[Card, int] = {}
    found: list[tuple[int, int]] = []
    for day, card in enumerate(cards):
        if card is None:
            continue
        before = last_seen.get(card)
        if before is not None and day - before < window:
            found.append((before, day))
        last_seen[card] = day
    return found


def _owner(index: int) -> UUID:
    return UUID(f"30000000-0000-4000-8000-{index:012d}")


def _readers(kind: str, count: int) -> list[tuple[UUID, Any]]:
    if kind == "exact":
        return [(_owner(100 + i), snap) for i, snap in enumerate(_snapshots(count))]
    if kind == "approximate":
        return [
            (
                _owner(200 + i),
                replace(
                    snap,
                    result=snap.result.model_copy(
                        update={
                            "time_precision": TimePrecision.APPROXIMATE,
                            "houses": None,
                            "angles": None,
                        }
                    ),
                ),
            )
            for i, snap in enumerate(_snapshots(count))
        ]
    # Synthetic birth dates through the real engine: one ordinary date per sign and the days where
    # the Sun changes sign, whose readers have two candidate signs and a different situation pool.
    dates = [date(2001, month, 10) for month in range(1, 13)] + [
        date(2006, 4, 19),
        date(2004, 10, 22),
        date(2001, 5, 20),
        date(1999, 7, 22),
        date(2003, 1, 19),
        date(2002, 8, 22),
    ]
    engine = NatalChartEngine()
    readers = []
    for i in range(count):
        snap = _date_only_snapshot(GUEST, _owner(300 + i))
        result = engine.calculate_date_only_sun(dates[i % len(dates)])
        readers.append((_owner(300 + i), replace(snap, result=result)))
    return readers


async def _served_cards(
    owner: UUID, snapshot: Any, *, schedule_on: bool, days: int = DAYS
) -> list[Card | None]:
    repository = MemoryReadingRepository()
    service = ReadingApplicationService(
        repository,
        NatalChartEngine(),
        daily_variety_key=KEY,
        daily_variety_from=date(2026, 1, 1),
        daily_topic_schedule_from=date(2026, 10, 1) if schedule_on else None,
        daily_date_only_sky_from=date(2026, 10, 1) if schedule_on else None,
    )
    snapshot = replace(snapshot, profile_id=owner)
    cards: list[Card | None] = []
    for offset in range(days):
        day = FIRST_DAY + timedelta(days=offset)
        projection = await service.project(
            guest_id=GUEST,
            snapshot=snapshot,
            purpose=ReadingPurpose.DAILY_NOTE,
            requested_at=datetime.combine(day, time(2), UTC),
        )
        revision = next(
            r for key, r in repository.revisions.items() if key[2] == projection.active.revision_id
        )
        served = revision.evaluation.publishable_candidate
        if served is None or served.semantic_blueprint is None:
            cards.append(None)  # exception day: reported, not counted
            continue
        cards.append(
            (
                _normalise(served.hook),
                _normalise(served.manifestation),
                _normalise(served.micro_action),
            )
        )
    return cards


# -------------------------------------------------------------------- the counter itself


def test_counter_catches_a_forced_repeat_and_ignores_exception_days() -> None:
    a: Card = ("a", "b", "c")
    others: list[Card | None] = [(str(i), "s", "t") for i in range(100)]
    forced = [a, *others[:39], a, *others[40:]]
    assert repeats_within(forced) == [(0, 40)]
    assert repeats_within([a, *others[:100], a]) == []  # 101 days apart
    # An exception day between two equal cards neither hides nor creates a pair.
    assert repeats_within([a, None, a]) == [(0, 2)]
    assert repeats_within([a, None, None]) == []


# -------------------------------------------------------------------- real caller, per kind


@pytest.mark.parametrize("schedule_on", [False, True], ids=["flags-off", "topic-schedule-on"])
@pytest.mark.parametrize(("kind", "count"), [("exact", 4), ("approximate", 4), ("date-only", 18)])
async def test_whole_card_never_comes_back_within_90_days(
    kind: str, count: int, schedule_on: bool
) -> None:
    broken: list[tuple[str, tuple[int, int]]] = []
    for owner, snapshot in _readers(kind, count):
        cards = await _served_cards(owner, snapshot, schedule_on=schedule_on)
        assert sum(card is None for card in cards) == 0, "an exception day in a synthetic run"
        # AC02 stays true: two calendar-consecutive days never serve the same card parts.
        for before, after in pairwise(cards):
            assert before is not None and after is not None
            assert before[0] != after[0]
        broken.extend((str(owner)[-3:], pair) for pair in repeats_within(cards))
    assert broken == []


# -------------------------------------------------------------------- the rotation itself


def test_a_situation_never_serves_the_same_card_within_its_period() -> None:
    """For every situation and action list, ``staircase_slots`` over consecutive calendar days
    visits every combination of headline, scene and action once before any comes back."""

    seed = "0" * 32
    for issue in DAILY_ISSUES:
        sizes = (len(issue.headlines), len(issue.scenes), len(issue.advice))
        axes = tuple(
            (f"{axis}:{issue.key}", size)
            for axis, size in zip(("headline", "scene", "action"), sizes, strict=True)
        )
        period = sizes[0] * sizes[1] * sizes[2]
        assert period >= WINDOW_DAYS, (issue.key, sizes)
        seen = {staircase_slots(seed, axes, step) for step in range(period)}
        assert len(seen) == period, (issue.key, sizes, len(seen))


# -------------------------------------------------------------------- AC04: replay


async def test_a_note_stored_under_the_old_rotation_rule_replays_unchanged() -> None:
    """The rotation rule is part of the renderer version (``DAILY_ROTATION_RULE`` in the content
    fingerprint), so a note stored before this change keeps its content when it is opened again;
    the new card is only offered as an update and never overwrites what was served."""

    from app.domains.readings.renderers import DeterministicVietnameseRenderer

    class OldRuleRenderer(DeterministicVietnameseRenderer):
        def render(self, plan):  # type: ignore[no-untyped-def]
            candidate = super().render(plan)
            return candidate.model_copy(
                update={
                    "renderer_version": candidate.renderer_version + "+old-rotation-rule",
                    "hook": "Câu đã phục vụ trước khi đổi quy tắc xoay.",
                }
            )

    repository = MemoryReadingRepository()
    snapshot = replace(_snapshots(1)[0], profile_id=_owner(500))
    day = FIRST_DAY
    at = datetime.combine(day, time(2), UTC)

    def service(renderer: DeterministicVietnameseRenderer | None) -> ReadingApplicationService:
        return ReadingApplicationService(
            repository,
            NatalChartEngine(),
            renderer=renderer,
            daily_variety_key=KEY,
            daily_variety_from=date(2026, 1, 1),
        )

    served = await service(OldRuleRenderer()).project(
        guest_id=GUEST, snapshot=snapshot, purpose=ReadingPurpose.DAILY_NOTE, requested_at=at
    )
    reopened = await service(None).project(
        guest_id=GUEST, snapshot=snapshot, purpose=ReadingPurpose.DAILY_NOTE, requested_at=at
    )
    assert reopened.active.revision_id == served.active.revision_id
    assert reopened.active.sections == served.active.sections
    again = await service(None).project(
        guest_id=GUEST, snapshot=snapshot, purpose=ReadingPurpose.DAILY_NOTE, requested_at=at
    )
    assert again.active.sections == served.active.sections
