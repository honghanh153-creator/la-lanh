"""No line of the Daily comes back within 30 days (``app.domains.readings.no_repeat``).

Owner, 25.12.2026: no day may repeat. Every sentence of the card is checked, through the real
caller (``ReadingApplicationService.project``, the path of ``GET /v1/daily-note``), for every
birth-time kind, both voices and every mood. The registry here treats the edition's pending lines
as approved, in memory only: they are what the edition waits for. Synthetic people only.
"""

from __future__ import annotations

import json
import re
from collections import Counter
from collections.abc import Iterator
from dataclasses import replace
from datetime import UTC, date, datetime, time, timedelta
from itertools import pairwise
from pathlib import Path
from typing import Any
from uuid import UUID

import pytest

from app.domains.astro.engine import NatalChartEngine
from app.domains.content import copy_approval
from app.domains.content_rewrite.gates import _companion_failures
from app.domains.readings.application import ReadingApplicationService
from app.domains.readings.daily_psychology import DAILY_ISSUES
from app.domains.readings.models import (
    BackgroundLens,
    DailyVariety,
    ReadingContentProjection,
    ReadingPurpose,
)
from app.domains.readings.no_repeat import (
    NO_REPEAT_TOPICS,
    NO_REPEAT_WINDOW_DAYS,
    WHEEL_SUN_ISSUES,
    WHEEL_VIEWS,
    WheelDay,
)
from app.domains.readings.no_repeat_catalog import (
    COMPANION_PAIRS,
    DAY_ACTION_CATALOG,
    LENS_ISSUES,
    NO_REPEAT_BUNDLES,
    NO_REPEAT_EDITION,
    NO_REPEAT_TAKEAWAYS,
    SLOTS_PER_ISSUE,
)
from app.domains.readings.no_repeat_edition import edition_copy_ids, edition_gaps, edition_ready
from app.domains.readings.planner import ReadingPlanner
from app.domains.readings.voice import ReadingVoice
from tests.readings.test_application import MemoryReadingRepository
from tests.readings.test_daily_card_90_days import _readers
from tests.readings.test_daily_rotation import GUEST, KEY
from tests.readings.test_daily_thesis_roles import _gives_command

FIRST_DAY = date(2026, 12, 25)
# Longer than two windows, so windows that start on any day of the first month are checked too.
DAYS = 62
HELD_COPY = Path(__file__).resolve().parents[4] / "scripts" / "copy-batch-held.json"
READERS = [("exact", 3), ("approximate", 3), ("date-only", 18)]
REMEMBERED = {issue.key: f"la.issue.{issue.key}.02" for issue in DAILY_ISSUES}
MOOD_OFFERS = {"light": "lighter_action", "slow": "slow_action", "clear": "clear_action"}


def _registry(
    *, approve: bool, but: frozenset[str] = frozenset()
) -> dict[str, copy_approval.CopyEntry]:
    registry = copy_approval.load_registry()
    return {
        key: (
            replace(
                entry,
                status="approved",
                approver="codex",
                date="2026-12-25",
                digest=copy_approval.copy_digest(entry.text),
            )
            if approve and entry.status == "pending" and key not in but
            else entry
        )
        for key, entry in registry.items()
    }


@pytest.fixture
def edition_approved(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    registry = _registry(approve=True)
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)
    assert edition_gaps() == ()
    yield


def _service(
    repository: MemoryReadingRepository,
    no_repeat_from: date | None = FIRST_DAY,
    line_memory: bool = False,
) -> ReadingApplicationService:
    return ReadingApplicationService(
        repository,
        NatalChartEngine(),
        daily_variety_key=KEY,
        daily_variety_from=date(2026, 1, 1),
        daily_no_repeat_from=no_repeat_from,
        daily_la_line_memory=line_memory,
        keep_action_all_profiles=True,
    )


async def _project(
    service: ReadingApplicationService,
    owner: UUID,
    snapshot: Any,
    offset: int,
    voice: ReadingVoice = ReadingVoice.DIRECT,
    lens: BackgroundLens | None = None,
) -> ReadingContentProjection:
    projection = await service.project(
        guest_id=GUEST,
        snapshot=replace(snapshot, profile_id=owner),
        purpose=ReadingPurpose.DAILY_NOTE,
        requested_at=datetime.combine(FIRST_DAY + timedelta(days=offset), time(5), UTC),
        voice=voice,
        background_lens=lens,
    )
    return projection.active


def _sentences(text: str | None) -> list[str]:
    return [part for part in re.split(r"(?<=[.!?])\s+", text or "") if part]


def card_of(active: ReadingContentProjection) -> dict[str, list[str]]:
    """Every sentence chosen for the day, by the part of the card it stands in."""

    sections = active.sections
    card = {
        "title": _sentences(sections.hook),
        "scene": _sentences(sections.manifestation),
        "explanation": _sentences(sections.thesis),
        "action": _sentences(sections.micro_action),
        "companion": _sentences(sections.companion),
        "why today": _sentences(sections.transit),
    }
    for mood, field in MOOD_OFFERS.items():
        offer = getattr(active, field)
        card[f"action, {mood} mood"] = _sentences(offer.action if offer is not None else None)
    return card


def repeats(
    days: list[dict[str, list[str]]], window: int = NO_REPEAT_WINDOW_DAYS
) -> list[tuple[int, int, str, str]]:
    """(earlier day, later day, part, sentence) of every sentence back in under ``window`` days,
    even in another part of the card."""

    last: dict[str, int] = {}
    found = []
    for day, card in enumerate(days):
        today = {sentence: part for part, sentences in card.items() for sentence in sentences}
        found += [
            (last[sentence], day, part, sentence)
            for sentence, part in today.items()
            if day - last.get(sentence, -window) < window
        ]
        last.update(dict.fromkeys(today, day))
    return found


def test_the_counter_sees_a_line_that_is_back_one_day_early() -> None:
    def days(gap: int) -> list[dict[str, list[str]]]:
        quiet: list[dict[str, list[str]]] = [{"title": []}] * (gap - 1)
        return [{"title": ["a"]}, *quiet, {"scene": ["b", "a"]}]

    assert repeats(days(29)) == [(0, 29, "scene", "a")]
    assert repeats(days(30)) == []


@pytest.mark.parametrize("voice", [ReadingVoice.DIRECT, ReadingVoice.ROAST])
@pytest.mark.parametrize(("kind", "count"), READERS)
async def test_no_sentence_comes_back_within_30_days(
    kind: str, count: int, voice: ReadingVoice, edition_approved: None
) -> None:
    broken = []
    for owner, snapshot in _readers(kind, count):
        service = _service(MemoryReadingRepository())
        served = [
            card_of(await _project(service, owner, snapshot, day, voice)) for day in range(DAYS)
        ]
        broken += [(str(owner), *hit) for hit in repeats(served)]
        # There is something to compare: these parts are there every single day.
        for part in ("title", "scene", "explanation", "action", "companion"):
            assert all(card[part] for card in served), (kind, part)
    assert broken == []


@pytest.mark.parametrize(("kind", "count"), READERS)
async def test_a_line_known_before_the_switch_waits_for_the_last_visit(
    kind: str, count: int, edition_approved: None
) -> None:
    """A reader who used the ordinary Daily until the switch knows its line of a topic already.
    It takes the topic's fifth visit, so it stays away for 25 days even at the switch.

    The explanation is left out: once these takeaways are approved the ordinary Daily shows them
    too, so what a reader knows by then depends on how long the switch waited."""

    known: list[tuple[str, int, int, str]] = []
    for owner, snapshot in _readers(kind, count):
        service = _service(
            MemoryReadingRepository(),
            no_repeat_from=FIRST_DAY + timedelta(days=NO_REPEAT_WINDOW_DAYS),
        )
        served = [
            card_of(await _project(service, owner, snapshot, day))
            for day in range(2 * NO_REPEAT_WINDOW_DAYS)
        ]
        known += [
            (str(owner), earlier, day, line)
            for earlier, day, part, line in repeats(served)
            if day >= NO_REPEAT_WINDOW_DAYS and part in ("title", "scene", "companion")
        ]
    last_visit = NO_REPEAT_WINDOW_DAYS - NO_REPEAT_TOPICS
    assert [hit for hit in known if hit[2] - hit[1] <= last_visit] == []


async def test_a_no_repeat_card_is_read_in_the_direct_voice(edition_approved: None) -> None:
    """Roast is retired (26.12.2026, #1431) and its copy is no longer approved, so the edition does
    not wait for it: an old request with ``voice=roast`` gets the direct card (AC-CK-05)."""

    owner, snapshot = _readers("exact", 1)[0]
    service = _service(MemoryReadingRepository())
    for day in range(6):
        direct = await _project(service, owner, snapshot, day)
        assert direct.sections.direct_only and direct.sections.companion_roast is None
        assert await _project(service, owner, snapshot, day, ReadingVoice.ROAST) == direct
    ordinary = _service(MemoryReadingRepository(), None)
    card = await _project(ordinary, owner, snapshot, 0)
    assert not card.sections.direct_only
    assert await _project(ordinary, owner, snapshot, 0, ReadingVoice.ROAST) != card
    assert [entry for entry in edition_copy_ids() if "roast" in entry] == []


def test_an_edition_and_its_day_are_set_together() -> None:
    fields = {"key_version": 1, "catalog_version": "c", "seed": "ab" * 16, "day_index": 40}
    with pytest.raises(ValueError, match="set together"):
        DailyVariety(**fields, no_repeat_edition=NO_REPEAT_EDITION)
    with pytest.raises(ValueError, match="set together"):
        DailyVariety(**fields, no_repeat_day=0)
    assert "no_repeat_day" not in DailyVariety(**fields).model_dump()


async def test_days_away_change_nothing(edition_approved: None) -> None:
    """The line of a day follows from the chart and the date: not from what was opened before."""

    owner, snapshot = _readers("exact", 1)[0]
    daily = _service(MemoryReadingRepository())
    every_day = [card_of(await _project(daily, owner, snapshot, day)) for day in range(24)]
    seldom = _service(MemoryReadingRepository())
    for day in (2, 3, 11, 23):
        assert card_of(await _project(seldom, owner, snapshot, day)) == every_day[day]


def _issue_of(repository: MemoryReadingRepository, active: ReadingContentProjection) -> str:
    revision = next(r for key, r in repository.revisions.items() if key[2] == active.revision_id)
    candidate = revision.evaluation.publishable_candidate
    assert candidate is not None and candidate.semantic_blueprint is not None
    return candidate.semantic_blueprint.scene_key.split(":")[1]


@pytest.mark.parametrize(("kind", "count"), READERS)
async def test_six_topics_take_turns(kind: str, count: int, edition_approved: None) -> None:
    for owner, snapshot in _readers(kind, count):
        repository = MemoryReadingRepository()
        service = _service(repository)
        issues = []
        for day in range(2 * NO_REPEAT_TOPICS):
            active = await _project(service, owner, snapshot, day)
            issues.append(_issue_of(repository, active))
        for start in range(NO_REPEAT_TOPICS):
            week = issues[start : start + NO_REPEAT_TOPICS - 1]
            assert all(a != b for a, b in pairwise(week)), (kind, issues)
        assert len(set(issues)) == NO_REPEAT_TOPICS, (kind, issues)


# ---------------------------------------------------------------------- the angles a reader picks


@pytest.mark.parametrize("lens", list(LENS_ISSUES))
@pytest.mark.parametrize(
    ("kind", "reader"), [("exact", 0), ("approximate", 1), ("date-only", 0), ("date-only", 12)]
)
async def test_an_angle_repeats_nothing_within_30_days_and_stays_in_its_topics(
    kind: str, reader: int, lens: BackgroundLens, edition_approved: None
) -> None:
    owner, snapshot = _readers(kind, reader + 1)[reader]
    repository = MemoryReadingRepository()
    service = _service(repository)
    served = []
    issues = set()
    for day in range(DAYS):
        active = await _project(service, owner, snapshot, day, lens=lens)
        served.append(card_of(active))
        issues.add(_issue_of(repository, active))
    assert repeats(served) == []
    assert len(issues) == NO_REPEAT_TOPICS
    assert issues <= set(LENS_ISSUES[lens])


def test_every_angle_has_its_own_topics() -> None:
    arenas = {issue.key: {arena.value for arena in issue.arenas} for issue in DAILY_ISSUES}
    for lens, issues in LENS_ISSUES.items():
        assert len(issues) >= NO_REPEAT_TOPICS, lens
        assert set(issues) == {key for key, found in arenas.items() if lens.value in found}, lens


@pytest.mark.parametrize("kind", ["exact", "approximate"])
def test_an_angle_never_changes_the_facts_of_the_day(kind: str, edition_approved: None) -> None:
    """US-03 AC22: another angle may change the scene, never the facts under it."""

    _, snapshot = _readers(kind, 1)[0]
    planner = ReadingPlanner()
    for day in range(NO_REPEAT_TOPICS):
        plans = [
            planner.plan(
                snapshot.result,
                purpose=ReadingPurpose.DAILY_NOTE,
                editorial_seed=str(day),
                daily_variety=DailyVariety(
                    key_version=1,
                    catalog_version="c",
                    seed="ab" * 16,
                    day_index=day,
                    no_repeat_edition=NO_REPEAT_EDITION,
                    no_repeat_day=0,
                ),
                background_lens=lens,
            )
            for lens in (None, *WHEEL_VIEWS)
        ]
        facts = {tuple(sorted(factor.id for factor in plan.factors)) for plan in plans}
        assert len(facts) == 1, day


def test_every_view_ends_on_the_familiar_line() -> None:
    """Lines 0..4 of a topic, 4 known from the ordinary Daily: each view reads the other four in
    its own turn, and 4 on the fifth visit."""

    turns = set()
    for view in range(len(WHEEL_VIEWS)):
        turn = tuple(
            WheelDay("seed", visit, 0, visit * NO_REPEAT_TOPICS, view).slot("part", late={4: 1})
            for visit in range(SLOTS_PER_ISSUE)
        )
        assert sorted(turn) == list(range(SLOTS_PER_ISSUE))
        assert turn[-1] == 4
        turns.add(turn)
    assert len(turns) == SLOTS_PER_ISSUE - 1


# ------------------------------------------------------------------------------- off by default


def _card_alone(active: ReadingContentProjection) -> dict[str, list[str]]:
    """Without the mood offers, which the ordinary Daily picks by revision id."""

    return {part: text for part, text in card_of(active).items() if "mood" not in part}


@pytest.mark.parametrize(("kind", "count"), [("exact", 1), ("date-only", 1)])
async def test_one_line_not_approved_keeps_the_ordinary_daily(
    kind: str, count: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    """All or nothing: with a line missing the reader gets exactly what they get today."""

    missing = "meaning.daily.quick-reply.03"
    registry = _registry(approve=True, but=frozenset({missing}))
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)
    assert edition_gaps() == (missing,) and not edition_ready()
    owner, snapshot = _readers(kind, count)[0]
    asked, unset = MemoryReadingRepository(), MemoryReadingRepository()
    for day in range(3):
        on = await _project(_service(asked), owner, snapshot, day)
        off = await _project(_service(unset, None), owner, snapshot, day)
        assert _card_alone(on) == _card_alone(off)


async def test_the_switch_is_off_unless_a_date_is_set(edition_approved: None) -> None:
    owner, snapshot = _readers("exact", 1)[0]
    from_tomorrow = _service(MemoryReadingRepository(), FIRST_DAY + timedelta(days=1))
    unset = _service(MemoryReadingRepository(), None)
    same = [
        _card_alone(await _project(from_tomorrow, owner, snapshot, day))
        == _card_alone(await _project(unset, owner, snapshot, day))
        for day in (0, 1)
    ]
    assert same == [True, False]


async def test_the_device_memory_does_not_move_the_line_of_the_day(edition_approved: None) -> None:
    """With both switches on (#626, #1399), what a phone remembers changes the ordinary card only:
    otherwise a remembered pair could pull a line of this month back."""

    owner, snapshot = _readers("exact", 1)[0]

    async def lines(no_repeat_from: date | None, memory: dict[str, str]) -> list[str | None]:
        service = _service(MemoryReadingRepository(), no_repeat_from, line_memory=True)
        assert service._line_memory_on()
        return [
            (
                await service.project(
                    guest_id=GUEST,
                    snapshot=replace(snapshot, profile_id=owner),
                    purpose=ReadingPurpose.DAILY_NOTE,
                    requested_at=datetime.combine(FIRST_DAY + timedelta(days=day), time(5), UTC),
                    voice=ReadingVoice.DIRECT,
                    line_memory=memory,
                )
            ).active.sections.companion
            for day in range(NO_REPEAT_WINDOW_DAYS)
        ]

    assert await lines(FIRST_DAY, REMEMBERED) == await lines(FIRST_DAY, {})
    # The same memory does move the line of the ordinary card.
    assert await lines(None, REMEMBERED) != await lines(None, {})


# --------------------------------------------------------------------------- the edition's stock


def test_every_topic_has_enough_of_every_part() -> None:
    """A topic is back five times in 30 days, so each part needs five lines of its own."""

    needed = NO_REPEAT_WINDOW_DAYS // NO_REPEAT_TOPICS
    assert needed == SLOTS_PER_ISSUE
    topics = {issue.key: issue for issue in DAILY_ISSUES}
    assert set(topics) == set(NO_REPEAT_TAKEAWAYS) == set(NO_REPEAT_BUNDLES) == set(COMPANION_PAIRS)
    for key, issue in topics.items():
        assert len(set(NO_REPEAT_TAKEAWAYS[key])) == needed
        assert len(set(COMPANION_PAIRS[key])) == needed - 1  # and the authored line
        assert len(issue.headlines) + len(set(NO_REPEAT_BUNDLES[key])) >= needed
    # Light has two lines per topic and slow and clear one, the rest are lines of the day.
    assert {kind: len(lines) for kind, lines in DAY_ACTION_CATALOG.items()} == {
        "light": 6,
        "slow": 24,
        "clear": 24,
    }


def test_every_sun_sign_reaches_six_topics() -> None:
    assert len(WHEEL_SUN_ISSUES) == 12
    assert set().union(*map(set, WHEEL_SUN_ISSUES.values())) <= set(NO_REPEAT_TAKEAWAYS)


def test_no_line_of_the_edition_is_written_twice() -> None:
    registry = copy_approval.load_registry()
    ids = [*edition_copy_ids(), *(i for lines in DAY_ACTION_CATALOG.values() for i, _ in lines)]
    assert len(ids) == len(set(ids))
    assert [i for i in ids if i not in registry] == []
    twice = [t for t, n in Counter(registry[i].text for i in ids).items() if n > 1]
    assert twice == []


def test_the_edition_waits_for_no_line_that_cannot_be_approved() -> None:
    """The switch works only when every line is approved, so one held line keeps it off for good.

    The copy batch never approves a held line (``copy-batch-held.json``, #1395), and an approved
    takeaway that tells the reader what to do breaks ``test_daily_thesis_roles``."""

    registry = copy_approval.load_registry()
    held = json.loads(HELD_COPY.read_text(encoding="utf-8"))["held"]
    lines = [*edition_copy_ids(), *(i for day in DAY_ACTION_CATALOG.values() for i, _ in day)]
    assert [i for i in lines if i in held] == []
    ends = [i for i in edition_copy_ids() if i.startswith("takeaway.")]
    assert [i for i in ends if _gives_command(registry[i].text)] == []


def test_the_daily_gate_takes_every_companion_line_of_the_edition() -> None:
    """A refused line would cost the reader the whole reading that day."""

    registry = copy_approval.load_registry()
    refused = {
        entry: failures
        for entry in edition_copy_ids()
        if entry.startswith("la.issue.")
        and (failures := _companion_failures(registry[entry].text, "title", "action"))
    }
    assert refused == {}


def test_five_visits_of_a_topic_use_five_slots() -> None:
    for start in range(7):
        days = [WheelDay("ab" * 32, start + visit, 0, 60) for visit in range(SLOTS_PER_ISSUE)]
        assert len({day.slot("ending:quick-reply") for day in days}) == SLOTS_PER_ISSUE
