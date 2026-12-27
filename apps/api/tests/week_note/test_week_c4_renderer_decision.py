"""C4 against the served Daily compares the renderer by its BASE version (#1113, #1114 AC2).

Decision (Claude, on the owner's 19.12.2026 order; matrix 6.4): the Daily renderer string carries a
content-pool fingerprint ("+daily-<hash>", "+ax1") that the week's renderer does not have. That
suffix is not an engine version, so comparing the whole string would turn every one of the 225
pairs red without catching any real engine change. The base version is compared; a different base
is still C4. These tests keep the choice from drifting back or being widened silently (R17).
"""

from __future__ import annotations

from dataclasses import replace
from datetime import date
from pathlib import Path

import pytest

from app.domains.readings.models import ReadingPlan, ReadingPurpose
from app.domains.readings.planner import ReadingPlanner
from app.domains.readings.week_consistency import DayView, contradictions
from app.domains.readings.week_note import (
    WEEK_RULES_VERSION,
    WeekNote,
    WeekPrecision,
    current_versions,
)
from scripts import week_matrix_served as served
from tests.readings.test_application import _date_only_snapshot
from tests.readings.test_daily_rotation import GUEST, OWNER_A
from tests.week_note.test_week_served_daily import REF, _week

DOC = Path(__file__).resolve().parents[4] / "docs/foundation/la-lanh-week-day-consistency-matrix.md"
SUFFIXED = "+daily-4b89f720+ax1"


def _served_day(renderer: str, *, verbatim: bool) -> tuple[ReadingPlan, DayView]:
    chart = _date_only_snapshot(GUEST, OWNER_A).result
    plan = ReadingPlanner().plan(chart, purpose=ReadingPurpose.DAILY_NOTE)
    day = date(2026, 12, 14)
    view, _ = served.served_view(
        plan, frozenset(), chart, day, renderer, verbatim_renderer=verbatim
    )
    return plan, view


def _week_for(plan: ReadingPlan, precision: WeekPrecision = WeekPrecision.DATE_ONLY) -> WeekNote:
    week = _week(precision)
    return replace(
        week,
        versions=replace(
            week.versions,
            rules=f"{WEEK_RULES_VERSION}+{plan.rules_version}",
            knowledge=plan.knowledge_version,
        ),
    )


def test_a_served_renderer_that_only_adds_the_pool_fingerprint_is_not_c4() -> None:
    base = current_versions().renderer
    plan, view = _served_day(base + SUFFIXED, verbatim=False)
    week = _week_for(plan)
    assert view.versions.renderer == base
    assert "C4" not in contradictions(week, view, frozenset({REF}))


def test_a_served_renderer_with_another_base_version_is_still_c4() -> None:
    plan, view = _served_day("deterministic-vi-v0" + SUFFIXED, verbatim=False)
    week = _week_for(plan)
    assert "C4" in contradictions(week, view, frozenset({REF}))


def test_comparing_the_whole_string_would_flag_the_fingerprint() -> None:
    """The alternative is visible, not hidden: verbatim keeps the suffix, so it would be C4.
    The report field that counts these pairs is asserted in ``test_week_served_daily``."""

    base = current_versions().renderer
    plan, view = _served_day(base + SUFFIXED, verbatim=True)
    week = _week_for(plan)
    assert view.versions.renderer == base + SUFFIXED
    assert "C4" in contradictions(week, view, frozenset({REF}))


def test_negative_control_if_the_suffix_were_not_stripped_the_first_test_would_fail(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Prove the first test can fail: with ``renderer_base`` made the identity, the fingerprint
    alone raises C4 on the very pair that is clean above."""

    monkeypatch.setattr(served, "renderer_base", lambda version: version)
    base = current_versions().renderer
    plan, view = _served_day(base + SUFFIXED, verbatim=False)
    assert "C4" in contradictions(_week_for(plan), view, frozenset({REF}))


def test_the_renderer_comparison_constant_and_the_exit_gates() -> None:
    """The constant and the gate function only; the report fields built from them are asserted in
    ``test_week_served_daily`` against the report ``run`` produces."""

    assert served.RENDERER_COMPARISON == "base_version"
    gates = served.exit_gates(contradicting_pairs=0, passing_ready_pairs=200, reference_ok=True)
    assert all(gates.values())
    # The verbatim count stays an information field, never a gate (matrix 6.4).
    assert "verbatim" not in " ".join(gates)


def test_the_matrix_doc_states_the_decision_the_code_uses() -> None:
    text = DOC.read_text()
    assert "## 6.4 " in text
    section = text.split("## 6.4 ", 1)[1]
    assert "phiên bản gốc" in section and "renderer_base" in section
    assert "RENDERER_COMPARISON" in section
    # No week or day pair is excluded by the decision: a different base is still C4.
    assert "khác phiên bản gốc vẫn là c4" in section.lower()
