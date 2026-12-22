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
from app.domains.readings import daily_psychology, takeaway_variants
from app.domains.readings.daily_psychology import DAILY_ISSUES, lead_scene
from app.domains.readings.headline_rewrites import asserts_tiredness
from app.domains.readings.takeaway_variants import (
    ROAST_TAKEAWAY_PREFIX,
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


def _set_takeaways(
    monkeypatch: pytest.MonkeyPatch, status: str = "approved", *, roast: str | None = None
) -> None:
    """The checked-in registry with every takeaway forced to ``status`` (in memory only).

    Both states are explicit, whatever the checked-in file says: ``pending`` clears the approval
    record too, so a valid Codex approval of the real registry cannot change these tests (#1299
    review). ``roast`` sets the Roast wording separately and follows ``status`` when omitted.
    """

    roast = status if roast is None else roast
    data = json.loads(copy_approval.REGISTRY_PATH.read_text(encoding="utf-8"))
    for entry in data["entries"]:
        wanted = (
            status
            if entry["id"].startswith(TAKEAWAY_PREFIX)
            else roast
            if entry["id"].startswith(ROAST_TAKEAWAY_PREFIX)
            else None
        )
        if wanted == "approved":
            entry.update(
                status="approved",
                approver="codex",
                date="2026-12-21",
                digest=copy_digest(entry["text"]),
            )
        elif wanted == "pending":
            entry["status"] = "pending"
            for field in ("approver", "date", "digest"):
                entry.pop(field, None)
    registry = parse_registry(data)
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)


def _approve_takeaways(monkeypatch: pytest.MonkeyPatch, status: str = "approved") -> None:
    _set_takeaways(monkeypatch, status)


def test_every_issue_has_three_pending_takeaways_with_no_gap() -> None:
    by_id = {entry["id"]: entry for entry in REGISTRY}
    for issue in DAILY_ISSUES:
        for number in range(2, TAKEAWAY_COUNT + 1):
            entry = by_id.get(takeaway_id(issue.key, number))
            assert entry is not None, f"{issue.key}: takeaway {number:02d} is missing"
            assert entry["category"] == "reading"
    known = {takeaway_id(issue.key, n) for issue in DAILY_ISSUES for n in range(2, 5)}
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


def test_pending_takeaways_change_nothing_for_a_reader(monkeypatch: pytest.MonkeyPatch) -> None:
    # Forced pending in memory: every appearance serves the code takeaway, whatever the
    # checked-in registry says (a valid approval must not turn this red).
    _set_takeaways(monkeypatch, "pending")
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
        assert issue.takeaway in texts and len(texts) == TAKEAWAY_COUNT, issue.key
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


def test_calendar_steps_never_repeat_the_explanation_within_three_days(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A frozen selection (or a one-situation pool) has no appearance count, so the calendar day
    is the step. Four variants cannot differ on every pair of days of a week (seven days, four
    sentences), so the best walk is one variant per day: the same issue on day D never reads
    the same explanation on D+1, D+2 or D+3, and the same one returns on D+4 and not before.
    Holding each variant for two days instead repeated it on the very next day half the time
    (#1299 review, round 2)."""

    _set_takeaways(monkeypatch)
    for issue in DAILY_ISSUES:
        shown = [served_takeaway(SEED, issue.key, issue.takeaway, day) for day in range(400)]
        assert len(set(shown)) == TAKEAWAY_COUNT, issue.key
        for day in range(len(shown) - 8):
            for gap in (1, 2, 3, 5, 6, 7):
                assert shown[day] != shown[day + gap], (issue.key, day, gap)
            assert shown[day] == shown[day + TAKEAWAY_COUNT], (issue.key, day)


def test_there_is_one_walk_for_every_path() -> None:
    """The appearance count and the calendar day take the same step; no path holds a variant."""

    import inspect

    assert "by_calendar" not in inspect.signature(served_takeaway).parameters
    source = Path(daily_psychology.__file__).read_text(encoding="utf-8")
    assert "by_calendar" not in source


# --- Roast keeps the variation (#1299 review) ---------------------------------------------------


def _roast_theses(issue_key: str, steps: range) -> list[str]:
    from app.domains.readings.voice import DailySections, roast_daily_sections

    issue = next(i for i in DAILY_ISSUES if i.key == issue_key)
    out = []
    for step in steps:
        takeaway = served_takeaway(SEED, issue.key, issue.takeaway, step)
        sections = DailySections(
            issue.headlines[0],
            f"Bạn hay đoán trước. {takeaway}",
            issue.scenes[0],
            issue.advice[0],
        )
        out.append(roast_daily_sections(sections).thesis)
    return out


def test_every_issue_has_three_pending_roast_takeaways() -> None:
    by_id = {entry["id"]: entry for entry in REGISTRY}
    for issue in DAILY_ISSUES:
        for number in range(2, TAKEAWAY_COUNT + 1):
            entry = by_id.get(f"{ROAST_TAKEAWAY_PREFIX}{issue.key}.{number:02d}")
            assert entry is not None, f"{issue.key}: roast takeaway {number:02d} is missing"
            assert entry["category"] == "reading"
            assert 1 <= len(entry["text"]) <= 110, entry["text"]
            assert DEADLINE.search(entry["text"]) is None, entry["text"]
            assert not asserts_tiredness(entry["text"]), entry["text"]


def test_roast_gives_four_different_explanations_over_four_appearances(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _set_takeaways(monkeypatch)
    for issue in DAILY_ISSUES:
        theses = _roast_theses(issue.key, range(4))
        assert len(set(theses)) == TAKEAWAY_COUNT, issue.key
        assert all(a != b for a, b in pairwise(_roast_theses(issue.key, range(12)))), issue.key


def test_roast_wording_not_approved_yet_serves_the_old_jab_and_never_the_pending_text(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.domains.readings.voice import ROAST_ISSUES

    _set_takeaways(monkeypatch, "approved", roast="pending")
    pending_roast = {e["text"] for e in REGISTRY if e["id"].startswith(ROAST_TAKEAWAY_PREFIX)}
    for issue in DAILY_ISSUES:
        theses = _roast_theses(issue.key, range(8))
        assert not any(text in thesis for thesis in theses for text in pending_roast), issue.key
        assert any(ROAST_ISSUES[issue.key].jab in thesis for thesis in theses), issue.key


def test_a_gentle_roast_reader_also_gets_a_different_explanation_each_appearance(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.domains.readings.voice import DailySections, roast_daily_sections

    _set_takeaways(monkeypatch)
    issue = next(i for i in DAILY_ISSUES if i.key == "missing-context")
    seen = set()
    for step in range(4):
        takeaway = served_takeaway(SEED, issue.key, issue.takeaway, step)
        sections = DailySections(
            issue.headlines[0],
            f"Bạn hay đoán trước. {takeaway}",
            lead_scene("Về năng lượng của cơ thể,", issue.scenes[0]),
            issue.advice[0],
        )
        seen.add(roast_daily_sections(sections).thesis)
    assert len(seen) == TAKEAWAY_COUNT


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


@pytest.mark.parametrize("calendar_path", [False, True], ids=["appearance", "calendar"])
def test_the_rendered_explanation_does_not_repeat_within_three_days_on_any_path(
    monkeypatch: pytest.MonkeyPatch, calendar_path: bool
) -> None:
    """Through ``apply_daily_psychology``, so the step is the one the card really takes: a
    date-only reader counts appearances; a frozen natal selection or a pool of one (forced here
    by giving the plan no appearance count) takes the calendar day. On both, the explanation of
    the card is not read again within the next three days (#1299 review, round 2)."""

    from datetime import timedelta
    from uuid import UUID

    from app.domains.readings.knowledge import full_frame
    from tests.readings.test_daily_rotation import START, _date_only_plan, _variety

    _approve_takeaways(monkeypatch)
    if calendar_path:
        # The same situation every day, as a pool of one gives, and no appearance count.
        monkeypatch.setattr(daily_psychology, "_occurrence_index", lambda plan, pool: None)
        original = daily_psychology._pick
        fixed: dict[str, Any] = {}
        monkeypatch.setattr(
            daily_psychology,
            "_pick",
            lambda plan, pool: fixed.setdefault("situation", original(plan, pool)),
        )
    every = [t for i in DAILY_ISSUES for t in known_takeaways(i.key, i.takeaway)]
    for owner in (UUID(int=1), UUID(int=2), UUID(int=3)):
        shown = []
        for offset in range(60):
            plan = _date_only_plan(_variety(owner, START + timedelta(days=offset)))
            frame = daily_psychology.apply_daily_psychology(plan, full_frame(plan))
            shown.append(next(t for t in every if frame.thesis.endswith(t)))
        for day, takeaway in enumerate(shown):
            assert takeaway not in shown[day + 1 : day + 4], (owner, day)


def _every_path_personas() -> list[dict[str, Any]]:
    """Two synthetic readers of each birth precision: date only, approximate and exact time."""

    personas = json.loads(persona_sim.PERSONAS.read_text(encoding="utf-8"))["personas"]
    return [
        p
        for precision in ("date_only", "approximate", "exact")
        for p in [q for q in personas if q["birth"]["precision"] == precision][:2]
    ]


def _takeaway_of(thesis: str) -> str | None:
    every = [t for i in DAILY_ISSUES for t in known_takeaways(i.key, i.takeaway)]
    return next((t for t in every if thesis.endswith(t)), None)


@pytest.mark.parametrize("persona", _every_path_personas(), ids=lambda p: p["id"])
def test_no_path_reads_the_same_takeaway_within_three_days(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, persona: dict[str, Any]
) -> None:
    """Every entry path of the Daily note (appearance count, frozen natal selection, pool of
    one) walks the variants one step a day or an appearance, so a takeaway is not read again on
    the next three days (#1299 review, round 2). Seven days cannot be done with four sentences."""

    _approve_takeaways(monkeypatch)
    rows = persona_sim.run_persona(persona, f"sqlite+aiosqlite:///{tmp_path}/p.db", {})
    served = [row for row in rows if row.get("status") == 200 and row.get("thesis")]
    assert len(served) >= 20
    shown = [(row["day"], _takeaway_of(row["thesis"])) for row in served]
    assert all(takeaway is not None for _, takeaway in shown)
    close = [
        (a, b)
        for i, (a, ta) in enumerate(shown)
        for b, tb in shown[i + 1 :]
        if b - a < 4 and ta == tb
    ]
    assert close == []


def test_module_reads_only_the_registry() -> None:
    source = Path(takeaway_variants.__file__).read_text(encoding="utf-8")
    assert "datetime" not in source and "random" not in source and "open(" not in source
