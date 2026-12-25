"""A reader of the Daily and of one angle meets no line twice (``no_repeat_second``).

Owner, 25.12.2026: no day may repeat. The Daily and an angle may share a topic; the angle then
reads that topic from the second shelf. Same harness as ``test_no_repeat_daily``: real caller, the
pending lines approved in memory only, synthetic people only.
"""

from __future__ import annotations

import json
from collections import Counter
from collections.abc import Iterator

import pytest

from app.domains.content import copy_approval
from app.domains.content_rewrite.gates import _companion_failures
from app.domains.readings.companion import companion_issue_entry, nudge_failures
from app.domains.readings.daily_psychology import (
    DAILY_ISSUES,
    NO_PERSONAL_MEANING,
    daily_content_fingerprint,
)
from app.domains.readings.lighter_action import within_five_minutes, within_ten_minutes
from app.domains.readings.models import BackgroundLens, DailyVariety
from app.domains.readings.no_repeat import NO_REPEAT_TOPICS, NO_REPEAT_WINDOW_DAYS
from app.domains.readings.no_repeat_catalog import (
    DAY_ACTION_CATALOG,
    LENS_ISSUES,
    NO_REPEAT_BUNDLES,
    NO_REPEAT_EDITION,
    NO_REPEAT_TAKEAWAYS,
    SLOTS_PER_ISSUE,
)
from app.domains.readings.no_repeat_edition import edition_copy_ids, edition_ready
from app.domains.readings.no_repeat_second import (
    second_shelf_copy_ids,
    second_shelf_gaps,
    second_shelf_ready,
)
from app.domains.readings.no_repeat_second_catalog import (
    SECOND_BUNDLES,
    SECOND_COMPANION_PAIRS,
    SECOND_DAY_ACTIONS,
    SECOND_MEANINGS,
    SECOND_TAKEAWAYS,
)
from app.domains.readings.student_support import needs_contact
from app.domains.readings.takeaway_variants import approved_takeaways
from app.domains.readings.voice import ReadingVoice
from tests.readings.test_application import MemoryReadingRepository
from tests.readings.test_daily_card_90_days import _readers
from tests.readings.test_daily_thesis_roles import _gives_command
from tests.readings.test_no_repeat_daily import (
    HELD_COPY,
    _project,
    _registry,
    _service,
    card_of,
    repeats,
)

READERS = [("exact", 0), ("approximate", 1), ("date-only", 0), ("date-only", 12)]


@pytest.fixture
def all_approved(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    registry = _registry(approve=True)
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)
    assert edition_ready() and second_shelf_gaps() == ()
    yield


def _without(monkeypatch: pytest.MonkeyPatch, *missing: str) -> None:
    registry = _registry(approve=True, but=frozenset(missing))
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)


def _shelves(repository: MemoryReadingRepository) -> set[int | None]:
    return {
        record.plan.daily_variety.no_repeat_shelf
        for record in repository.plans.values()
        if record.plan.daily_variety is not None
    }


@pytest.mark.parametrize("voice", [ReadingVoice.DIRECT, ReadingVoice.ROAST])
@pytest.mark.parametrize("lens", list(LENS_ISSUES))
@pytest.mark.parametrize(("kind", "reader"), READERS)
async def test_the_daily_and_an_angle_together_repeat_nothing_within_30_days(
    kind: str, reader: int, lens: BackgroundLens, voice: ReadingVoice, all_approved: None
) -> None:
    owner, snapshot = _readers(kind, reader + 1)[reader]
    daily, angle = (_service(MemoryReadingRepository()) for _ in range(2))
    both = []
    for day in range(NO_REPEAT_WINDOW_DAYS):
        main = card_of(await _project(daily, owner, snapshot, day, voice))
        other = card_of(await _project(angle, owner, snapshot, day, voice, lens))
        for part in ("title", "scene", "explanation", "action", "companion"):
            assert not set(main[part]) & set(other[part]) - {NO_PERSONAL_MEANING}, (day, part)
        both.append(
            {
                f"{view} {part}": text
                for view, c in (("a", main), ("b", other))
                for part, text in c.items()
            }
        )
    assert repeats(both) == []


@pytest.mark.parametrize(
    "missing",
    ["meaning.daily.quick-reply.13", "daily.bundle.repair-reply.04.action", "lighter.day.slow.27"],
)
async def test_one_line_not_approved_keeps_the_first_shelf(
    missing: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    """All or nothing, and the Daily itself never waits for this shelf."""

    _without(monkeypatch, missing)
    assert edition_ready() and not second_shelf_ready() and len(second_shelf_gaps()) == 1
    owner, snapshot = _readers("exact", 1)[0]
    repository = MemoryReadingRepository()
    service = _service(repository)
    for day in range(NO_REPEAT_TOPICS):
        await _project(service, owner, snapshot, day, lens=BackgroundLens.WORK)
    assert _shelves(repository) == {None}


async def test_only_an_angle_reads_the_second_shelf(all_approved: None) -> None:
    owner, snapshot = _readers("exact", 1)[0]
    found = {}
    for lens in (None, BackgroundLens.WORK):
        repository = MemoryReadingRepository()
        service = _service(repository)
        for day in range(NO_REPEAT_TOPICS):
            await _project(service, owner, snapshot, day, lens=lens)
        found[lens] = _shelves(repository)
    assert found[None] == {None}
    assert 2 in found[BackgroundLens.WORK]


async def test_the_daily_is_the_same_with_and_without_the_second_shelf(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    owner, snapshot = _readers("exact", 1)[0]
    served = []
    for missing in ((), ("meaning.daily.quick-reply.13",)):
        _without(monkeypatch, *missing)
        service = _service(MemoryReadingRepository())
        served.append(
            [
                card_of(await _project(service, owner, snapshot, day))
                for day in range(NO_REPEAT_TOPICS)
            ]
        )
    assert served[0] == served[1]


def test_a_shelf_needs_its_edition_and_is_left_out_of_other_plans() -> None:
    fields = {"key_version": 1, "catalog_version": "c", "seed": "ab" * 16, "day_index": 40}
    with pytest.raises(ValueError, match="needs its edition"):
        DailyVariety(**fields, no_repeat_shelf=2)
    first = DailyVariety(**fields, no_repeat_edition=NO_REPEAT_EDITION, no_repeat_day=0)
    assert "no_repeat_shelf" not in first.model_dump()


def test_the_shelf_is_part_of_the_fingerprint_only_once_ready(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen = []
    for missing in (
        ("meaning.daily.quick-reply.13", "takeaway.daily.quick-reply.09"),
        ("meaning.daily.quick-reply.13",),
        (),
    ):
        _without(monkeypatch, *missing)
        seen.append(daily_content_fingerprint())
    assert seen[0] == seen[1] != seen[2]
    assert not [i for i in approved_takeaways() if i.endswith((".08", ".09", ".10", ".11", ".12"))]


def test_every_topic_has_five_of_every_part() -> None:
    topics = {issue.key for issue in DAILY_ISSUES}
    assert topics == set(SECOND_TAKEAWAYS) == set(SECOND_COMPANION_PAIRS)
    assert len(set(SECOND_MEANINGS)) == SLOTS_PER_ISSUE
    for key in topics:
        assert len(set(SECOND_TAKEAWAYS[key])) == SLOTS_PER_ISSUE
        assert len(set(SECOND_COMPANION_PAIRS[key])) == SLOTS_PER_ISSUE
        assert not set(SECOND_TAKEAWAYS[key]) & set(NO_REPEAT_TAKEAWAYS[key])
    # Only a topic with no bundles in the Daily can bring a title back, so only it needs its own.
    bare = {key for key, numbers in NO_REPEAT_BUNDLES.items() if not numbers}
    for lens, issues in LENS_ISSUES.items():
        cards = SECOND_BUNDLES.get(lens, {})
        assert set(cards) == bare & set(issues), lens
        assert all(len(set(numbers)) == SLOTS_PER_ISSUE for numbers in cards.values()), lens
    # The topic's own lines (two light, one slow, one clear) for each of six topics.
    assert {kind: len(lines) for kind, lines in SECOND_DAY_ACTIONS.items()} == {
        "light": 12,
        "slow": 6,
        "clear": 6,
    }


def test_no_line_is_on_both_shelves_or_written_twice() -> None:
    registry = copy_approval.load_registry()
    actions = [
        entry
        for catalog in (DAY_ACTION_CATALOG, SECOND_DAY_ACTIONS)
        for lines in catalog.values()
        for entry, _ in lines
    ]
    ids = [*edition_copy_ids(), *second_shelf_copy_ids(), *actions]
    assert len(ids) == len(set(ids))
    assert [i for i in ids if i not in registry] == []
    assert [t for t, n in Counter(registry[i].text for i in ids).items() if n > 1] == []


def test_the_shelf_waits_for_no_line_that_cannot_be_approved() -> None:
    """Same rule as edition 1: one held line would keep the shelf off for good."""

    registry = copy_approval.load_registry()
    held = json.loads(HELD_COPY.read_text(encoding="utf-8"))["held"]
    lines = [*second_shelf_copy_ids(), *(i for day in SECOND_DAY_ACTIONS.values() for i, _ in day)]
    assert [i for i in lines if i in held] == []
    ends = [i for i in second_shelf_copy_ids() if i.startswith("takeaway.")]
    assert [i for i in ends if _gives_command(registry[i].text)] == []


def test_the_small_actions_are_short_and_reach_nobody() -> None:
    registry = copy_approval.load_registry()
    for kind, lines in SECOND_DAY_ACTIONS.items():
        within = within_five_minutes if kind == "light" else within_ten_minutes
        for entry, digest in lines:
            text = registry[entry].text
            assert copy_approval.copy_digest(text) == digest, entry
            assert within(text) and not needs_contact(text), entry


def test_the_daily_gate_takes_every_companion_line_of_the_shelf() -> None:
    """A refused line would cost the reader the whole reading that day."""

    registry = copy_approval.load_registry()
    refused = {}
    for entry in second_shelf_copy_ids():
        if not (entry.startswith("la.issue.") and entry.endswith(".direct")):
            continue
        text = registry[entry].text
        nudge = companion_issue_entry(f"psychology:{entry.split('.')[2]}")
        if failures := [
            *_companion_failures(text, "title", "action"),
            *nudge_failures(text, nudge),
        ]:
            refused[entry] = failures
    assert refused == {}
