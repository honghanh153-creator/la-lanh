"""Note Tuần domain (US-26 / #1114): week bounds, precision, durable factors, replay.

Pure rules run against a fake sky so the factor logic is tested by itself; the real engine and the
real route are exercised in ``test_week_note_api.py`` and the matrix run.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta
from functools import cache
from uuid import UUID

import pytest

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import (
    BodyName,
    ChartInput,
    DateOnlySunResult,
    NatalChart,
    TimePrecision,
    TransitPhase,
    TransitToNatalContact,
    TransitToNatalSnapshot,
    ZodiacSign,
)
from app.domains.readings.week_note import (
    MIN_DAYS,
    FactorKind,
    SkyReader,
    WeekNote,
    WeekPrecision,
    WeekState,
    allowed_factor_kinds,
    build_week,
    day_factor_keys,
    local_date_of,
    precision_of,
    week_days,
    week_index,
    week_seed,
    week_start_of,
)

OWNER = UUID(int=1)
OTHER = UUID(int=2)
SNAPSHOT = UUID(int=9)
KEY = b"k" * 32


@cache
def _engine() -> NatalChartEngine:
    return NatalChartEngine()


@cache
def _chart() -> NatalChart:
    return _engine().calculate_chart(
        ChartInput(
            utc_datetime=datetime(1990, 1, 1, 12, 0, tzinfo=UTC),
            latitude=10.8,
            longitude=106.7,
        )
    )


def _approx_chart() -> NatalChart:
    return _chart().model_copy(update={"time_precision": TimePrecision.APPROXIMATE})


def _date_only(sign: ZodiacSign = ZodiacSign.CAPRICORN) -> DateOnlySunResult:
    base = _engine().calculate_date_only_sun(date(1990, 1, 1))
    return base.model_copy(update={"status": "certain", "sign": sign})


def _contact(transit: str, kind: str, natal: str) -> TransitToNatalContact:
    return TransitToNatalContact(
        transit_body=BodyName(transit),
        natal_body=BodyName(natal),
        kind=kind,
        exact_angle=0.0,
        orb=0.5,
        phase=TransitPhase.APPROACHING,
    )


def _fake_sky(
    contacts_for: Callable[[date], tuple[TransitToNatalContact, ...]],
) -> SkyReader:
    def transit_to_natal(_chart: NatalChart, instant: datetime) -> TransitToNatalSnapshot:
        return TransitToNatalSnapshot.model_construct(
            observed_at=instant,
            contacts=contacts_for(instant.date()),
            orb_policy_version="transit-orbs-v1",
            provenance=_engine().provenance,
        )

    return SkyReader(transit_to_natal, _engine().transiting_positions)


WEEK = date(2026, 12, 14)  # a Monday


def _build(
    chart: NatalChart | DateOnlySunResult,
    sky: SkyReader,
    *,
    owner: UUID = OWNER,
    when: date = WEEK,
    sky_from: date | None = None,
) -> WeekNote:
    return build_week(
        chart,
        chart_snapshot_id=SNAPSHOT,
        owner_scope=owner,
        local_date=when,
        sky=sky,
        variety_key=KEY,
        date_only_sky_from=sky_from,
    )


def test_week_runs_monday_to_sunday_in_vietnam_time() -> None:
    # 17:00 UTC Sunday is 00:00 Monday in Ho Chi Minh City: it belongs to the new week.
    sunday_late = datetime(2026, 12, 20, 16, 59, 59, tzinfo=UTC)
    monday_early = datetime(2026, 12, 20, 17, 0, 0, tzinfo=UTC)
    assert week_start_of(local_date_of(sunday_late)) == date(2026, 12, 14)
    assert week_start_of(local_date_of(monday_early)) == date(2026, 12, 21)
    assert week_days(WEEK)[0].weekday() == 0 and week_days(WEEK)[-1].weekday() == 6
    with pytest.raises(ValueError):
        week_days(date(2026, 12, 15))
    with pytest.raises(ValueError):
        local_date_of(datetime(2026, 12, 20, 12, 0))


def test_week_that_crosses_the_new_year_keeps_one_week_start() -> None:
    for day in (date(2026, 12, 28), date(2027, 1, 3)):
        assert week_start_of(day) == date(2026, 12, 28)
    assert week_index(date(2026, 1, 5)) == 0
    assert week_index(date(2026, 12, 28)) == 51


def test_precision_maps_stored_labels_in_one_place() -> None:
    assert precision_of(_chart()) is WeekPrecision.EXACT
    assert precision_of(_approx_chart()) is WeekPrecision.APPROX
    assert (
        precision_of(_chart().model_copy(update={"time_precision": TimePrecision.UNKNOWN}))
        is WeekPrecision.DATE_ONLY
    )
    assert precision_of(_date_only()) is WeekPrecision.DATE_ONLY
    # No precision may use another precision's kind of factor.
    assert allowed_factor_kinds(WeekPrecision.EXACT) == {FactorKind.TRANSIT}
    assert allowed_factor_kinds(WeekPrecision.APPROX) == {FactorKind.NATAL_STABLE}
    assert allowed_factor_kinds(WeekPrecision.DATE_ONLY) == {FactorKind.SKY}


def test_a_factor_must_hold_most_of_the_week() -> None:
    days = week_days(WEEK)
    long_days = set(days[:MIN_DAYS])
    short_days = {days[2]}

    def contacts(day: date) -> tuple[TransitToNatalContact, ...]:
        out = []
        if day in long_days:
            out.append(_contact("saturn", "square", "sun"))
        if day in short_days:
            out.append(_contact("venus", "trine", "moon"))
        return tuple(out)

    sky = _fake_sky(contacts)
    note = _build(_chart(), sky)
    assert note.state is WeekState.READY
    assert [f.ref for f in note.factors] == ["transit:saturn:square:sun"]
    assert note.content is not None
    assert [c.factor_ref for c in note.content.claims] == ["transit:saturn:square:sun"]

    # A valid one-day factor is something the day may use even though the week leaves it out:
    # different time scale, not a contradiction (contract C1).
    assert any(
        k.ref == "transit:venus:trine:moon"
        for k in day_factor_keys(_chart(), days[2], sky, date_only_sky_from=None)
    )
    assert all(f.ref != "transit:venus:trine:moon" for f in note.factors)


def test_every_week_factor_is_one_a_day_of_that_week_could_use() -> None:
    days = week_days(WEEK)
    sky = _fake_sky(lambda _day: (_contact("jupiter", "trine", "venus"),))
    note = _build(_chart(), sky)
    assert note.factors
    day_refs = [
        {k.ref for k in day_factor_keys(_chart(), d, sky, date_only_sky_from=None)} for d in days
    ]
    for factor in note.factors:
        assert sum(factor.ref in refs for refs in day_refs) >= MIN_DAYS


def test_no_factor_means_insufficient_and_no_sentence() -> None:
    note = _build(_chart(), _fake_sky(lambda _day: ()))
    assert note.state is WeekState.INSUFFICIENT
    assert note.content is None and note.factors == ()
    assert note.precision is WeekPrecision.EXACT
    assert note.fallback_used is False


def test_approximate_time_uses_only_stable_placements_never_transits_or_moon() -> None:
    def must_not_run(_chart: NatalChart, _instant: datetime) -> TransitToNatalSnapshot:
        raise AssertionError("an approximate reading must not read transits")

    note = _build(_approx_chart(), SkyReader(must_not_run, _engine().transiting_positions))
    assert note.precision is WeekPrecision.APPROX
    assert note.factors
    assert all(f.kind is FactorKind.NATAL_STABLE for f in note.factors)
    assert all(":moon:" not in f.ref for f in note.factors)
    assert all(f.days == 7 for f in note.factors)


def test_date_only_never_reads_moon_house_or_angle_and_needs_a_certain_sign() -> None:
    sky = _fake_sky(lambda _day: ())
    ready = _build(_date_only(), sky, sky_from=date(2026, 1, 1))
    assert ready.precision is WeekPrecision.DATE_ONLY
    for factor in ready.factors:
        assert factor.kind is FactorKind.SKY
        assert ":moon:" not in factor.ref
        assert "house" not in factor.ref and "asc" not in factor.ref
    ambiguous = _date_only().model_copy(update={"status": "ambiguous", "sign": None})
    note = _build(ambiguous, sky, sky_from=date(2026, 1, 1))
    assert note.state is WeekState.INSUFFICIENT and note.content is None
    # The Daily reads the date-only sky only from a configured date; so does the week.
    unconfigured = _build(_date_only(), sky, sky_from=None)
    assert unconfigured.state is WeekState.INSUFFICIENT


def test_replay_returns_identical_text_and_refs() -> None:
    sky = _fake_sky(lambda _day: (_contact("saturn", "square", "sun"),))
    first = _build(_chart(), sky)
    again = _build(_chart(), sky)
    assert first == again
    # Any day of the week gives the same week.
    assert _build(_chart(), sky, when=date(2026, 12, 20)) == first


def test_replay_changes_with_snapshot_owner_or_week_only() -> None:
    sky = _fake_sky(
        lambda _day: tuple(
            _contact(b, "square", "sun")
            for b in ("saturn", "jupiter", "uranus", "neptune", "pluto")
        )
    )
    base = _build(_chart(), sky)
    other_week = _build(_chart(), sky, when=WEEK + timedelta(days=7))
    assert other_week.week_start == WEEK + timedelta(days=7)
    # Same owner and chart, a different week: the pick is seeded by the week index.
    assert {f.ref for f in base.factors} <= {
        f"transit:{b}:square:sun" for b in ("saturn", "jupiter", "uranus", "neptune", "pluto")
    }
    # The seed is a separate string for every owner and is not the Daily seed.
    assert week_seed(KEY, OWNER) != week_seed(KEY, OTHER)
    from app.domains.readings.daily_rotation import daily_variety_seed

    assert week_seed(KEY, OWNER) != daily_variety_seed(KEY, OWNER, "week-catalog-v0-pending")


def test_claims_only_cite_listed_factors_and_carry_no_personal_values() -> None:
    sky = _fake_sky(lambda _day: (_contact("saturn", "square", "sun"),))
    note = _build(_chart(), sky)
    assert note.content is not None
    listed = {f.ref for f in note.factors}
    assert {c.factor_ref for c in note.content.claims} == listed
    blob = repr(note)
    for forbidden in ("1990", "12:00", "10.8", "106.7"):
        assert forbidden not in blob
