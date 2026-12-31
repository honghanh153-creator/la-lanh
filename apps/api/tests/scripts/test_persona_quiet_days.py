"""The persona run folds the small action on a quiet day the way the web does (AC-QUIET-12).

Synthetic personas only (qa/personas/personas-1000.json); local SQLite; no provider call.
"""

from __future__ import annotations

import json
import re
from datetime import date
from pathlib import Path
from typing import Any

import pytest

from app.domains.readings import application
from app.domains.readings.quiet_copy import quiet_copy_approved
from app.domains.readings.quiet_day import quiet_day
from scripts import persona_sim
from scripts.persona_sim import fold_quiet, quiet_kind, shown_action

ROOT = Path(__file__).resolve().parents[4]
WEB = ROOT / "apps" / "web" / "src" / "shared"
OWN = {"action_key": "a" * 64, "action": "Hỏi lại một câu trước khi nhận việc."}
LIGHTER = {
    "action": "Uống một cốc nước rồi ngồi yên hai phút.",
    "weight": "light",
    "experiment": {"action_key": "b" * 64, "action": "Uống một cốc nước rồi ngồi yên hai phút."},
}


def _folded(mood: str | None, **extra: Any) -> tuple[dict[str, Any], dict[str, Any]]:
    active = {"sections": {"micro_action": OWN["action"]}, "experiment": OWN, **extra}
    view = shown_action(active, mood)
    return view, fold_quiet(view, active, mood)


@pytest.mark.parametrize(
    ("day", "mood", "lighter", "kind"),
    [
        (True, "Rực", False, "day"),
        (True, "Đuối", True, "day"),
        (False, "Đuối", True, "tired"),
        (False, "Đuối", False, None),
        (False, "Căng", True, None),
        (False, None, True, None),
        (None, "Đuối", True, None),  # field absent: the feature is off
    ],
)
def test_the_box_folds_on_the_same_days_as_the_web(
    day: bool | None, mood: str | None, lighter: bool, kind: str | None
) -> None:
    assert quiet_kind(day, mood, lighter) == kind


def test_the_rule_and_the_texts_are_still_the_ones_of_the_web() -> None:
    rule = (WEB / "hooks" / "useDailyActionView.ts").read_text(encoding="utf-8")
    assert 'if (quietDay === true) return "day";' in rule
    assert (
        "if (quietDay === false && shownMood === LIGHTER_MOOD && lighterOffered) "
        'return "tired";' in rule
    )
    page = (WEB / "ui" / "ReadingContent.tsx").read_text(encoding="utf-8")
    text = dict(re.findall(r'export const (\w+) = "([^"]+)";', page))
    line = text["QUIET_DAY_LINE"]
    _, day = _folded("Rực", quiet_day=True)
    _, tired = _folded("Đuối", quiet_day=False, lighter_action=LIGHTER)
    assert day["action_box"] == f"{line} [{text['OPEN_QUIET_ACTION']}]"
    assert tired["action_box"] == f"{line} [{text['SHOW_LIGHTER_ACTION']}]"


def test_a_folded_day_has_no_action_and_nothing_to_keep() -> None:
    view, folded = _folded("Rực", quiet_day=True)
    assert (folded["action"], folded["experiment"], folded["weight"]) == (None, None, None)
    assert folded["folded_action"] == view["action"] == OWN["action"]


@pytest.mark.parametrize("extra", [{}, {"quiet_day": False}])
def test_an_open_day_is_left_exactly_as_it_was(extra: dict[str, Any]) -> None:
    view, same = _folded("Rực", **extra)
    assert same is view


@pytest.fixture(scope="module")
def person() -> dict[str, Any]:
    pool = json.loads(persona_sim.PERSONAS.read_text(encoding="utf-8"))["personas"]
    found: dict[str, Any] = pool[0]
    return found


def _rows(person: dict[str, Any], folder: Path, monkeypatch: pytest.MonkeyPatch) -> list[Any]:
    monkeypatch.setattr(persona_sim, "DAYS", 9)
    return persona_sim.run_persona(person, f"sqlite+aiosqlite:///{folder / 'p.db'}", {})


def test_the_run_folds_wednesdays_and_sundays_only_when_asked(
    person: dict[str, Any], tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    for name in ("off", "on"):
        (tmp_path / name).mkdir()
    monkeypatch.delenv("PERSONA_SIM_QUIET_DAYS", raising=False)
    off = _rows(person, tmp_path / "off", monkeypatch)
    monkeypatch.setenv("PERSONA_SIM_QUIET_DAYS", "1")
    monkeypatch.setattr(application, "quiet_copy_approved", quiet_copy_approved)
    persona_sim._treat_quiet_copy_as_approved()
    on = _rows(person, tmp_path / "on", monkeypatch)

    assert not any({"quiet_kind", "folded_action", "action_box"} & set(row) for row in off)
    assert all(row["action"] for row in off)
    calendar = [quiet_day(row["date"], date.fromisoformat(row["date"])) for row in on]
    assert [row.get("quiet_kind") == "day" for row in on] == calendar
    assert sum(calendar) >= 2
    for after in on:
        opened = persona_sim.open_box(after)
        assert opened["action"] and not {"quiet_kind", "folded_action", "action_box"} & set(opened)
        assert {**opened, "action": None} == {
            **{k: after[k] for k in opened},
            "action": None,
        }  # the box is the only difference between the two arms
        if "quiet_kind" in after:
            assert (after["action"], after["kept"]) == (None, False)
        else:
            assert after["action"]


def test_another_quiet_calendar_lives_in_the_simulation_only(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.domains.readings import quiet_day as calendar

    monkeypatch.delenv("PERSONA_SIM_QUIET_WEEKDAYS", raising=False)
    assert persona_sim.quiet_weekdays() is None
    monkeypatch.setenv("PERSONA_SIM_QUIET_WEEKDAYS", "2,4,6")
    days = persona_sim.quiet_weekdays()
    assert days is not None and days == frozenset({2, 4, 6})
    monkeypatch.setattr(calendar, "QUIET_WEEKDAYS", calendar.QUIET_WEEKDAYS)  # restored after
    persona_sim._use_quiet_weekdays(days)
    friday = date(2026, 11, 20)
    assert calendar.quiet_day(friday.isoformat(), friday) is True
    monkeypatch.setenv("PERSONA_SIM_QUIET_WEEKDAYS", "7")
    with pytest.raises(ValueError, match="0 to 6"):
        persona_sim.quiet_weekdays()
