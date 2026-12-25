"""Week-versus-day contradiction checks C1-C6 (contract §6, matrix §3).

Pure functions over structured data (``factor_ref``, tone, precision, versions, dates), never over
sentence text, except the C6 ban on absolute or predictive words. One function per class, so a
result says which class failed, not just "failed".
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, timedelta

from app.domains.readings.week_note import (
    ChartResult,
    FactorKey,
    SkyReader,
    Tone,
    WeekNote,
    WeekPrecision,
    WeekState,
    WeekVersions,
    allowed_factor_kinds,
    current_versions,
    day_factor_keys,
    precision_of,
    week_days,
)

ABSOLUTE_OR_PREDICTIVE = ("chắc chắn", "nhất định", "định mệnh", "sẽ xảy ra", "chắc sẽ")


@dataclass(frozen=True, slots=True)
class DayView:
    """What the Note ngày of ``note_date`` may assert, from the one shared function."""

    note_date: date
    precision: WeekPrecision
    factors: frozenset[FactorKey]
    versions: WeekVersions
    shows_house_or_angle: bool = False


def day_view(
    result: ChartResult,
    day: date,
    sky: SkyReader,
    *,
    date_only_sky_from: date | None,
) -> DayView:
    return DayView(
        note_date=day,
        precision=precision_of(result),
        factors=day_factor_keys(result, day, sky, date_only_sky_from=date_only_sky_from),
        versions=current_versions(precision=precision_of(result)),
    )


def _c1(week: WeekNote, day: DayView, _universe: frozenset[str]) -> bool:
    """Day asserts a factor the week excluded for the confidence of the birth data."""

    allowed = allowed_factor_kinds(week.precision)
    return any(factor.kind not in allowed for factor in day.factors)


def _c2(week: WeekNote, day: DayView, _universe: frozenset[str]) -> bool:
    """Same factor, opposite tendency."""

    tones = {factor.ref: factor.tone for factor in day.factors}
    return any(
        factor.ref in tones
        and Tone.NEUTRAL not in (factor.tone, tones[factor.ref])
        and factor.tone is not tones[factor.ref]
        for factor in week.factors
    )


def _c3(week: WeekNote, day: DayView, _universe: frozenset[str]) -> bool:
    """Two certainty levels for one snapshot, or a house or angle claimed at date-only."""

    return week.precision is not day.precision or (
        day.precision is WeekPrecision.DATE_ONLY and day.shows_house_or_angle
    )


def _c4(week: WeekNote, day: DayView, _universe: frozenset[str]) -> bool:
    """Different engine, rules or knowledge versions without a recorded reason."""

    mine, theirs = week.versions, day.versions
    return (mine.rules, mine.knowledge, mine.renderer, mine.transit) != (
        theirs.rules,
        theirs.knowledge,
        theirs.renderer,
        theirs.transit,
    )


def _c5(week: WeekNote, day: DayView, _universe: frozenset[str]) -> bool:
    """Day outside the week, or a week that is not Monday to Sunday."""

    return (
        week.week_start.weekday() != 0
        or week.week_end != week.week_start + timedelta(days=6)
        or not (week.week_start <= day.note_date <= week.week_end)
    )


def _c6(week: WeekNote, _day: DayView, universe: frozenset[str]) -> bool:
    """A claim without a real factor, a sentence for an insufficient week, or absolute wording."""

    listed = {factor.ref for factor in week.factors}
    claims = week.content.claims if week.content else ()
    if (week.state is WeekState.READY) != (week.content is not None):
        return True
    if week.state is WeekState.INSUFFICIENT and (claims or week.factors):
        return True
    for claim in claims:
        if claim.factor_ref not in listed or claim.factor_ref not in universe:
            return True
        if any(word in claim.text.lower() for word in ABSOLUTE_OR_PREDICTIVE):
            return True
    return False


CHECKS: dict[str, Callable[[WeekNote, DayView, frozenset[str]], bool]] = {
    "C1": _c1,
    "C2": _c2,
    "C3": _c3,
    "C4": _c4,
    "C5": _c5,
    "C6": _c6,
}


def week_universe(
    result: ChartResult,
    week_start: date,
    sky: SkyReader,
    *,
    date_only_sky_from: date | None,
) -> frozenset[str]:
    """Every factor ref any day of the week may use: the only source a claim may cite."""

    return frozenset(
        factor.ref
        for day in week_days(week_start)
        for factor in day_factor_keys(result, day, sky, date_only_sky_from=date_only_sky_from)
    )


def contradictions(week: WeekNote, day: DayView, universe: frozenset[str]) -> tuple[str, ...]:
    """The classes that fail for this pair, in order; empty means no contradiction."""

    return tuple(name for name, check in CHECKS.items() if check(week, day, universe))
