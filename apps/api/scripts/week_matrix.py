"""Week-versus-day matrix (matrix doc §2-§4, #1114 AC2): manifest, checks and a machine report.

    uv run python -m scripts.week_matrix --write-manifest   # freeze the v2 manifest (v1 is kept)
    uv run python -m scripts.week_matrix --sha <HEAD>       # run on the real builders, print JSON

The manifest is deterministic from the fixed seed ``week-matrix-v1`` and is committed before the
first run; the runner refuses to run when the file differs from what the seed produces. Profiles
are synthetic (a birth date from the seed), never a real person's. Nothing here changes a
threshold or a class after seeing a result.

What a run does NOT cover is printed in the report under ``not_covered`` and must be copied into
the PR, not dropped.
"""

from __future__ import annotations

import argparse
import dataclasses
import json
import sys
from dataclasses import dataclass, replace
from datetime import UTC, date, datetime, time, timedelta
from hashlib import sha256
from pathlib import Path
from typing import Any, cast
from uuid import UUID
from zoneinfo import ZoneInfo

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import ChartInput, DateOnlySunResult, NatalChart, TimePrecision
from app.domains.readings.week_consistency import (
    DayView,
    contradictions,
    day_view,
    week_universe,
)
from app.domains.readings.week_note import (
    WEEK_TIMEZONE,
    FactorKey,
    FactorKind,
    SkyReader,
    Tone,
    WeekClaim,
    WeekContent,
    WeekNote,
    WeekPrecision,
    WeekState,
    build_week,
    current_versions,
    week_days,
)

SEED = "week-matrix-v1"
UNITS = 40
TIER_COUNTS = (("exact", 16), ("approx", 12), ("date_only", 12))
MANIFEST_V1_PATH = Path(__file__).parent / "fixtures" / "week_matrix_v1_manifest.json"
MANIFEST_PATH = Path(__file__).parent / "fixtures" / "week_matrix_v2_manifest.json"
# Reserves by tier (matrix 4): enough for every designed or undesigned insufficient unit.
RESERVE_COUNTS = (("exact", 3), ("approx", 3), ("date_only", 6))
# Two exact units are built twice, under two week_catalog_version values (matrix 2.2).
VERSION_CHANGE_UNITS = ("U00", "U01")
NEXT_CATALOG_VERSION = "week-catalog-v1-synthetic"
SKY_EVENT_MIN_UNITS = 6
SKY_EVENT_MIN_NON_EXACT = 2
MIN_PASSING_PAIRS = 200
MAX_UNDESIGNED_INSUFFICIENT_RATE = 0.10
# The Daily reads the date-only sky only from a configured date; the matrix turns it on from the
# start of 2026 so date-only units can have factors at all. Recorded in the report.
DATE_ONLY_SKY_FROM = date(2026, 1, 1)
VARIETY_KEY = b"week-matrix-variety-key-000000000"
# Tropical sign starts (month, day), Aries first.
SIGN_STARTS = (
    (3, 21),
    (4, 20),
    (5, 21),
    (6, 21),
    (7, 23),
    (8, 23),
    (9, 23),
    (10, 23),
    (11, 22),
    (12, 22),
    (1, 20),
    (2, 19),
)
SIGNS = (
    "aries",
    "taurus",
    "gemini",
    "cancer",
    "leo",
    "virgo",
    "libra",
    "scorpio",
    "sagittarius",
    "capricorn",
    "aquarius",
    "pisces",
)
PLACES = ((10.8231, 106.6297), (21.0285, 105.8542), (16.0544, 108.2022))
FIRST_WEEK = date(2026, 12, 14)
# Weeks that cross a month or the year, forced onto the first units of each tier.
CROSSING_WEEKS = (date(2026, 12, 28), date(2027, 3, 29), date(2027, 5, 31), date(2027, 8, 30))
CROSSING_UNITS = (0, 1, 16, 28)


def _h(*parts: object) -> int:
    return int.from_bytes(
        sha256("\x1f".join((SEED, *map(str, parts))).encode()).digest()[:8], "big"
    )


def _unit(
    index: int, tier: str, k: int, count: int, *, cusp: bool, designed: bool
) -> dict[str, Any]:
    sign_no = k % 12
    offset = 0 if cusp else 6 + _h(index, "offset") % 15
    month, day = SIGN_STARTS[sign_no]
    year = 1970 + _h(index, "year") % 30
    birth = date(year, month, day) + timedelta(days=offset)
    weeks = FIRST_WEEK + timedelta(days=7 * (_h(index, "week") % 52))
    if index in CROSSING_UNITS:
        weeks = CROSSING_WEEKS[CROSSING_UNITS.index(index)]
    middle = sorted({1 + _h(index, "mid", n) % 5 for n in range(40)}, key=lambda v: _h(index, v))[
        :3
    ]
    return {
        "unit": f"U{index:02d}",
        "tier": tier,
        "sun_sign": SIGNS[sign_no],
        "birth_date": birth.isoformat(),
        "birth_hour": _h(index, "hour") % 24,
        "place": _h(index, "place") % len(PLACES),
        "week_start": weeks.isoformat(),
        "day_offsets": sorted([0, 6, *middle]),
        "cusp": cusp,
        "designed_insufficient": designed,
    }


def build_units() -> list[dict[str, Any]]:
    """The 40 units of week-matrix-v1, byte for byte the same in every manifest version."""

    units: list[dict[str, Any]] = []
    index = 0
    for tier, count in TIER_COUNTS:
        for k in range(count):
            cusp = tier == "date_only" and k >= count - 3
            units.append(_unit(index, tier, k, count, cusp=cusp, designed=cusp and k >= count - 2))
            index += 1
    return units


def build_reserves() -> list[dict[str, Any]]:
    """Reserve units fixed in the manifest before any run (matrix 4): same tier as the unit
    they replace, in this order, never picked after seeing a result. None is a cusp unit."""

    reserves: list[dict[str, Any]] = []
    index = UNITS
    for tier, count in RESERVE_COUNTS:
        for k in range(count):
            reserves.append(_unit(index, tier, k + 3, count, cusp=False, designed=False))
            index += 1
    return reserves


def _manifest_v1() -> dict[str, object]:
    units = build_units()
    pairs = sum(len(cast(list[int], u["day_offsets"])) for u in units)
    return {"seed": SEED, "units": units, "pairs": pairs}


def build_manifest() -> dict[str, object]:
    """week-matrix-v2: the v1 units unchanged, plus predetermined reserves and the units that
    run through a week_catalog_version change. v1 stays committed beside it (matrix 2.4)."""

    manifest = _manifest_v1()
    manifest["manifest_version"] = "week-matrix-v2"
    manifest["reserves"] = build_reserves()
    manifest["version_change_units"] = list(VERSION_CHANGE_UNITS)
    return manifest


def manifest_bytes() -> bytes:
    return (json.dumps(build_manifest(), indent=1, sort_keys=True) + "\n").encode()


def manifest_v1_bytes() -> bytes:
    return (json.dumps(_manifest_v1(), indent=1, sort_keys=True) + "\n").encode()


@dataclass(frozen=True)
class Profile:
    unit: str
    tier: str
    chart: NatalChart | DateOnlySunResult
    owner: UUID
    week_start: date
    days: tuple[date, ...]


def _profile(engine: NatalChartEngine, unit: dict[str, object]) -> Profile:
    index = int(str(unit["unit"])[1:])
    birth = date.fromisoformat(str(unit["birth_date"]))
    tier = str(unit["tier"])
    chart: NatalChart | DateOnlySunResult
    if tier == "date_only":
        chart = engine.calculate_date_only_sun(birth)
    else:
        lat, lon = PLACES[int(unit["place"])]  # type: ignore[call-overload]
        local = datetime(birth.year, birth.month, birth.day, int(unit["birth_hour"]), 30)  # type: ignore[call-overload]
        utc = (local - timedelta(hours=7)).replace(tzinfo=UTC)
        chart = engine.calculate_chart(ChartInput(utc_datetime=utc, latitude=lat, longitude=lon))
        if tier == "approx":
            chart = chart.model_copy(update={"time_precision": TimePrecision.APPROXIMATE})
    start = date.fromisoformat(str(unit["week_start"]))
    return Profile(
        unit=str(unit["unit"]),
        tier=tier,
        chart=chart,
        owner=UUID(int=0x1000 + index),
        week_start=start,
        days=tuple(start + timedelta(days=o) for o in unit["day_offsets"]),  # type: ignore[attr-defined]
    )


def _mutations(week: WeekNote, day: DayView) -> dict[str, tuple[WeekNote, DayView]]:
    """Six pairs made wrong on purpose, one per class (matrix §2.3). Synthetic data only."""

    fake_ref = "transit:saturn:square:sun"
    base_week = replace(
        week,
        state=WeekState.READY,
        precision=WeekPrecision.EXACT,
        factors=(),
        content=None,
    )
    ok_week = _week_with(base_week, fake_ref, Tone.TENSE)
    ok_day = replace(
        day,
        precision=WeekPrecision.EXACT,
        factors=frozenset({FactorKey(fake_ref, FactorKind.TRANSIT, Tone.TENSE)}),
        versions=current_versions(),
        shows_house_or_angle=False,
        note_date=ok_week.week_start,
    )
    wrong_versions = replace(current_versions(), rules="other-rules")
    return {
        "C1": (
            ok_week,
            replace(
                ok_day,
                factors=frozenset({FactorKey("sky:venus:coop:leo", FactorKind.SKY, Tone.EASY)}),
            ),
        ),
        "C2": (
            ok_week,
            replace(
                ok_day, factors=frozenset({FactorKey(fake_ref, FactorKind.TRANSIT, Tone.EASY)})
            ),
        ),
        "C3": (ok_week, replace(ok_day, precision=WeekPrecision.DATE_ONLY)),
        "C4": (ok_week, replace(ok_day, versions=wrong_versions)),
        "C5": (ok_week, replace(ok_day, note_date=ok_week.week_start + timedelta(days=7))),
        "C6": (_week_with(base_week, "transit:pluto:trine:moon", Tone.EASY, listed=False), ok_day),
    }


def _week_with(base: WeekNote, ref: str, tone: Tone, *, listed: bool = True) -> WeekNote:
    from app.domains.readings.week_note import WeekFactor

    factor = WeekFactor(ref, FactorKind.TRANSIT, WeekPrecision.EXACT, tone, 7)
    claim = WeekClaim(factor_ref=ref, text="Câu thử nghiệm.")
    shown = (factor,) if listed else ()
    return replace(
        base,
        factors=shown,
        content=WeekContent(headline="h", summary="s", claims=(claim,)),
        state=WeekState.READY,
    )


def has_sky_event(sky: SkyReader, week_start: date) -> bool:
    """An ingress or a change of retrograde direction of a non-lunar body during the week, read
    from the engine's public positions at local noon of each day (matrix 2.2)."""

    zone = ZoneInfo(WEEK_TIMEZONE)
    previous: dict[str, tuple[str, bool]] = {}
    for day in week_days(week_start):
        for position in sky.positions(datetime.combine(day, time(12, 0), tzinfo=zone)):
            if position.body.value == "moon":
                continue
            now = (position.sign.value, position.retrograde)
            if previous.get(position.body.value, now) != now:
                return True
            previous[position.body.value] = now
    return False


@dataclass
class UnitResult:
    unit: str
    tier: str
    state: str
    designed_insufficient: bool
    pairs: int
    failed_pairs: list[dict[str, object]]
    per_class: dict[str, int]
    replay_mismatch: bool
    sky_event: bool
    version_change_ok: bool | None
    sample: tuple[WeekNote, DayView]


def _evaluate_unit(
    engine: NatalChartEngine, sky: SkyReader, unit: dict[str, object], *, versions: bool
) -> UnitResult:
    profile = _profile(engine, unit)
    kwargs = {
        "chart_snapshot_id": UUID(int=0x2000 + int(profile.unit[1:])),
        "owner_scope": profile.owner,
        "local_date": profile.week_start,
        "sky": sky,
        "variety_key": VARIETY_KEY,
        "date_only_sky_from": DATE_ONLY_SKY_FROM,
    }
    week = build_week(profile.chart, **kwargs)  # type: ignore[arg-type]
    mismatch = repr(build_week(profile.chart, **kwargs)) != repr(week)  # type: ignore[arg-type]
    universe = week_universe(
        profile.chart, profile.week_start, sky, date_only_sky_from=DATE_ONLY_SKY_FROM
    )
    per_class = {f"C{n}": 0 for n in range(1, 7)}
    failed: list[dict[str, object]] = []
    sample: tuple[WeekNote, DayView] | None = None
    for day in profile.days:
        view = day_view(profile.chart, day, sky, date_only_sky_from=DATE_ONLY_SKY_FROM)
        names = contradictions(week, view, universe)
        sample = sample or (week, view)
        for name in names:
            per_class[name] += 1
        if names:
            failed.append({"unit": profile.unit, "day": day.isoformat(), "classes": names})
    version_ok: bool | None = None
    if versions:
        # The same week built again under a new week_catalog_version: each version replays
        # identically, the factor set is the same, and the pair still passes C1-C6 (6.1).
        later = build_week(profile.chart, **kwargs, catalog_version=NEXT_CATALOG_VERSION)  # type: ignore[arg-type]
        again = build_week(profile.chart, **kwargs, catalog_version=NEXT_CATALOG_VERSION)  # type: ignore[arg-type]
        version_ok = (
            repr(later) == repr(again)
            and later.versions.week_catalog == NEXT_CATALOG_VERSION
            and week.versions.week_catalog != later.versions.week_catalog
            and {f.ref for f in later.factors} <= universe
            and all(
                not contradictions(
                    later,
                    day_view(profile.chart, d, sky, date_only_sky_from=DATE_ONLY_SKY_FROM),
                    universe,
                )
                for d in profile.days
            )
        )
    if sample is None:
        raise SystemExit("unit has no day")
    return UnitResult(
        unit=profile.unit,
        tier=profile.tier,
        state=week.state.value,
        designed_insufficient=bool(unit["designed_insufficient"]),
        pairs=len(profile.days),
        failed_pairs=failed,
        per_class=per_class,
        replay_mismatch=mismatch,
        sky_event=has_sky_event(sky, profile.week_start),
        version_change_ok=version_ok,
        sample=sample,
    )


def _manifest_structure(manifest: dict[str, Any]) -> dict[str, object]:
    """Coverage rules of matrix 2.2 that the manifest states by itself, checked on every run."""

    units = manifest["units"]
    starts = [date.fromisoformat(u["week_start"]) for u in units]
    signs = {sign: sum(1 for u in units if u["sun_sign"] == sign) for sign in SIGNS}
    crossing = [s for s in starts if s.month != (s + timedelta(days=6)).month]
    return {
        "signs_min_3_each": all(count >= 3 for count in signs.values()),
        "weeks_crossing_month_or_year": len(crossing),
        "crossing_year_week": any(s.year != (s + timedelta(days=6)).year for s in starts),
        "cusp_date_only_units": sum(1 for u in units if u["tier"] == "date_only" and u["cusp"]),
        "designed_insufficient_units": sum(1 for u in units if u["designed_insufficient"]),
        "ok": (
            all(count >= 3 for count in signs.values())
            and len(crossing) >= 4
            and any(s.year != (s + timedelta(days=6)).year for s in starts)
            and sum(1 for u in units if u["tier"] == "date_only" and u["cusp"]) >= 3
            and sum(1 for u in units if u["designed_insufficient"]) >= 2
        ),
    }


def run(sha: str) -> dict[str, object]:
    engine = NatalChartEngine()
    sky = SkyReader(engine.calculate_transit_to_natal, engine.transiting_positions)
    manifest = json.loads(MANIFEST_PATH.read_text())
    if (
        MANIFEST_PATH.read_bytes() != manifest_bytes()
        or MANIFEST_V1_PATH.read_bytes() != manifest_v1_bytes()
    ):
        raise SystemExit("manifest differs from the seed; bump the seed version, do not edit")
    version_units = set(manifest["version_change_units"])
    results: list[UnitResult] = []
    reserves_used: list[str] = []
    for unit in manifest["units"]:
        results.append(_evaluate_unit(engine, sky, unit, versions=unit["unit"] in version_units))
    # Reserves (matrix 4): each insufficient unit is replaced, in manifest order, by the next
    # reserve of its own tier, until none is left to replace or the reserves run out.
    pending = {
        tier: [r for r in manifest["reserves"] if r["tier"] == tier] for tier, _ in TIER_COUNTS
    }
    need = {
        tier: sum(1 for r in results if r.tier == tier and r.state == "insufficient")
        for tier, _ in TIER_COUNTS
    }
    for tier, _ in TIER_COUNTS:
        while need[tier] > 0 and pending[tier]:
            reserve = pending[tier].pop(0)
            result = _evaluate_unit(engine, sky, reserve, versions=False)
            results.append(result)
            reserves_used.append(result.unit)
            if result.state == "ready":
                need[tier] -= 1
    per_class = {f"C{n}": sum(r.per_class[f"C{n}"] for r in results) for n in range(1, 7)}
    failures = [f for r in results for f in r.failed_pairs]
    evaluated_pairs = sum(r.pairs for r in results)
    ready = [r for r in results if r.state == "ready"]
    insufficient = [r for r in results if r.state == "insufficient"]
    passing_pairs = sum(r.pairs - len(r.failed_pairs) for r in ready)
    by_tier: dict[str, dict[str, int]] = {}
    for r in results:
        row = by_tier.setdefault(r.tier, {"units": 0, "ready": 0, "insufficient": 0})
        row["units"] += 1
        row[r.state] += 1
    base = [r for r in results if r.unit not in reserves_used]
    undesigned = [r for r in base if not r.designed_insufficient]
    undesigned_insufficient = [r.unit for r in undesigned if r.state == "insufficient"]
    undesigned_rate = len(undesigned_insufficient) / len(undesigned)
    sky_event_units = [r for r in ready if r.sky_event]
    sky_event_non_exact = [r for r in sky_event_units if r.tier != "exact"]
    version_results = [r for r in results if r.version_change_ok is not None]
    structure = _manifest_structure(manifest)
    sample = results[0].sample
    caught = {}
    for name, (bad_week, bad_day) in _mutations(*sample).items():
        found = contradictions(bad_week, bad_day, frozenset({"transit:saturn:square:sun"}))
        caught[name] = name in found
    replay_mismatches = sum(1 for r in results if r.replay_mismatch)
    checks = {
        "passing_pairs_at_least_200": passing_pairs >= MIN_PASSING_PAIRS,
        "no_contradicting_pair": not failures,
        "all_six_negative_pairs_caught": all(caught.values()) and len(caught) == 6,
        "no_replay_mismatch": replay_mismatches == 0,
        "undesigned_insufficient_rate_within_10_percent": undesigned_rate
        <= MAX_UNDESIGNED_INSUFFICIENT_RATE,
        "sky_event_units_at_least_6": len(sky_event_units) >= SKY_EVENT_MIN_UNITS,
        "sky_event_non_exact_units_at_least_2": len(sky_event_non_exact) >= SKY_EVENT_MIN_NON_EXACT,
        "version_change_units_at_least_2_all_ok": len(version_results) >= 2
        and all(r.version_change_ok for r in version_results),
        "manifest_coverage": bool(structure["ok"]),
    }
    return {
        "sha": sha,
        "manifest_version": manifest["manifest_version"],
        "manifest_sha256": sha256(MANIFEST_PATH.read_bytes()).hexdigest(),
        "manifest_v1_sha256": sha256(MANIFEST_V1_PATH.read_bytes()).hexdigest(),
        "seed": SEED,
        "date_only_sky_from": DATE_ONLY_SKY_FROM.isoformat(),
        "versions": dataclasses.asdict(current_versions()),
        "units": len(manifest["units"]),
        "reserve_units_used": reserves_used,
        "evaluated_pairs": evaluated_pairs,
        "passing_pairs": passing_pairs,
        "insufficient_pairs_not_counted": sum(r.pairs for r in insufficient),
        "insufficient_units": [r.unit for r in insufficient],
        "contradictions_by_class": per_class,
        "contradicting_pairs": len(failures),
        "failures": failures,
        "negative_pairs_caught": caught,
        "replay_mismatched_units": replay_mismatches,
        "by_tier": by_tier,
        "undesigned_insufficient_units": undesigned_insufficient,
        "undesigned_insufficient_rate": round(undesigned_rate, 4),
        "sky_event_units": [r.unit for r in sky_event_units],
        "sky_event_non_exact_units": [r.unit for r in sky_event_non_exact],
        "version_change_units_checked": [r.unit for r in version_results],
        "manifest_structure": structure,
        "checks": checks,
        "all_checks_pass": all(checks.values()),
        "not_covered": [
            "variety_exception pairs: not modelled at factor level; 0 excluded, none counted",
            "eligibility comes from the planner methods the Daily plans with; the served Daily "
            "path (renderer, fallback, stored revisions) is not compared",
            "version change is one synthetic week_catalog_version string, "
            "not a real content release",
            "no statistical bound is claimed from these pairs (matrix 4)",
        ],
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--write-manifest", action="store_true")
    parser.add_argument("--sha", default="unknown")
    parser.add_argument("--out", type=Path)
    args = parser.parse_args(argv)
    if args.write_manifest:
        MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
        MANIFEST_PATH.write_bytes(manifest_bytes())
        print(f"wrote {MANIFEST_PATH}")
        return 0
    report = run(args.sha)
    text = json.dumps(report, indent=1, ensure_ascii=False)
    if args.out:
        args.out.write_text(text + "\n")
    print(text)
    ok = bool(report["all_checks_pass"])
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
