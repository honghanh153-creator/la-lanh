"""C1-C6 checks and the frozen matrix manifest (contract §6, matrix §2-§3; #1114 AC2)."""

from __future__ import annotations

import json
from collections import Counter
from dataclasses import replace
from datetime import date, timedelta
from typing import cast
from uuid import UUID

from app.domains.readings.week_consistency import DayView, contradictions
from app.domains.readings.week_note import (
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
)
from scripts.week_matrix import (
    MANIFEST_PATH,
    MANIFEST_V1_PATH,
    NEXT_CATALOG_VERSION,
    SIGNS,
    _mutations,
    build_manifest,
    manifest_bytes,
    manifest_v1_bytes,
)

REF = "transit:saturn:square:sun"
START = date(2026, 12, 14)


def _week(*, claim_text: str = "Câu thử nghiệm.") -> WeekNote:
    factor = WeekFactor(REF, FactorKind.TRANSIT, WeekPrecision.EXACT, Tone.TENSE, 7)
    return WeekNote(
        week_start=START,
        week_end=START + timedelta(days=6),
        timezone="Asia/Ho_Chi_Minh",
        precision=WeekPrecision.EXACT,
        state=WeekState.READY,
        content=WeekContent("h", "s", (WeekClaim(REF, claim_text),)),
        factors=(factor,),
        versions=current_versions(),
        chart_snapshot_id=UUID(int=1),
        fallback_used=False,
    )


def _day(*factors: FactorKey) -> DayView:
    return DayView(
        note_date=START + timedelta(days=2),
        precision=WeekPrecision.EXACT,
        factors=frozenset(factors),
        versions=current_versions(),
    )


def test_a_consistent_pair_passes_every_class() -> None:
    day = _day(FactorKey(REF, FactorKind.TRANSIT, Tone.TENSE))
    assert contradictions(_week(), day, frozenset({REF})) == ()


def test_a_short_valid_day_factor_is_not_a_c1_contradiction() -> None:
    # Contract §6 C1 (fix-forward #1128): same kind and same precision, only shorter than a week.
    short = FactorKey("transit:venus:trine:moon", FactorKind.TRANSIT, Tone.EASY)
    day = _day(FactorKey(REF, FactorKind.TRANSIT, Tone.TENSE), short)
    assert contradictions(_week(), day, frozenset({REF, short.ref})) == ()


def test_each_class_is_caught_by_its_own_check() -> None:
    day = _day(FactorKey(REF, FactorKind.TRANSIT, Tone.TENSE))
    for name, (week, view) in _mutations(_week(), day).items():
        assert name in contradictions(week, view, frozenset({REF})), name


def test_c6_rejects_absolute_or_predictive_wording_and_empty_insufficient_claims() -> None:
    day = _day(FactorKey(REF, FactorKind.TRANSIT, Tone.TENSE))
    assert "C6" in contradictions(
        _week(claim_text="Chắc chắn sẽ có biến cố."), day, frozenset({REF})
    )
    insufficient = _week()
    insufficient = replace(insufficient, state=WeekState.INSUFFICIENT)
    assert "C6" in contradictions(insufficient, day, frozenset({REF}))


def test_the_committed_manifest_is_exactly_what_the_seed_produces() -> None:
    assert MANIFEST_PATH.read_bytes() == manifest_bytes()
    # v1 stays committed and byte-identical; v2 only adds reserves and version-change units.
    assert MANIFEST_V1_PATH.read_bytes() == manifest_v1_bytes()
    manifest = json.loads(MANIFEST_PATH.read_text())
    assert manifest["units"] == json.loads(MANIFEST_V1_PATH.read_text())["units"]
    reserves = manifest["reserves"]
    assert Counter(r["tier"] for r in reserves) == {"exact": 3, "approx": 3, "date_only": 6}
    assert not any(r["cusp"] or r["designed_insufficient"] for r in reserves)
    assert not {r["unit"] for r in reserves} & {u["unit"] for u in manifest["units"]}
    assert len(manifest["version_change_units"]) >= 2
    units = manifest["units"]
    assert len(units) == 40 and manifest["pairs"] == 200
    assert Counter(u["tier"] for u in units) == {"exact": 16, "approx": 12, "date_only": 12}
    for unit in units:
        offsets = unit["day_offsets"]
        assert len(set(offsets)) == 5 and 0 in offsets and 6 in offsets
        assert date.fromisoformat(unit["week_start"]).weekday() == 0
    # Coverage rules of matrix §2.2 that the manifest can state by itself.
    signs = Counter(u["sun_sign"] for u in units)
    assert all(signs[s] >= 3 for s in SIGNS)
    crossing = [
        u
        for u in units
        if date.fromisoformat(u["week_start"]).month
        != (date.fromisoformat(u["week_start"]) + timedelta(days=6)).month
    ]
    assert len(crossing) >= 4
    assert any(
        date.fromisoformat(u["week_start"]).year
        != (date.fromisoformat(u["week_start"]) + timedelta(days=6)).year
        for u in units
    )
    assert sum(1 for u in units if u["tier"] == "date_only" and u["cusp"]) >= 3
    assert sum(1 for u in units if u["designed_insufficient"]) >= 2
    assert build_manifest() == build_manifest()


def test_matrix_exit_status_does_not_count_insufficient_units_as_passing() -> None:
    """Matrix 4: insufficient pairs are listed apart and are never counted as passing."""

    from scripts import week_matrix

    report = week_matrix.run("test")
    ready_pairs = 5 * sum(row["ready"] for row in report["by_tier"].values())  # type: ignore[attr-defined]
    assert report["passing_pairs"] == ready_pairs - report["contradicting_pairs"]  # type: ignore[operator]
    assert report["evaluated_pairs"] == (
        report["passing_pairs"] + report["insufficient_pairs_not_counted"]  # type: ignore[operator]
    )
    checks = cast(dict[str, bool], report["checks"])
    assert report["all_checks_pass"] is all(checks.values())
    # The requirements the first version ignored are now part of the exit status.
    for name in (
        "passing_pairs_at_least_200",
        "undesigned_insufficient_rate_within_10_percent",
        "sky_event_units_at_least_6",
        "sky_event_non_exact_units_at_least_2",
        "version_change_units_at_least_2_all_ok",
    ):
        assert name in checks
    assert NEXT_CATALOG_VERSION != current_versions().week_catalog
