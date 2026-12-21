"""Quiet days of the Daily note (US-03 section 26, AC-QUIET-01 to 03, 08, 11).

The calendar rule is written from the acceptance criteria, not from the implementation: two days in
seven, never next to each other, at least one in every four days, and a function of the editorial
seed and the date only.
"""

from __future__ import annotations

import inspect
from datetime import date, timedelta
from itertools import pairwise
from typing import Any

import pytest

from app.config import Settings
from app.domains.readings.models import ReadingContentProjection
from app.domains.readings.quiet_day import quiet_day

ORIGIN = "http://127.0.0.1:5173"
FIRST_DAY = date(2026, 12, 1)
# 366 days that cross a leap day (2028) are covered by the second range.
YEAR = [FIRST_DAY + timedelta(days=offset) for offset in range(365)]
LEAP_YEAR = [date(2027, 12, 20) + timedelta(days=offset) for offset in range(400)]


def _flags(days: list[date]) -> list[bool]:
    return [quiet_day(day.isoformat(), day) for day in days]


@pytest.mark.parametrize("days", [YEAR, LEAP_YEAR])
def test_two_quiet_days_in_every_seven_never_next_to_each_other(days: list[date]) -> None:
    flags = _flags(days)
    for start in range(len(days) - 6):
        assert sum(flags[start : start + 7]) == 2, days[start]
    assert not any(a and b for a, b in pairwise(flags))


@pytest.mark.parametrize("days", [YEAR, LEAP_YEAR])
def test_every_four_days_in_a_row_hold_a_quiet_day(days: list[date]) -> None:
    flags = _flags(days)
    for start in range(len(days) - 3):
        assert any(flags[start : start + 4]), days[start]


def test_the_quiet_days_are_wednesday_and_sunday() -> None:
    assert [day.strftime("%A") for day in YEAR[:7] if quiet_day(day.isoformat(), day)] == [
        "Wednesday",
        "Sunday",
    ]


def test_the_rule_takes_exactly_the_editorial_seed_and_the_date() -> None:
    """AC-QUIET-01: no other input, so nothing about the person can reach it."""

    parameters = inspect.signature(quiet_day).parameters
    assert list(parameters) == ["editorial_seed", "local_date"]
    assert all(p.kind is inspect.Parameter.POSITIONAL_OR_KEYWORD for p in parameters.values())


def test_the_same_inputs_always_give_the_same_answer() -> None:
    for day in YEAR:
        answers = {quiet_day(day.isoformat(), day) for _ in range(3)}
        assert len(answers) == 1


def test_a_seed_that_is_not_a_date_falls_back_to_the_local_date() -> None:
    sunday, monday = date(2026, 12, 20), date(2026, 12, 21)
    assert quiet_day("not-a-date", sunday) is True
    assert quiet_day("not-a-date", monday) is False


def test_the_module_reads_nothing_about_the_person() -> None:
    """AC-QUIET-01: the code names no profile, chart, mood or session, and imports only the date."""

    import ast

    import app.domains.readings.quiet_day as module

    tree = ast.parse(inspect.getsource(module))
    imported = [
        (node.module, [alias.name for alias in node.names])
        for node in ast.walk(tree)
        if isinstance(node, ast.ImportFrom)
    ] + [
        (alias.name, [])
        for node in ast.walk(tree)
        if isinstance(node, ast.Import)
        for alias in node.names
    ]
    assert imported == [("__future__", ["annotations"]), ("datetime", ["date"])]
    names = {node.id for node in ast.walk(tree) if isinstance(node, ast.Name)} | {
        node.attr for node in ast.walk(tree) if isinstance(node, ast.Attribute)
    }
    for word in ("profile", "mood", "guest", "chart", "session", "history"):
        assert not any(word in name.lower() for name in names), word


def test_the_flag_is_part_of_the_reading_contract_and_off_by_default() -> None:
    assert "quiet_day" in ReadingContentProjection.model_fields
    assert ReadingContentProjection.model_fields["quiet_day"].default is None
    assert Settings().daily_quiet_days is False


def _loose(**fields: Any) -> dict[str, Any]:
    return fields


def test_the_money_note_never_carries_the_quiet_day_flag() -> None:
    """US-03 section 26 with section 25: the money note is a plain note of its own, never folded."""

    from app.domains.readings.models import (
        ReadingContentProjection,
        ReadingProjection,
        ReadingSectionsProjection,
    )
    from app.domains.readings.money_lens import overlay_money
    from app.domains.readings.money_lens_copy import MoneyCopy

    sections = ReadingSectionsProjection.model_construct(**_loose(micro_action="a"))
    active = ReadingContentProjection.model_construct(**_loose(sections=sections, quiet_day=True))
    projection = ReadingProjection.model_construct(**_loose(active=active, available_update=None))
    copy = MoneyCopy(label="", note="n", light="l", action="a")
    assert overlay_money(projection, copy).active.quiet_day is None
