"""US-30 AC-LC-11: counting rules of the lens-cards persona measure (issue #1275)."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from scripts import persona_lens_cards as lens


def _row(pid: str, **extra: object) -> dict[str, object]:
    return {"persona": pid, "precision": "exact", "note_days": [1], **extra}


ON = {"flag_on": True, "copy_ready": True}


def test_flag_off_or_copy_pending_means_nobody_meets() -> None:
    rows = [_row(f"P{i}", opened=True, completed=True) for i in range(40)]
    for config in ({"flag_on": False, "copy_ready": True}, {"flag_on": True, "copy_ready": False}):
        counted = lens.count_group(rows, **config)
        assert counted["steps"] == {"meet": 0, "open": 0, "complete": 0}


def test_no_note_on_screen_is_not_a_meet() -> None:
    assert lens.count_group([_row("P1", note_days=[])], **ON)["steps"]["meet"] == 0


def test_meeting_is_not_opening_and_opening_is_not_completing() -> None:
    rows = [
        _row("P1", opened=True, completed=True),
        _row("P2", opened=True, completed=False),
        _row("P3", opened=False, completed=True),  # never opened: cannot count as completed
        _row("P4", note_days=[], opened=True, completed=True),  # never met: counts nowhere
    ]
    assert lens.count_group(rows, **ON)["steps"] == {"meet": 3, "open": 2, "complete": 1}


def test_without_observations_open_and_complete_are_not_measured_not_zero() -> None:
    counted = lens.count_group([_row(f"P{i}") for i in range(40)], **ON)
    assert counted["steps"] == {"meet": 40, "open": None, "complete": None}
    assert counted["verdicts"] == {
        "meet": lens.ENOUGH,
        "open": lens.NOT_MEASURED,
        "complete": lens.NOT_MEASURED,
    }


def test_under_thirty_people_gives_no_conclusion() -> None:
    assert lens.verdict(29) == lens.TOO_FEW
    assert lens.verdict(30) == lens.ENOUGH
    rows = [_row(f"P{i}") for i in range(29)]
    assert lens.summarise(rows, **ON)["all"]["verdicts"]["meet"] == lens.TOO_FEW


def test_shipped_cards_are_off_and_pending_and_the_angles_are_read_from_web() -> None:
    assert lens.shipped_flag_on() is False
    assert lens.shipped_copy_ready() is False
    assert lens.card_angles() == {"rest": "self_care", "people": "relationships", "work": "work"}


def test_copy_is_ready_only_when_the_same_words_line_is_approved_too(tmp_path: Path) -> None:
    def write(approved: dict[str, bool]) -> None:
        (tmp_path / "lensCardsCopy.ts").write_text(
            "".join(
                f'{key}: {{ id: "web.lens-cards.{key}", approved: {str(ok).lower()} }},\n'
                for key, ok in approved.items()
            ),
            encoding="utf-8",
        )

    six = dict.fromkeys(lens.CARD_SENTENCES, True)
    write({**six, "same": False})
    assert lens.shipped_copy_ready(tmp_path) is False
    write({**six, "same": True})
    assert lens.shipped_copy_ready(tmp_path) is True
    for wrong in (six, {**six, "same": True, "extra": True}):
        write(wrong)
        with pytest.raises(ValueError, match="six card sentences"):
            lens.shipped_copy_ready(tmp_path)


def test_meet_definition_still_matches_the_web() -> None:
    """The measure says "block shown = flag + approved copy + note on screen"; fail if not."""

    home = lens.LENS_DIR.parent
    assert "ready: Boolean(baseNote)" in (home / "HomePage.tsx").read_text(encoding="utf-8")
    offered = (lens.LENS_DIR / "offered.ts").read_text(encoding="utf-8")
    assert "LENS_CARDS_ON && lensCardsCopyReady(LENS_CARDS_COPY)" in offered


def test_real_api_walk_for_one_date_only_and_one_exact_persona(tmp_path: Path) -> None:
    personas = json.loads(lens.PERSONAS.read_text(encoding="utf-8"))["personas"]
    picked = [
        next(p for p in personas if p["birth"]["precision"] == precision)
        for precision in ("date_only", "exact")
    ]
    rows = [
        lens.run_persona(p, f"sqlite+aiosqlite:///{tmp_path}/lens.db", lens.card_angles())
        for p in picked
    ]
    assert [r.get("error") for r in rows] == [None, None]
    assert all(r["note_days"] == [1, 8, 15, 22] for r in rows)
    assert all(r["angles"] == dict.fromkeys(lens.card_angles().values(), True) for r in rows)
    assert all(set(r["changed"]) == set(r["angles"]) for r in rows)
    assert all(r["opened"] is None and r["completed"] is None for r in rows)
    counted = lens.count_group(rows, **ON)
    assert counted["steps"] == {"meet": 2, "open": None, "complete": None}
    assert lens.count_group(rows, flag_on=False, copy_ready=True)["steps"]["meet"] == 0


def test_a_reading_without_an_opening_line_is_not_readable() -> None:
    assert lens.visible_text({"active": {"sections": {"thesis": "x"}}}) is None
    assert lens.visible_text(None) is None
    assert lens.visible_text({"active": {"sections": {"hook": "a"}}}) == ("a", "", "", "")


def test_side_numbers_count_only_people_who_met() -> None:
    rows = [
        _row("P1", angles={"work": True}, changed={"work": True}),
        _row("P2", angles={"work": True}, changed={"work": False}),
        _row("P3", note_days=[], angles={"work": True}, changed={"work": True}),
    ]
    counted = lens.count_group(rows, **ON)
    assert counted["angle_readable"] == {"work": 2}
    assert counted["angle_text_differs_from_default"] == {"work": 1}
    assert counted["no_angle_changes_the_text"] == 1


def test_the_run_names_the_newest_written_thresholds() -> None:
    newest = max((lens.ROOT / "qa" / "personas" / "lens-cards").glob("thresholds-*.md"))
    assert f"`{lens.THRESHOLDS}`" in newest.read_text(encoding="utf-8")
