"""The week against the Daily that is SERVED (#1114 AC2, gap "chưa so với Daily đang phục vụ").

``test_week_consistency.py`` and ``scripts.week_matrix`` compare a week with ``day_factor_keys``.
Here the same 200 ready pairs of the same frozen manifest (plus the same reserves) are compared
with what ``ReadingApplicationService.project(DAILY_NOTE)`` actually publishes, with the same
``contradictions()``. No threshold, class, predicate or manifest ID is changed.

``test_every_ready_pair_passes_against_the_served_daily`` is the acceptance statement. It is RED
on purpose while a real contradiction exists (below); it is not skipped, loosened or xfailed.
"""

from __future__ import annotations

import json
from dataclasses import replace
from datetime import date, timedelta
from uuid import UUID

import pytest

from app.domains.astro.models import TimePrecision
from app.domains.readings.models import ReadingPlan, ReadingPurpose
from app.domains.readings.planner import ReadingPlanner
from app.domains.readings.week_consistency import DayView, contradictions
from app.domains.readings.week_note import (
    WEEK_RULES_VERSION,
    FactorKey,
    FactorKind,
    Tone,
    WeekClaim,
    WeekContent,
    WeekFactor,
    WeekNote,
    WeekPrecision,
    WeekState,
    current_versions,
    planner_rules_of,
)
from scripts import week_matrix as reference_matrix
from scripts import week_matrix_served as served
from scripts.week_matrix import MANIFEST_PATH
from tests.readings.test_application import _date_only_snapshot
from tests.readings.test_daily_rotation import GUEST, OWNER_A

REF = "transit:saturn:square:sun"


@pytest.fixture(scope="module")
def report() -> dict[str, object]:
    return served.run("test")


def test_the_served_daily_comparison_covers_the_same_units_as_the_reference_matrix(
    report: dict[str, object],
) -> None:
    assert report["manifest_version"] == "week-matrix-v2"
    assert report["reference_matrix_all_checks_pass"] is True
    assert report["evaluated_pairs"] == 225
    assert report["ready_unit_pairs"] == 200
    assert report["insufficient_units_not_counted"] == ["U00", "U13", "U37", "U38", "U39"]
    # Every pair opened a real published Daily; none fell back to "no Daily".
    assert report["served_daily_available_pairs"] == 225
    assert report["served_daily_unavailable_pairs"] == 0


def test_the_served_daily_really_is_the_route_caller_output(report: dict[str, object]) -> None:
    # Served exact-time Dailies cite natal aspects and houses, and the date-only one its vibe:
    # facts the planner-only matrix never saw. If this were a re-description of the planner pool,
    # these counts would be zero.
    only = report["served_only_facts_by_kind"]
    assert isinstance(only, dict)
    assert only["natal_aspect"] > 0 and only["house_placement"] > 0 and only["date_only_vibe"] > 0
    by_tier = report["by_tier"]
    assert isinstance(by_tier, dict)
    assert by_tier["approx"]["with_served_only_facts"] == 0  # approx serves signs only (#626)


def test_no_class_but_c4_fails_against_the_served_daily(report: dict[str, object]) -> None:
    by_class = report["contradictions_by_class"]
    assert isinstance(by_class, dict)
    for name in ("C1", "C2", "C3", "C5", "C6"):
        assert by_class[name] == 0, name


def test_the_c4_findings_are_exactly_the_date_only_rules_version(
    report: dict[str, object],
) -> None:
    """Guard on the diagnosis: if a C4 pair ever returns, it must be a date-only day (the Daily
    served under ``factor-planner-v2``, no ``daily_selection``), never an exact or approx one.
    Passes trivially while none is left; the week names the planner rules by precision."""

    failures = report["failures"]
    assert isinstance(failures, list)
    manifest_tiers = json.loads(MANIFEST_PATH.read_text())
    tier = {u["unit"]: u["tier"] for u in manifest_tiers["units"]}
    tier.update({r["unit"]: r["tier"] for r in manifest_tiers["reserves"]})
    for failure in failures:
        assert failure["classes"] == ("C4",)
        assert tier[failure["unit"]] == "date_only"


def test_every_ready_pair_passes_against_the_served_daily(report: dict[str, object]) -> None:
    # The measure against the Daily the user is actually served (contract section 6). Do not skip
    # or loosen it.
    assert report["contradicting_pairs"] == 0, report["failures"][:3]  # type: ignore[index]
    assert report["ready_unit_pairs_passing_against_served_daily"] == 200


def test_the_report_states_the_renderer_comparison_and_counts_the_verbatim_c4_pairs(
    report: dict[str, object],
) -> None:
    """The two fields behind the C4 renderer decision (matrix 6.4, #1337), read from the report
    ``run`` really produces, so deleting either field from the report turns this red."""

    assert report["renderer_comparison"] == "base_version"
    # Comparing the whole renderer string would flag the pool fingerprint on served days: the
    # report keeps that number as information, so the choice stays visible. It is not a gate.
    verbatim = report["c4_pairs_if_renderer_compared_verbatim"]
    assert isinstance(verbatim, int) and verbatim > 0
    gates = report["exit_gates"]
    assert isinstance(gates, dict) and gates and all(gates.values())
    assert report["contradicting_pairs"] == 0


# ---------------------------------------------------------------- negative controls


def _week(precision: WeekPrecision = WeekPrecision.EXACT) -> WeekNote:
    factor = WeekFactor(REF, FactorKind.TRANSIT, precision, Tone.TENSE, 7)
    start = date(2026, 12, 14)
    return WeekNote(
        week_start=start,
        week_end=start + timedelta(days=6),
        timezone="Asia/Ho_Chi_Minh",
        precision=precision,
        state=WeekState.READY,
        content=WeekContent("h", "s", (WeekClaim(REF, "Câu thử nghiệm."),)),
        factors=(factor,),
        versions=current_versions(precision=precision),
        chart_snapshot_id=UUID(int=1),
        fallback_used=False,
    )


def _view(plan: ReadingPlan, week: WeekNote, *, renderer: str, houses: bool) -> DayView:
    return DayView(
        note_date=week.week_start,
        precision=week.precision,
        factors=frozenset({FactorKey(REF, FactorKind.SKY, Tone.TENSE)}),
        versions=replace(
            current_versions(),
            rules=f"{WEEK_RULES_VERSION}+{plan.rules_version}",
            knowledge=plan.knowledge_version,
            renderer=renderer,
        ),
        shows_house_or_angle=houses,
    )


def test_the_served_check_can_see_a_version_a_house_and_a_precision_mismatch() -> None:
    """The comparison is not blind: each doctored served view is caught by its class."""

    date_only = _date_only_snapshot(GUEST, OWNER_A).result
    plan = ReadingPlanner().plan(date_only, purpose=ReadingPurpose.DAILY_NOTE)
    assert plan.precision is not TimePrecision.EXACT
    universe = frozenset({REF})
    week = _week(WeekPrecision.DATE_ONLY)
    ok = _view(plan, week, renderer=current_versions().renderer, houses=False)
    # The week of this precision names the planner label this plan was served under.
    in_step = week
    assert contradictions(in_step, ok, universe) == ()
    # The old label (the week named v3 for every precision) is a different one: C4 is caught.
    stale = replace(
        week,
        versions=replace(
            week.versions, rules=f"{WEEK_RULES_VERSION}+{planner_rules_of(WeekPrecision.EXACT)}"
        ),
    )
    assert contradictions(stale, ok, universe) == ("C4",)
    # A house shown to a date-only reader (C3), and another version of the renderer (C4).
    assert "C3" in contradictions(
        in_step, _view(plan, week, renderer=current_versions().renderer, houses=True), universe
    )
    assert "C4" in contradictions(
        in_step, _view(plan, week, renderer="deterministic-vi-v0", houses=False), universe
    )
    # The served day at another precision than the week (C3).
    other = replace(ok, precision=WeekPrecision.EXACT)
    assert "C3" in contradictions(in_step, other, universe)


def test_the_renderer_pool_suffix_is_only_stripped_in_one_place() -> None:
    assert served.renderer_base("deterministic-vi-v12+daily-4b89f720+ax1") == "deterministic-vi-v12"
    assert served.renderer_base("deterministic-vi-v12") == "deterministic-vi-v12"


# ------------------------------------------------- the COMMAND's exit code (#1199, matrix 4)


def _served_unit(index: int, *, unavailable: int = 0, state: str = "ready") -> served.ServedUnit:
    unit = served.ServedUnit(unit=f"U{index:02d}", tier="exact", state=state)
    for offset in range(5):
        day = date(2026, 12, 14) + timedelta(days=offset)
        if offset < unavailable:
            pair = served.ServedPair(unit.unit, day, None, unavailable=True)
        else:
            pair = served.ServedPair(unit.unit, day, object())  # type: ignore[arg-type]
        unit.pairs.append(pair)
    return unit


class _NoEngine:
    def calculate_transit_to_natal(self) -> None: ...

    def transiting_positions(self) -> None: ...


def _command(
    monkeypatch: pytest.MonkeyPatch,
    units: list[served.ServedUnit],
    *,
    reference_ok: bool = True,
) -> tuple[int, dict[str, object]]:
    """Run the real ``main`` and ``run`` counting over synthetic served units (no chart engine)."""

    async def fake_unit(_engine: object, _sky: object, _unit: dict[str, object]) -> object:
        return units.pop(0)

    assert len(units) == len(json.loads(MANIFEST_PATH.read_text())["units"])
    monkeypatch.setattr(
        reference_matrix,
        "run",
        lambda _sha: {"all_checks_pass": reference_ok, "reserve_units_used": []},
    )
    monkeypatch.setattr(served, "NatalChartEngine", _NoEngine)
    monkeypatch.setattr(served, "SkyReader", lambda *_a, **_k: object())
    monkeypatch.setattr(served, "evaluate_unit", fake_unit)
    out: dict[str, object] = {}
    real_run = served.run

    def capture(sha: str) -> dict[str, object]:
        out.update(real_run(sha))
        return out

    monkeypatch.setattr(served, "run", capture)
    code = served.main(["--sha", "test"])
    return code, out


def _forty(**odd: dict[str, int | str]) -> list[served.ServedUnit]:
    """40 ready units x 5 pairs = the 200 pairs of matrix 4; ``odd`` overrides single units."""

    return [_served_unit(i, **odd.get(f"U{i:02d}", {})) for i in range(40)]  # type: ignore[arg-type]


def test_the_command_exits_zero_when_every_gate_holds(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    code, report = _command(monkeypatch, _forty())
    capsys.readouterr()
    assert report["ready_unit_pairs_passing_against_served_daily"] == 200
    assert report["contradicting_pairs"] == 0
    assert code == 0


def test_the_command_fails_when_fewer_than_200_ready_pairs_pass_with_zero_contradictions(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    # One more unit turns "insufficient": 195 ready pairs, nothing contradicts, but matrix 4 asks
    # for 200 that PASS. A green exit here is the #1199 finding.
    code, report = _command(monkeypatch, _forty(U39={"state": "insufficient"}))
    capsys.readouterr()
    assert report["contradicting_pairs"] == 0
    assert report["ready_unit_pairs_passing_against_served_daily"] == 195
    assert code != 0


def test_the_command_fails_when_the_reference_matrix_does_not_pass(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    code, report = _command(monkeypatch, _forty(), reference_ok=False)
    capsys.readouterr()
    assert report["reference_matrix_all_checks_pass"] is False
    assert report["contradicting_pairs"] == 0
    assert report["ready_unit_pairs_passing_against_served_daily"] == 200
    assert code != 0


def test_unavailable_pairs_are_not_counted_as_passing_and_fail_the_command(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    # One ready day has no published Daily: it was never checked, so it cannot pass.
    code, report = _command(monkeypatch, _forty(U05={"unavailable": 1}))
    capsys.readouterr()
    assert code != 0
    assert report["served_daily_unavailable_pairs"] == 1
    assert report["ready_unit_pairs"] == 200
    assert report["ready_unit_pairs_passing_against_served_daily"] == 199
    assert report["ready_unavailable_pairs"] == [{"unit": "U05", "day": "2026-12-14"}]


def test_a_contradiction_still_fails_the_command(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    units = _forty()
    units[3].failures.append({"unit": "U03", "day": "2026-12-14", "classes": ("C1",)})
    code, report = _command(monkeypatch, units)
    capsys.readouterr()
    assert report["ready_unit_pairs_passing_against_served_daily"] == 199
    assert code != 0


def test_an_unavailable_served_day_is_recorded_and_never_scored_as_a_pass(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import asyncio

    from app.domains.astro.engine import NatalChartEngine
    from app.domains.readings.week_note import SkyReader

    unit = next(u for u in json.loads(MANIFEST_PATH.read_text())["units"] if u["tier"] == "exact")
    engine = NatalChartEngine()
    sky = SkyReader(engine.calculate_transit_to_natal, engine.transiting_positions)

    async def nothing_served(_s: object, _r: object, _snap: object, day: date) -> served.ServedPair:
        return served.ServedPair(unit="", day=day, view=None, unavailable=True)

    monkeypatch.setattr(served, "served_daily", nothing_served)
    result = asyncio.run(served.evaluate_unit(engine, sky, unit))
    assert len(result.pairs) == 5
    assert all(p.view is None and p.unavailable for p in result.pairs)
    assert {p.unit for p in result.pairs} == {unit["unit"]}
