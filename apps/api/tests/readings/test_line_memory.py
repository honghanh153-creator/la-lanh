"""Lá's next line follows the one the reader's device remembers (W1, #626; plan of 17.11.2026).

Synthetic people and made-up lines only. ``Device`` plays the reader's phone: it sends what it
remembers and stores the pair id of the card it was shown.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, date, datetime, time, timedelta
from itertools import pairwise

import pytest
from pydantic import ValidationError

from app.config import Settings
from app.domains.astro.engine import NatalChartEngine
from app.domains.content import copy_approval
from app.domains.readings import application, companion_pool
from app.domains.readings.application import ReadingApplicationService
from app.domains.readings.companion import COMPANION_ISSUE_LINES, CompanionLine
from app.domains.readings.companion_pool import (
    AUTHORED_PAIR,
    LINE_MEMORY_PRIVACY_COPY_ID,
    CompanionPair,
)
from app.domains.readings.line_memory import MAX_LINE_MEMORY_BYTES, parse_line_memory
from app.domains.readings.models import (
    LINE_PAIR_CANDIDATE_SCHEMA_VERSION,
    BackgroundLens,
    CandidateEvaluation,
    LaLineProjection,
    ReadingCandidate,
    ReadingProjection,
    ReadingPurpose,
    ReadingRevisionRecord,
)
from app.domains.readings.voice import ReadingVoice
from scripts.persona_metrics import repeats_ever
from tests.readings.test_application import MemoryReadingRepository
from tests.readings.test_candidate_compat import LegacyCandidateEvaluation
from tests.readings.test_companion_pool import GUEST, KEY, OWNER, START, _date_only_snapshot

DAYS = 29  # the persona run's window
MAX_REPEAT_SHARE = 0.20  # "Lời của Lá lặp <= 20% số ngày" (#626)
_ENDINGS = tuple(
    f"{tail}{mark}"
    for tail in (", nhé", ", nha", ", bạn nhé", ", bạn nha", ", bạn à", ", nghe")
    for mark in (".", "!", "…", "?")
)
Pool = dict[str, tuple[CompanionPair, ...]]


def _pool(size: int) -> Pool:
    """``size`` made-up extra pairs per issue that pass the card's gates: the authored line with
    another ending."""

    def reworded(text: str, n: int) -> str:
        return f"{text.rstrip('.!?…')}{_ENDINGS[n]}"

    return {
        issue: tuple(
            CompanionPair(
                f"la.issue.{issue}.{n + 1:02d}",
                CompanionLine(reworded(entry.line.direct, n), reworded(entry.line.roast, n)),
            )
            for n in range(size)
        )
        for issue, entry in COMPANION_ISSUE_LINES.items()
    }


@pytest.fixture
def use_pool(monkeypatch: pytest.MonkeyPatch) -> Callable[[Pool], None]:
    def use(pool: Pool) -> None:
        monkeypatch.setattr(companion_pool, "extra_pairs_by_issue", lambda: pool)

    return use


class Device:
    """One reader on one phone."""

    def __init__(self, *, on: bool = True) -> None:
        self.repository = MemoryReadingRepository()
        self.memory: dict[str, str] = {}
        self.switch(on)

    def switch(self, on: bool) -> None:
        self.service = ReadingApplicationService(
            self.repository,
            NatalChartEngine(),
            daily_variety_key=KEY,
            daily_variety_from=START,
            daily_la_line_memory=on,
        )

    async def ask(
        self,
        day: date,
        *,
        memory: dict[str, str] | None = None,
        at: time = time(2),
        voice: ReadingVoice = ReadingVoice.DIRECT,
        lens: BackgroundLens | None = None,
    ) -> ReadingProjection:
        """One request, without the phone storing anything."""

        return await self.service.project(
            guest_id=GUEST,
            snapshot=_date_only_snapshot(GUEST, OWNER),
            purpose=ReadingPurpose.DAILY_NOTE,
            requested_at=datetime.combine(day, at, UTC),
            voice=voice,
            background_lens=lens,
            line_memory=self.memory if memory is None else memory,
        )

    async def open(self, day: date) -> ReadingProjection:
        """The reader sees the card, so the phone remembers its line."""

        projection = await self.ask(day)
        line = projection.active.la_line
        assert line is not None
        self.memory[line.issue] = line.pair
        return projection

    def evaluation(self, projection: ReadingProjection) -> CandidateEvaluation:
        key = (GUEST, OWNER, projection.active.revision_id)
        return self.repository.revisions[key].evaluation

    def stored(self, projection: ReadingProjection) -> ReadingCandidate:
        candidate = self.evaluation(projection).publishable_candidate
        assert candidate is not None
        return candidate


def _pair(projection: ReadingProjection) -> str:
    assert projection.active.la_line is not None
    return projection.active.la_line.pair


def _line(projection: ReadingProjection) -> str:
    assert projection.active.sections.companion
    return projection.active.sections.companion


# ------------------------------------------------------------------ the switch


def test_the_switch_is_off_by_default() -> None:
    assert Settings.model_fields["daily_la_line_memory"].default is False


@pytest.mark.asyncio
async def test_while_off_nothing_is_picked_stored_or_sent(use_pool: Callable[[Pool], None]) -> None:
    use_pool(_pool(3))
    device = Device(on=False)
    for offset in range(4):
        card = await device.ask(
            START + timedelta(days=offset), memory={"missing-context": AUTHORED_PAIR}
        )
        assert card.active.la_line is None
        assert "la_line" not in card.active.model_dump()
        assert _line(card) in {entry.line.direct for entry in COMPANION_ISSUE_LINES.values()}
        stored = device.stored(card)
        assert stored.companion is None and stored.companion_pair is None
        # Nothing new is written while the switch is off, so the reader before this change opens it.
        dumped = device.evaluation(card).model_dump_json(exclude_none=False)
        assert "companion_pair" not in dumped
        assert stored.schema_version != LINE_PAIR_CANDIDATE_SCHEMA_VERSION


@pytest.mark.asyncio
async def test_without_the_approved_privacy_sentence_the_switch_does_nothing(
    monkeypatch: pytest.MonkeyPatch, use_pool: Callable[[Pool], None]
) -> None:
    use_pool(_pool(3))
    registry = {
        key: entry
        for key, entry in copy_approval.load_registry().items()
        if key != LINE_MEMORY_PRIVACY_COPY_ID
    }
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)
    device = Device()
    card = await device.ask(START)
    assert card.active.la_line is None
    assert device.stored(card).companion_pair is None


# ------------------------------------------------------------------ the next line


@pytest.mark.asyncio
async def test_a_month_repeats_at_most_a_fifth_of_the_days(
    use_pool: Callable[[Pool], None],
) -> None:
    # #626 AC2 through the real service, with nine made-up lines per issue. The checked-in
    # approved pairs are fewer: the measure for them is the persona run, not this test.
    use_pool(_pool(8))
    device = Device()
    lines = [_line(await device.open(START + timedelta(days=n))) for n in range(DAYS)]
    assert repeats_ever(lines) / DAYS <= MAX_REPEAT_SHARE


@pytest.mark.asyncio
@pytest.mark.parametrize("size", [1, 2])
async def test_an_issue_that_comes_back_rarely_never_shows_its_last_line(
    use_pool: Callable[[Pool], None], size: int
) -> None:
    # Codex r2 on #657: with 2 lines, a pick by day said the same line every second day.
    use_pool(_pool(size))
    for gap in (1, 2, 3, 7):
        device = Device()
        lines = [_line(await device.open(START + timedelta(days=n * gap))) for n in range(6)]
        assert all(a != b for a, b in pairwise(lines)), gap


@pytest.mark.asyncio
async def test_a_withdrawn_or_new_pair_between_two_cards_never_repeats_the_line(
    use_pool: Callable[[Pool], None],
) -> None:
    full = _pool(4)
    for keep in range(4):
        use_pool(full)
        device = Device()
        await device.open(START)
        before = _line(await device.open(START + timedelta(days=1)))
        use_pool({issue: (pairs[keep],) for issue, pairs in full.items()})
        assert _line(await device.open(START + timedelta(days=2))) != before


@pytest.mark.asyncio
async def test_a_phone_that_remembers_nothing_gets_a_card_too(
    use_pool: Callable[[Pool], None],
) -> None:
    use_pool(_pool(2))
    device = Device()
    shown = {
        _pair(await device.ask(START + timedelta(days=n), memory={})).rsplit(".", 1)[-1]
        for n in range(12)
    }
    assert shown == {AUTHORED_PAIR, "01", "02"}


# ------------------------------------------------------------------ a card keeps its line


@pytest.mark.asyncio
async def test_an_opened_card_keeps_its_line_whatever_the_phone_says_next(
    use_pool: Callable[[Pool], None],
) -> None:
    pool = _pool(3)
    use_pool(pool)
    device = Device()
    first = await device.open(START)
    issue = next(iter(device.memory))
    for pair in (AUTHORED_PAIR, *(item.pair for item in pool[issue])):
        again = await device.ask(START, memory={issue: pair})
        assert again.active.revision_id == first.active.revision_id
        assert _pair(again) == _pair(first) and _line(again) == _line(first)
        assert again.available_update is None


@pytest.mark.asyncio
async def test_a_late_request_for_yesterday_keeps_yesterdays_line(
    use_pool: Callable[[Pool], None],
) -> None:
    # Midnight in Viet Nam is 17:00 UTC: the two requests are two minutes apart.
    use_pool(_pool(3))
    device = Device()
    before = await device.ask(START, at=time(16, 59))
    after = await device.ask(START, at=time(17, 1), memory={"missing-context": _pair(before)})
    assert after.scope_key != before.scope_key
    late = await device.ask(START, at=time(16, 59), memory={"missing-context": _pair(after)})
    assert _pair(late) == _pair(before)


@pytest.mark.asyncio
async def test_two_first_requests_at_once_settle_on_one_card(
    monkeypatch: pytest.MonkeyPatch, use_pool: Callable[[Pool], None]
) -> None:
    # Two tabs with different memories: neither sees the other's card before it stores its own.
    use_pool(_pool(3))
    device = Device()

    async def nothing_yet(*_: object) -> ReadingRevisionRecord | None:
        return None

    monkeypatch.setattr(device.repository, "first_deterministic_revision", nothing_yet)
    monkeypatch.setattr(device.service, "_frozen_daily_plan", nothing_yet)
    one = await device.ask(START, memory={})
    assert one.active.la_line is not None
    other = await device.ask(START, memory={one.active.la_line.issue: _pair(one)})
    assert other.active.revision_id == one.active.revision_id
    assert _pair(other) == _pair(one) and _line(other) == _line(one)

    monkeypatch.undo()
    use_pool(_pool(3))
    settled = await device.ask(START)
    assert _pair(settled) == _pair(one)


@pytest.mark.asyncio
async def test_both_voices_say_the_same_pair(use_pool: Callable[[Pool], None]) -> None:
    pool = _pool(3)
    use_pool(pool)
    device = Device()
    for offset in range(4):
        day = START + timedelta(days=offset)
        direct = await device.open(day)
        roast = await device.ask(day, voice=ReadingVoice.ROAST)
        assert roast.active.la_line == direct.active.la_line
        assert direct.active.la_line is not None
        issue, pair = direct.active.la_line.issue, _pair(direct)
        lines = {item.pair: item.line for item in pool[issue]}
        lines[AUTHORED_PAIR] = COMPANION_ISSUE_LINES[issue].line
        assert (_line(direct), _line(roast)) == (lines[pair].direct, lines[pair].roast)


@pytest.mark.asyncio
async def test_another_context_of_the_day_follows_the_same_rule(
    use_pool: Callable[[Pool], None],
) -> None:
    use_pool(_pool(3))
    device = Device()
    home = await device.open(START)
    context = await device.ask(START, lens=BackgroundLens.WORK)
    assert context.active.la_line is not None and home.active.la_line is not None
    if context.active.la_line.issue == home.active.la_line.issue:
        assert _pair(context) != _pair(home)
    # Going back and forth moves neither card.
    assert _pair(await device.ask(START)) == _pair(home)
    again = await device.ask(START, lens=BackgroundLens.WORK)
    assert _pair(again) == _pair(context)


@pytest.mark.asyncio
async def test_the_stored_card_keeps_both_wordings_when_the_catalog_changes(
    monkeypatch: pytest.MonkeyPatch, use_pool: Callable[[Pool], None]
) -> None:
    use_pool(_pool(1))
    device = Device()
    cards = [await device.open(START + timedelta(days=n)) for n in range(6)]
    pairs = {_pair(card) for card in cards}
    assert AUTHORED_PAIR in pairs and len(pairs) > 1  # the authored line is pinned too
    for card in cards:
        stored = device.stored(card)
        assert stored.schema_version == LINE_PAIR_CANDIDATE_SCHEMA_VERSION
        assert stored.companion == _line(card) and stored.companion_roast
        assert "companion_pair" not in card.active.sections.model_dump()

    roasts = [device.stored(card).companion_roast for card in cards]
    use_pool({})  # every extra pair withdrawn
    edited = {
        issue: entry.__class__(
            **{
                **{name: getattr(entry, name) for name in entry.__dataclass_fields__},
                "line": CompanionLine("Câu gốc đã sửa sau đó.", "Câu khịa đã sửa sau đó."),
            }
        )
        for issue, entry in COMPANION_ISSUE_LINES.items()
    }
    monkeypatch.setattr(companion_pool, "COMPANION_ISSUE_LINES", edited)
    for offset, card in enumerate(cards):
        day = START + timedelta(days=offset)
        assert _line(await device.ask(day)) == _line(card)
        assert _line(await device.ask(day, voice=ReadingVoice.ROAST)) == roasts[offset]


@pytest.mark.asyncio
async def test_turning_the_switch_off_keeps_opened_cards_and_stops_the_rest(
    use_pool: Callable[[Pool], None],
) -> None:
    use_pool(_pool(3))
    device = Device()
    opened = await device.open(START)
    device.switch(False)
    again = await device.ask(START)
    assert again.active.revision_id == opened.active.revision_id
    assert _line(again) == _line(opened)
    assert again.active.la_line is None
    assert device.stored(await device.ask(START + timedelta(days=1))).companion_pair is None


@pytest.mark.asyncio
async def test_a_card_with_a_pair_id_is_the_rollback_floor(
    use_pool: Callable[[Pool], None],
) -> None:
    # Documented in the release runbook: once the switch was on, a reader from before this change
    # cannot open those cards. This reader opens the cards of both.
    use_pool(_pool(3))
    device = Device()
    card = await device.open(START)
    stored = device.evaluation(card).model_dump_json(exclude_none=False)
    assert CandidateEvaluation.model_validate_json(stored) == device.evaluation(card)
    with pytest.raises(ValidationError):
        LegacyCandidateEvaluation.model_validate_json(stored)


@pytest.mark.asyncio
async def test_the_phones_memory_is_not_stored_with_the_card(
    use_pool: Callable[[Pool], None],
) -> None:
    pool = _pool(3)
    use_pool(pool)
    device = Device()
    # An id of another issue: nothing the card itself would carry.
    memory = {"quick-reply": pool["quick-reply"][2].pair, "missing-context": AUTHORED_PAIR}
    card = await device.ask(START, memory=memory)
    assert card.active.la_line is not None and card.active.la_line.issue != "quick-reply"
    everything = repr(
        (device.repository.plans, device.repository.revisions, device.repository.projections)
    )
    assert memory["quick-reply"] not in everything


def test_a_card_with_lunas_own_line_reports_no_id() -> None:
    from tests.readings.test_candidate_compat import _evaluation

    luna = _evaluation(luna_line=True).publishable_candidate
    plain = _evaluation().publishable_candidate
    assert luna is not None and plain is not None
    assert application._la_line(luna) is None
    line = application._la_line(plain)
    assert isinstance(line, LaLineProjection) and line.pair == AUTHORED_PAIR


# ------------------------------------------------------------------ the header


@pytest.mark.parametrize(
    ("header", "expected"),
    [
        (None, {}),
        ("", {}),
        ("missing-context=authored", {"missing-context": "authored"}),
        (
            "missing-context=la.issue.missing-context.01, quick-reply=authored",
            {"missing-context": "la.issue.missing-context.01", "quick-reply": "authored"},
        ),
        # Unknown ids are dropped, the rest is kept.
        ("no-such-issue=authored,quick-reply=authored", {"quick-reply": "authored"}),
        ("missing-context=la.issue.missing-context.99", {}),
        ("missing-context=la.issue.quick-reply.01", {}),
        ("missing-context=la.issue.missing-context.01.direct", {}),
        ("missing-context=privacy.la-line-device-memory", {}),
        # Malformed, an issue twice, or too long: ignored whole.
        ("missing-context", {}),
        ("missing-context=authored,", {}),
        ("missing-context=authored,missing-context=authored", {}),
        ("quick-reply=authored,Missing Context=authored", {}),
        ("missing-context=authored,quick-reply=<script>", {}),
        ("missing-context=authored" + "," * MAX_LINE_MEMORY_BYTES, {}),
    ],
)
def test_only_known_ids_are_read_from_the_header(
    header: str | None, expected: dict[str, str]
) -> None:
    assert parse_line_memory(header) == expected


def test_a_full_memory_fits_the_header() -> None:
    full = ",".join(f"{issue}=la.issue.{issue}.01" for issue in COMPANION_ISSUE_LINES)
    assert len(full) <= MAX_LINE_MEMORY_BYTES
    assert set(parse_line_memory(full)) <= set(COMPANION_ISSUE_LINES)
