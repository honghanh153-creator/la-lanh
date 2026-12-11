"""Week-versus-day matrix (matrix doc §2-§4, #1114 AC2): manifest, checks and a machine report.

    uv run python -m scripts.week_matrix --write-manifest   # freeze the 40-unit manifest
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
from datetime import UTC, date, datetime, timedelta
from hashlib import sha256
from pathlib import Path
from typing import cast
from uuid import UUID

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import ChartInput, DateOnlySunResult, NatalChart, TimePrecision
from app.domains.readings.week_consistency import (
    DayView,
    contradictions,
    day_view,
    week_universe,
)
from app.domains.readings.week_note import (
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
)

SEED = "week-matrix-v1"
UNITS = 40
TIER_COUNTS = (("exact", 16), ("approx", 12), ("date_only", 12))
MANIFEST_PATH = Path(__file__).parent / "fixtures" / "week_matrix_v1_manifest.json"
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


def build_manifest() -> dict[str, object]:
    units: list[dict[str, object]] = []
    index = 0
    for tier, count in TIER_COUNTS:
        for k in range(count):
            sign_no = k % 12
            cusp = tier == "date_only" and k >= count - 3
            offset = 0 if cusp else 6 + _h(index, "offset") % 15
            month, day = SIGN_STARTS[sign_no]
            year = 1970 + _h(index, "year") % 30
            birth = date(year, month, day) + timedelta(days=offset)
            weeks = FIRST_WEEK + timedelta(days=7 * (_h(index, "week") % 52))
            if index in CROSSING_UNITS:
                weeks = CROSSING_WEEKS[CROSSING_UNITS.index(index)]
            middle = sorted(
                {1 + _h(index, "mid", n) % 5 for n in range(40)}, key=lambda v: _h(index, v)
            )[:3]
            units.append(
                {
                    "unit": f"U{index:02d}",
                    "tier": tier,
                    "sun_sign": SIGNS[sign_no],
                    "birth_date": birth.isoformat(),
                    "birth_hour": _h(index, "hour") % 24,
                    "place": _h(index, "place") % len(PLACES),
                    "week_start": weeks.isoformat(),
                    "day_offsets": sorted([0, 6, *middle]),
                    "cusp": cusp,
                    "designed_insufficient": cusp and k >= count - 2,
                }
            )
            index += 1
    pairs = sum(len(cast(list[int], u["day_offsets"])) for u in units)
    return {"seed": SEED, "units": units, "pairs": pairs}


def manifest_bytes() -> bytes:
    return (json.dumps(build_manifest(), indent=1, sort_keys=True) + "\n").encode()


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


def run(sha: str) -> dict[str, object]:
    engine = NatalChartEngine()
    sky = SkyReader(engine.calculate_transit_to_natal, engine.transiting_positions)
    manifest = json.loads(MANIFEST_PATH.read_text())
    if MANIFEST_PATH.read_bytes() != manifest_bytes():
        raise SystemExit("manifest differs from the seed; bump the seed version, do not edit")
    pairs = 0
    failures: list[dict[str, object]] = []
    per_class = {f"C{n}": 0 for n in range(1, 7)}
    states = {"ready": 0, "insufficient": 0}
    insufficient_units: list[str] = []
    by_tier: dict[str, dict[str, int]] = {}
    replay_mismatches = 0
    sample_week: tuple[WeekNote, DayView] | None = None
    for unit in manifest["units"]:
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
        if repr(build_week(profile.chart, **kwargs)) != repr(week):  # type: ignore[arg-type]
            replay_mismatches += 1
        states[week.state.value] += 1
        tier_row = by_tier.setdefault(profile.tier, {"units": 0, "ready": 0, "insufficient": 0})
        tier_row["units"] += 1
        tier_row[week.state.value] += 1
        if week.state is WeekState.INSUFFICIENT:
            insufficient_units.append(profile.unit)
        universe = week_universe(
            profile.chart, profile.week_start, sky, date_only_sky_from=DATE_ONLY_SKY_FROM
        )
        for day in profile.days:
            view = day_view(profile.chart, day, sky, date_only_sky_from=DATE_ONLY_SKY_FROM)
            failed = contradictions(week, view, universe)
            pairs += 1
            if sample_week is None:
                sample_week = (week, view)
            for name in failed:
                per_class[name] += 1
            if failed:
                failures.append({"unit": profile.unit, "day": day.isoformat(), "classes": failed})
    if sample_week is None:
        raise SystemExit("manifest has no pair")
    caught = {}
    for name, (bad_week, bad_day) in _mutations(*sample_week).items():
        found = contradictions(bad_week, bad_day, frozenset({"transit:saturn:square:sun"}))
        caught[name] = name in found
    return {
        "sha": sha,
        "manifest_sha256": sha256(MANIFEST_PATH.read_bytes()).hexdigest(),
        "seed": SEED,
        "date_only_sky_from": DATE_ONLY_SKY_FROM.isoformat(),
        "versions": dataclasses.asdict(current_versions()),
        "units": len(manifest["units"]),
        "positive_pairs": pairs,
        "contradictions_by_class": per_class,
        "contradicting_pairs": len(failures),
        "failures": failures,
        "negative_pairs_caught": caught,
        "negative_pairs_all_caught": all(caught.values()) and len(caught) == 6,
        "replay_mismatched_units": replay_mismatches,
        "states": states,
        "by_tier": by_tier,
        "insufficient_units": insufficient_units,
        "excluded_pairs_variety_exception": 0,
        "not_covered": [
            "variety_exception pairs: not modelled at factor level, so 0 excluded, none counted",
            "pairs use the shared factor function; the served Daily does not call it yet",
            "sky-event weeks (ingress, retrograde; >=6 units): not picked from the astro events",
            "two units across a week_catalog_version or content_version change: not run",
            "no statistical bound is claimed from these pairs (matrix §4)",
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
    ok = (
        report["positive_pairs"] == 200
        and report["contradicting_pairs"] == 0
        and report["negative_pairs_all_caught"]
        and report["replay_mismatched_units"] == 0
    )
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
