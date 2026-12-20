"""The Daily explanation does not repeat within 7 days (US-21 AC03, extension; #1256 follow-up).

A reader without a birth time meets three issues in 29 days, and each issue had one takeaway in
code, so the same explanation came back every third day (20 of 20 synthetic date-only readers,
run of 20.12.2026). Each issue now has takeaways 02 to 04 in the copy registry; they take turns
per appearance once a Codex batch approves them. Until then the code takeaway is served (fail
closed), so these tests approve the sentences in memory only.
"""

from __future__ import annotations

import json
import re
from collections import Counter
from itertools import pairwise
from pathlib import Path
from typing import Any

import pytest

from app.domains.content import copy_approval
from app.domains.content.copy_approval import copy_digest, parse_registry
from app.domains.readings import takeaway_variants
from app.domains.readings.daily_psychology import DAILY_ISSUES
from app.domains.readings.headline_rewrites import asserts_tiredness
from app.domains.readings.takeaway_variants import (
    TAKEAWAY_COUNT,
    TAKEAWAY_PREFIX,
    known_takeaways,
    served_takeaway,
    takeaway_id,
)
from scripts import persona_sim

SEED = "fake-seed-for-takeaway-tests"
REGISTRY = json.loads(copy_approval.REGISTRY_PATH.read_text(encoding="utf-8"))["entries"]
# Closed list of deadline phrases the app must not choose for a reader (judge rubric v7).
DEADLINE = re.compile(
    r"trong hôm nay|trước tối nay|trước \d|ngay bây giờ|ngay lập tức|ngay hôm nay|ngay lúc này"
)


def _approve_takeaways(monkeypatch: pytest.MonkeyPatch, status: str = "approved") -> None:
    """The checked-in registry with every takeaway variant approved (in memory only)."""

    data = json.loads(copy_approval.REGISTRY_PATH.read_text(encoding="utf-8"))
    for entry in data["entries"]:
        if entry["id"].startswith(TAKEAWAY_PREFIX) and status == "approved":
            entry.update(
                status="approved",
                approver="codex",
                date="2026-12-21",
                digest=copy_digest(entry["text"]),
            )
    registry = parse_registry(data)
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)


def test_every_issue_has_three_pending_takeaways_with_no_gap() -> None:
    by_id = {entry["id"]: entry for entry in REGISTRY}
    for issue in DAILY_ISSUES:
        for number in range(2, TAKEAWAY_COUNT + 1):
            entry = by_id.get(takeaway_id(issue.key, number))
            assert entry is not None, f"{issue.key}: takeaway {number:02d} is missing"
            assert entry["category"] == "reading"
    known = {takeaway_id(issue.key, n) for issue in DAILY_ISSUES for n in range(2, 5)}
    # A code takeaway that says "mệt" has its own rewrite as number 01 (test_tired_scenes_...).
    known |= {takeaway_id(i.key, 1) for i in DAILY_ISSUES if asserts_tiredness(i.takeaway)}
    stray = [i for i in by_id if i.startswith(TAKEAWAY_PREFIX) and i not in known]
    assert not stray


def test_new_takeaways_are_plain_short_and_differ_from_the_card_text() -> None:
    by_id = {entry["id"]: entry["text"] for entry in REGISTRY}
    for issue in DAILY_ISSUES:
        card_text = " ".join((*issue.headlines, *issue.scenes, *issue.advice)).casefold()
        new = [by_id[takeaway_id(issue.key, n)] for n in (2, 3, 4)]
        assert len({issue.takeaway, *new}) == TAKEAWAY_COUNT, issue.key
        for text in new:
            assert 1 <= len(text) <= 100, text
            # The explanation never says the reader is tired, and never sets a deadline.
            assert not asserts_tiredness(text), text
            assert DEADLINE.search(text) is None, text
            # The rewrite gate rejects a takeaway the card already says in its other parts.
            assert text.casefold().rstrip(" .") not in card_text, text


def test_pending_takeaways_change_nothing_for_a_reader() -> None:
    # The checked-in registry has them pending: every appearance serves the code takeaway.
    for issue in DAILY_ISSUES:
        shown = {served_takeaway(SEED, issue.key, issue.takeaway, step) for step in range(12)}
        assert shown == {issue.takeaway}, issue.key


def test_approved_takeaways_take_turns_and_never_repeat_within_one_cycle(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _approve_takeaways(monkeypatch)
    for issue in DAILY_ISSUES:
        shown = [served_takeaway(SEED, issue.key, issue.takeaway, step) for step in range(40)]
        # Two appearances in a row never show the same explanation, and any four in a row show
        # four different ones.
        assert all(a != b for a, b in pairwise(shown)), issue.key
        for start in range(len(shown) - 3):
            assert len(set(shown[start : start + 4])) == TAKEAWAY_COUNT, (issue.key, start)
        assert Counter(shown).most_common(1)[0][1] == 10, issue.key


def test_a_pending_number_gives_its_turn_to_the_code_takeaway_and_moves_no_other(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _approve_takeaways(monkeypatch)
    issue = DAILY_ISSUES[0]
    before = [served_takeaway(SEED, issue.key, issue.takeaway, step) for step in range(8)]
    data = json.loads(copy_approval.REGISTRY_PATH.read_text(encoding="utf-8"))
    for entry in data["entries"]:
        if entry["id"] == takeaway_id(issue.key, 3):
            for field in ("approver", "date", "digest"):
                entry.pop(field, None)
            entry["status"] = "pending"
        elif entry["id"].startswith(TAKEAWAY_PREFIX):
            entry.update(
                status="approved",
                approver="codex",
                date="2026-12-21",
                digest=copy_digest(entry["text"]),
            )
    registry = parse_registry(data)
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)
    after = [served_takeaway(SEED, issue.key, issue.takeaway, step) for step in range(8)]
    pending = next(e["text"] for e in REGISTRY if e["id"] == takeaway_id(issue.key, 3))
    assert pending not in after
    for was, now in zip(before, after, strict=True):
        assert now == was or (was == pending and now == issue.takeaway)


def test_every_takeaway_of_an_issue_is_recognised_by_the_voice_matcher() -> None:
    for issue in DAILY_ISSUES:
        texts = known_takeaways(issue.key, issue.takeaway)
        # The code sentence, three more, and the rewrite of the code sentence when it says "mệt".
        expected = TAKEAWAY_COUNT + int(asserts_tiredness(issue.takeaway))
        assert issue.takeaway in texts and len(texts) == expected, issue.key
        # Longest first, so a takeaway that contains another is cut whole.
        assert list(texts) == sorted(texts, key=len, reverse=True)


def test_roast_cuts_whichever_takeaway_ends_the_thesis(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.domains.readings.voice import DailySections, roast_daily_sections

    _approve_takeaways(monkeypatch)
    issue = next(i for i in DAILY_ISSUES if i.key == "missing-context")
    for text in known_takeaways(issue.key, issue.takeaway):
        sections = DailySections(
            issue.headlines[0],
            f"Bạn hay đoán trước. {text}",
            issue.scenes[0],
            issue.advice[0],
        )
        thesis = roast_daily_sections(sections).thesis
        assert text not in thesis, text


# --- through the API: 29 days of synthetic date-only readers ----------------------------------


def _date_only_personas(count: int) -> list[dict[str, Any]]:
    personas = json.loads(persona_sim.PERSONAS.read_text(encoding="utf-8"))["personas"]
    group = [p for p in personas if p["birth"]["precision"] == "date_only"]
    return group[:count]


def _repeats_within_a_week(rows: list[dict[str, Any]]) -> list[tuple[int, int]]:
    served = [row for row in rows if row.get("status") == 200 and row.get("thesis")]
    return [
        (a["day"], b["day"])
        for i, a in enumerate(served)
        for b in served[i + 1 :]
        if b["day"] - a["day"] < 7 and a["thesis"] == b["thesis"]
    ]


@pytest.mark.parametrize("persona_index", [0, 1, 2])
def test_a_date_only_reader_never_reads_the_same_explanation_twice_in_7_days(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, persona_index: int
) -> None:
    """US-21 AC03 (extension). Red while one takeaway per issue is all there is: the reader
    meets three issues in 29 days, so the same explanation comes back every third day."""

    persona = _date_only_personas(3)[persona_index]
    # Control: with the variants pending (what the registry says today) the repeat is real, so
    # the check below is not passing by luck of the persona.
    _approve_takeaways(monkeypatch, status="pending")
    pending_rows = persona_sim.run_persona(persona, f"sqlite+aiosqlite:///{tmp_path}/a.db", {})
    assert _repeats_within_a_week(pending_rows), "control run no longer repeats: test is stale"

    _approve_takeaways(monkeypatch)
    rows = persona_sim.run_persona(persona, f"sqlite+aiosqlite:///{tmp_path}/b.db", {})
    served = [row for row in rows if row.get("status") == 200 and row.get("thesis")]
    assert len(served) >= 20
    assert _repeats_within_a_week(rows) == []
    # The explanation still names the issue of the card: the takeaway is one of its own.
    every = [t for i in DAILY_ISSUES for t in known_takeaways(i.key, i.takeaway)]
    assert all(any(row["thesis"].endswith(t) for t in every) for row in served)


def test_module_reads_only_the_registry() -> None:
    source = Path(takeaway_variants.__file__).read_text(encoding="utf-8")
    assert "datetime" not in source and "random" not in source and "open(" not in source
