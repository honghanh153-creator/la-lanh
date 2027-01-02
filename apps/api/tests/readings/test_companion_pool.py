"""More than one line of Lá per Daily issue (#626): pool, order, storage, both voices."""

from __future__ import annotations

from dataclasses import replace
from datetime import date, timedelta
from itertools import pairwise
from typing import Any
from uuid import UUID

import pytest

from app.domains.astro.models import DateOnlySunResult, ZodiacSign
from app.domains.birth.models import BirthSnapshotRecord
from app.domains.content import copy_approval
from app.domains.content.copy_approval import copy_digest, load_registry, parse_registry
from app.domains.readings import companion_pool as companion
from app.domains.readings.companion import (
    COMPANION_ISSUE_LINES,
    DIRECT_MAX_WORDS,
    MIN_WORDS,
    CompanionLine,
    nudge_failures,
    word_count,
)
from app.domains.readings.companion_pool import (
    AUTHORED_PAIR,
    COMPANION_LINE_PREFIX,
    COMPANION_LINE_VOICES,
    CompanionPair,
    companion_pairs_after,
    extra_line_problems,
    extra_lines_by_issue,
    extra_pairs_by_issue,
    roast_companion_line,
)
from app.domains.readings.daily_psychology import DAILY_PSYCHOLOGY_MATRIX_VERSION
from app.domains.readings.daily_rotation import (
    VARIETY_KEY_VERSION,
    daily_variety_seed,
    day_index,
    derive_variety_key,
)
from app.domains.readings.gates import evaluate_candidate
from app.domains.readings.models import DailyVariety, ReadingPurpose
from app.domains.readings.no_repeat_second_catalog import SECOND_COMPANION_PAIRS
from app.domains.readings.planner import ReadingPlanner
from app.domains.readings.renderers import DeterministicVietnameseRenderer
from scripts.persona_metrics import repeats_ever
from tests.readings.test_application import _date_only_snapshot as _pisces_snapshot
from tests.readings.test_voice import BANNED_WORDS, _contains_word


def _date_only_snapshot(guest_id: UUID, profile_id: UUID) -> BirthSnapshotRecord:
    """A made-up person with a birth date only who meets ONE issue every day.

    Since the wider date-only rotation (#626) most signs take turns between two issues. Cancer's
    own issue and its element's issue are the same one, so this person still meets one issue a
    day, which is what the line-pool tests below measure.
    """

    snapshot = _pisces_snapshot(guest_id, profile_id)
    assert isinstance(snapshot.result, DateOnlySunResult)
    result = snapshot.result.model_copy(
        update={"sign": ZodiacSign.CANCER, "candidates": (ZodiacSign.CANCER,)}
    )
    return replace(snapshot, result=result)


KEY = derive_variety_key(b"test-only-server-secret")
GUEST = UUID("20000000-0000-4000-8000-0000000000c6")
OWNER = UUID("30000000-0000-4000-8000-0000000000c6")
START = date(2026, 11, 1)
FIRST_DIRECT_ONLY_PAIR = 11  # the no-repeat second shelf (no_repeat_second)
DAYS = 29  # the persona run's window
MAX_REPEAT_SHARE = 0.20  # threshold "Lời của Lá lặp ≤ 20% số ngày"
SEED = daily_variety_seed(KEY, OWNER, DAILY_PSYCHOLOGY_MATRIX_VERSION)
REGISTRY_LINES = {
    key: entry for key, entry in load_registry().items() if key.startswith(COMPANION_LINE_PREFIX)
}


def _variety(local_date: date) -> DailyVariety:
    return DailyVariety(
        key_version=VARIETY_KEY_VERSION,
        catalog_version=DAILY_PSYCHOLOGY_MATRIX_VERSION,
        seed=SEED,
        day_index=day_index(local_date),
    )


def _pair(
    issue: str, number: int, direct: str, roast: str, *, pending: str | None = None
) -> list[dict[str, Any]]:
    entries = []
    for voice, text in (("direct", direct), ("roast", roast)):
        entry: dict[str, Any] = {
            "id": f"{COMPANION_LINE_PREFIX}{issue}.{number:02d}.{voice}",
            "category": "reading",
            "text": text,
            "status": "pending",
        }
        if voice != pending:
            entry.update(
                status="approved", approver="codex", date="2026-11-17", digest=copy_digest(text)
            )
        entries.append(entry)
    return entries


def _use(monkeypatch: pytest.MonkeyPatch, entries: list[dict[str, Any]]) -> None:
    registry = parse_registry({"version": copy_approval.REGISTRY_VERSION, "entries": entries})
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)


def _synthetic_pool(size: int) -> dict[str, tuple[CompanionPair, ...]]:
    """``size`` made-up extra pairs for every issue (test data, never served)."""

    return {
        issue: tuple(
            CompanionPair(
                f"{COMPANION_LINE_PREFIX}{issue}.{n:02d}",
                CompanionLine(f"Câu thử {issue} số {n}.", f"Câu khịa thử {issue} số {n}."),
            )
            for n in range(1, size + 1)
        )
        for issue in COMPANION_ISSUE_LINES
    }


def _walk(issue: str, variety: DailyVariety, steps: int, last: str | None = None) -> list[str]:
    """The pair ids of ``steps`` cards of one issue in a row, each remembered by the device."""

    shown = []
    for _ in range(steps):
        last = companion_pairs_after(issue, variety, last)[0].pair
        shown.append(last)
    return shown


# ------------------------------------------------------------------ the order


def test_a_month_of_one_issue_with_24_lines_repeats_at_most_a_fifth_of_the_days(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # The worst rhythm of #626 AC2: the same issue every day.
    monkeypatch.setattr(companion, "extra_pairs_by_issue", lambda: _synthetic_pool(23))
    shown = _walk("missing-context", _variety(START), DAYS)
    assert repeats_ever(shown) / DAYS <= MAX_REPEAT_SHARE


@pytest.mark.parametrize("size", [2, 3, 5, 8])
def test_every_line_is_said_before_one_comes_back(
    monkeypatch: pytest.MonkeyPatch, size: int
) -> None:
    monkeypatch.setattr(companion, "extra_pairs_by_issue", lambda: _synthetic_pool(size - 1))
    shown = _walk("missing-context", _variety(START), size * 3)

    assert set(shown[:size]) == {
        AUTHORED_PAIR,
        *(f"la.issue.missing-context.{n:02d}" for n in range(1, size)),
    }
    assert shown[:size] == shown[size : size * 2] == shown[size * 2 :]


def test_the_day_does_not_move_the_walk(monkeypatch: pytest.MonkeyPatch) -> None:
    # Codex r2 on #657: a pick by calendar day locks onto an issue served every ``n`` days and
    # says the same line each time. The walk depends on the line said last, not on the gap.
    monkeypatch.setattr(companion, "extra_pairs_by_issue", lambda: _synthetic_pool(1))
    last = None
    shown = []
    for offset in (0, 2, 4, 6, 13, 15, 40):
        last = companion_pairs_after(
            "missing-context", _variety(START + timedelta(days=offset)), last
        )[0].pair
        shown.append(last)
    assert all(a != b for a, b in pairwise(shown))


def test_adding_or_withdrawing_a_pair_never_repeats_the_line_just_said(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Codex 4 and 7 on the W1 plan: the cursor is the id. Every pool of the six pairs that holds
    # at least one of them follows every last line, the withdrawn ones included.
    issue, variety = "missing-context", _variety(START)
    six = _synthetic_pool(6)[issue]
    for mask in range(1, 2 ** len(six)):
        pool = {issue: tuple(pair for n, pair in enumerate(six) if mask >> n & 1)}
        monkeypatch.setattr(companion, "extra_pairs_by_issue", lambda pool=pool: pool)
        for last in (AUTHORED_PAIR, *(pair.pair for pair in six)):
            tried = [item.pair for item in companion_pairs_after(issue, variety, last)]
            assert sorted(tried) == sorted((AUTHORED_PAIR, *(p.pair for p in pool[issue])))
            assert tried[0] != last
            if last in tried:
                assert tried[-1] == last


def test_a_new_pair_leaves_the_order_of_the_others_alone(monkeypatch: pytest.MonkeyPatch) -> None:
    issue, variety = "missing-context", _variety(START)

    def order(size: int) -> list[str]:
        monkeypatch.setattr(companion, "extra_pairs_by_issue", lambda: _synthetic_pool(size))
        return [item.pair for item in companion_pairs_after(issue, variety, AUTHORED_PAIR)]

    five, six = order(5), order(6)
    assert [pair for pair in six if pair != "la.issue.missing-context.06"] == five


def test_the_order_differs_between_people_and_issues_and_is_stable(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(companion, "extra_pairs_by_issue", lambda: _synthetic_pool(5))
    other = _variety(START).model_copy(
        update={"seed": daily_variety_seed(KEY, GUEST, DAILY_PSYCHOLOGY_MATRIX_VERSION)}
    )

    def order(variety: DailyVariety, issue: str) -> tuple[str, ...]:
        return tuple(
            item.pair.rsplit(".", 1)[-1]
            for item in companion_pairs_after(issue, variety, AUTHORED_PAIR)
        )

    orders = {
        (who, issue): order(variety, issue)
        for who, variety in (("owner", _variety(START)), ("other", other))
        for issue in ("missing-context", "quick-reply")
    }
    assert len(set(orders.values())) > 1
    later = _variety(START + timedelta(days=11))
    assert order(later, "quick-reply") == orders[("owner", "quick-reply")]


def test_without_memory_an_issue_never_locks_onto_one_line(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Codex r2 on #657: ``day mod n`` always says the same line of an issue served every n days.
    for size in (2, 3, 4, 6):
        pool = _synthetic_pool(size - 1)
        monkeypatch.setattr(companion, "extra_pairs_by_issue", lambda pool=pool: pool)
        for issue in COMPANION_ISSUE_LINES:
            shown = {
                companion_pairs_after(issue, _variety(START + timedelta(days=n * size)), None)[0]
                for n in range(30)
            }
            assert len(shown) > 1, (issue, size)


def test_an_issue_without_an_approved_pair_has_nothing_to_choose(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _use(monkeypatch, [])
    assert companion_pairs_after("missing-context", _variety(START), None) == ()
    monkeypatch.setattr(companion, "extra_pairs_by_issue", lambda: _synthetic_pool(3))
    assert companion_pairs_after("unknown", _variety(START), None) == ()


# ------------------------------------------------------------------ which pairs are served

GOOD = ("Chưa rõ thì hỏi lại một câu cho chắc.", "Đoán mãi chi cho mệt, hỏi một câu là xong.")


def test_a_pair_is_served_only_when_both_sentences_are_approved(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _use(monkeypatch, _pair("missing-context", 1, *GOOD))
    assert extra_lines_by_issue() == {"missing-context": (CompanionLine(*GOOD),)}
    assert extra_pairs_by_issue() == {
        "missing-context": (CompanionPair("la.issue.missing-context.01", CompanionLine(*GOOD)),)
    }
    assert roast_companion_line(GOOD[0]) == GOOD[1]

    for voice in COMPANION_LINE_VOICES:
        _use(monkeypatch, _pair("missing-context", 1, *GOOD, pending=voice))
        assert extra_lines_by_issue() == {}
        assert roast_companion_line(GOOD[0]) == GOOD[0]


@pytest.mark.parametrize(
    ("direct", "roast", "problem"),
    [
        ("Uống nước rồi nghỉ sớm nhé.", GOOD[1], "direct missing_nudge"),
        ("Hỏi lại chỉ mất thời gian, trả lời luôn nhé.", GOOD[1], "direct negated_nudge"),
        ("Hỏi một câu, xong cứ đoán phần còn lại.", GOOD[1], "direct contrary_nudge"),
        (GOOD[0], GOOD[0], "roast must differ from direct"),
        (GOOD[0] + " " + "Hỏi lại nhé. " * 6, GOOD[1], "direct has"),
        ("Hỏi lại đi, số phận sẽ trả lời.", GOOD[1], "direct uses a forbidden fragment"),
        ("Chưa rõ thì hỏi lại một câu cho chắc", GOOD[1], "direct must end with punctuation"),
        (
            COMPANION_ISSUE_LINES["missing-context"].line.direct,
            GOOD[1],
            "direct repeats an authored line",
        ),
    ],
)
def test_a_pair_that_breaks_las_rules_is_left_out(
    monkeypatch: pytest.MonkeyPatch, direct: str, roast: str, problem: str
) -> None:
    entry = COMPANION_ISSUE_LINES["missing-context"]
    assert any(
        problem in found for found in extra_line_problems(CompanionLine(direct, roast), entry)
    )
    _use(monkeypatch, _pair("missing-context", 1, direct, roast))
    assert extra_lines_by_issue() == {}


def test_unknown_issues_malformed_ids_and_repeated_text_are_left_out(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    stray = _pair("missing-context", 1, *GOOD)
    stray[0]["id"] = f"{COMPANION_LINE_PREFIX}missing-context.direct"
    _use(
        monkeypatch,
        [
            *_pair("no-such-issue", 1, *GOOD),
            *stray,
            *_pair("missing-context", 2, *GOOD),
            *_pair("missing-context", 3, *GOOD),
        ],
    )

    assert extra_lines_by_issue() == {"missing-context": (CompanionLine(*GOOD),)}


# ------------------------------------------------------------------ the gates


def test_the_gates_read_the_extra_line_like_any_other_line(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    source = _date_only_snapshot(GUEST, OWNER).result
    plan = ReadingPlanner().plan(
        source,
        purpose=ReadingPurpose.DAILY_NOTE,
        editorial_seed=START.isoformat(),
        daily_variety=_variety(START),
    )
    baseline = DeterministicVietnameseRenderer().render(plan)
    assert evaluate_candidate(plan, baseline).accepted

    off_topic = baseline.model_copy(update={"companion": "Uống nước rồi nghỉ sớm nhé."})
    assert not evaluate_candidate(plan, off_topic).accepted


# ------------------------------------------------------------------ the checked-in sentences


def test_checked_in_pairs_are_complete_and_pass_las_rules_before_anyone_approves_them() -> None:
    """Pending sentences are checked here, so a batch approval can never serve a broken pair."""

    from app.domains.readings.gates import anti_influence_gate, editorial_gate, privacy_gate

    pairs: dict[tuple[str, str], dict[str, str]] = {}
    for key, entry in REGISTRY_LINES.items():
        parts = key[len(COMPANION_LINE_PREFIX) :].split(".")
        assert len(parts) == 3 and parts[0] in COMPANION_ISSUE_LINES, key
        assert parts[1].isdigit() and len(parts[1]) == 2, key
        assert parts[2] in COMPANION_LINE_VOICES, key
        assert entry.category == "reading", key
        pairs.setdefault((parts[0], parts[1]), {})[parts[2]] = entry.text
    texts = [text for pair in pairs.values() for text in pair.values()]
    assert len(texts) == len(set(texts))

    plan = ReadingPlanner().plan(
        _date_only_snapshot(GUEST, OWNER).result,
        purpose=ReadingPurpose.DAILY_NOTE,
        editorial_seed=START.isoformat(),
    )
    baseline = DeterministicVietnameseRenderer().render(plan)
    for (issue, number), pair in sorted(pairs.items()):
        if int(number) >= FIRST_DIRECT_ONLY_PAIR:
            # Written after Roast was retired (#1431): direct only, never an ordinary extra pair.
            assert set(pair) == {"direct"} and int(number) in SECOND_COMPANION_PAIRS[issue]
            assert MIN_WORDS <= word_count(pair["direct"]) <= DIRECT_MAX_WORDS, (issue, number)
            assert nudge_failures(pair["direct"], COMPANION_ISSUE_LINES[issue]) == []
        else:
            assert set(pair) == set(COMPANION_LINE_VOICES), (issue, number)
            line = CompanionLine(pair["direct"], pair["roast"])
            assert extra_line_problems(line, COMPANION_ISSUE_LINES[issue]) == [], (issue, number)
        for text in pair.values():
            assert not any(_contains_word(text, word) for word in BANNED_WORDS), text
            candidate = baseline.model_copy(update={"companion": text})
            for gate in (anti_influence_gate, editorial_gate, privacy_gate):
                assert gate(candidate).passed, (text, gate(candidate).failure_codes)
