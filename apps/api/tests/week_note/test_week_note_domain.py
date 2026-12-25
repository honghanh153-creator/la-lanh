"""Note Tuần domain (US-26 / #1114): week bounds, precision, durable factors, replay.

Pure rules run against a fake sky so the factor logic is tested by itself; the real engine and the
real route are exercised in ``test_week_note_api.py`` and the matrix run.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import replace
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
from app.domains.readings import week_copy
from app.domains.readings.week_note import (
    MAX_FACTORS,
    MIN_DAYS,
    FactorKind,
    SkyReader,
    WeekNote,
    WeekPrecision,
    WeekState,
    _claim_for,
    allowed_factor_kinds,
    build_week,
    day_factor_keys,
    durable_factors,
    local_date_of,
    precision_of,
    week_claim_kinds,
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
    def transit_to_natal(chart: NatalChart, instant: datetime) -> TransitToNatalSnapshot:
        return TransitToNatalSnapshot.model_construct(
            observed_at=instant,
            contacts=contacts_for(instant.date()),
            orb_policy_version="transit-orbs-v1",
            provenance=_engine().provenance,
            config=chart.config,
            config_hash=chart.config_hash,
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
    # The day of an exact chart may also use a natal placement (the Daily does, 1114 review).
    assert allowed_factor_kinds(WeekPrecision.EXACT) == {
        FactorKind.TRANSIT,
        FactorKind.NATAL_STABLE,
    }
    assert week_claim_kinds(WeekPrecision.EXACT) == {FactorKind.TRANSIT}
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


def test_the_week_names_the_planner_rules_its_daily_of_that_precision_runs_under() -> None:
    # Exact/approx Dailies are planned with a daily_selection (v3); a date-only Daily is served
    # under v2. The label follows the precision and never changes it (contract section 6, C4).
    sky = _fake_sky(lambda _day: (_contact("saturn", "square", "sun"),))
    exact = _build(_chart(), sky)
    approx = _build(_approx_chart(), sky)
    date_only = _build(_date_only(), sky, sky_from=date(2026, 1, 1))
    assert (exact.precision, approx.precision, date_only.precision) == (
        WeekPrecision.EXACT,
        WeekPrecision.APPROX,
        WeekPrecision.DATE_ONLY,
    )
    assert exact.versions.rules == "week-rules-v4+factor-planner-v3"
    assert approx.versions.rules == "week-rules-v4+factor-planner-v3"
    assert date_only.versions.rules == "week-rules-v4+factor-planner-v2"
    # Only the rules label differs between precisions.
    assert replace(date_only.versions, rules=exact.versions.rules) == exact.versions
    # An insufficient date-only week carries the same label.
    insufficient = _build(_date_only(), sky, sky_from=None)
    assert insufficient.state is WeekState.INSUFFICIENT
    assert insufficient.versions.rules == "week-rules-v4+factor-planner-v2"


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


def _snapshot(chart: NatalChart, *contacts: TransitToNatalContact) -> TransitToNatalSnapshot:
    return _fake_sky(lambda _day: contacts).transit_to_natal(
        chart, datetime(2026, 12, 14, 12, 0, tzinfo=UTC)
    )


def test_a_week_never_claims_a_contact_the_daily_cannot_use() -> None:
    """Negative control for contract 3.3 (1114 review r1): Saturn square natal Neptune lasts
    five days, but the Daily takes transit targets from the personal bodies only, so no Daily
    can use it. It was a weekly claim before eligibility came from the planner of the Daily."""

    saturn_neptune = _contact("saturn", "square", "neptune")
    first_five = set(week_days(WEEK)[:5])
    contacts = (saturn_neptune, _contact("saturn", "square", "sun"))
    sky = _fake_sky(lambda day: contacts if day in first_five else ())
    note = _build(_chart(), sky)
    assert [f.ref for f in note.factors] == ["transit:saturn:square:sun"]
    for day in week_days(WEEK):
        refs = {k.ref for k in day_factor_keys(_chart(), day, sky, date_only_sky_from=None)}
        assert "transit:saturn:square:neptune" not in refs
    only_outer = _fake_sky(lambda day: (saturn_neptune,) if day in first_five else ())
    assert _build(_chart(), only_outer).state is WeekState.INSUFFICIENT


def test_day_keys_follow_what_the_real_daily_planner_accepts() -> None:
    """Compare through the real Daily caller (ReadingPlanner.plan, DAILY_NOTE), not a copy."""

    from app.domains.readings.models import FactorSource, ReadingPurpose
    from app.domains.readings.planner import ReadingPlanner

    chart = _chart()
    weak = _contact("venus", "trine", "moon").model_copy(update={"orb": 7.5})
    contacts = (
        _contact("saturn", "square", "neptune"),
        _contact("pluto", "trine", "jupiter"),
        _contact("saturn", "square", "sun"),
        _contact("jupiter", "trine", "venus"),
        weak,
    )
    sky = _fake_sky(lambda _day: contacts)
    snapshot = _snapshot(chart, *contacts)
    keys = {k.ref for k in day_factor_keys(chart, WEEK, sky, date_only_sky_from=None)}
    transit_keys = {r for r in keys if r.startswith("transit:")}
    assert transit_keys == {"transit:saturn:square:sun", "transit:jupiter:trine:venus"}
    plan = ReadingPlanner().plan(
        chart,
        purpose=ReadingPurpose.DAILY_NOTE,
        transits=snapshot,
        editorial_seed=WEEK.isoformat(),
    )
    served = [f for f in plan.factors if f.source is FactorSource.TRANSIT]
    for factor in served:
        _, body, kind, _, natal = factor.id.split(":")[:5]
        assert f"transit:{body}:{kind}:{natal}" in transit_keys
    assert not any(":neptune:" in f.id or ":jupiter:natal:jupiter" in f.id for f in served)


def test_an_exact_time_day_may_use_natal_placements_without_a_c1_contradiction() -> None:
    from app.domains.readings.week_consistency import contradictions, day_view

    sky = _fake_sky(lambda _day: (_contact("saturn", "square", "sun"),))
    note = _build(_chart(), sky)
    view = day_view(_chart(), WEEK, sky, date_only_sky_from=None)
    assert any(k.kind is FactorKind.NATAL_STABLE for k in view.factors)
    universe = frozenset(k.ref for k in view.factors) | {f.ref for f in note.factors}
    assert "C1" not in contradictions(note, view, universe)
    # The week still speaks only of the sky's contacts; a placement is not a weekly claim.
    assert all(f.kind is FactorKind.TRANSIT for f in note.factors)


def _four_durable_contacts(
    unrenderable: str,
) -> Callable[[date], tuple[TransitToNatalContact, ...]]:
    """One contact that holds all seven days and three that hold five or six of them."""

    days = week_days(WEEK)
    held = {
        ("saturn", "square", "sun"): set(days[:6]),
        ("jupiter", "trine", "venus"): set(days[:5]),
        ("mars", "square", "moon"): set(days[:5]),
    }

    def contacts(day: date) -> tuple[TransitToNatalContact, ...]:
        out = [_contact(unrenderable, "opposition", "sun")]
        out.extend(_contact(*key) for key, on in held.items() if day in on)
        return tuple(out)

    return contacts


def test_a_factor_with_no_sentence_never_takes_a_place_from_one_that_has_a_sentence() -> None:
    # mean_node has no label in the week text, so its contact cannot be stated; it holds longest.
    # The cut to three happens after that is known, so the three renderable factors all stay.
    sky = _fake_sky(_four_durable_contacts("mean_node"))
    note = _build(_chart(), sky)
    assert note.state is WeekState.READY
    assert note.content is not None
    refs = [f.ref for f in note.factors]
    assert len(refs) == MAX_FACTORS
    assert "transit:mean_node:opposition:sun" not in refs
    assert [c.factor_ref for c in note.content.claims] == refs
    # nothing invented: every kept factor is one a day of the week can use, for 5+ days
    day_refs = [
        {k.ref for k in day_factor_keys(_chart(), d, sky, date_only_sky_from=None)}
        for d in week_days(WEEK)
    ]
    assert all(sum(ref in day for day in day_refs) >= MIN_DAYS for ref in refs)
    assert note.precision is WeekPrecision.EXACT and note.fallback_used is False


def test_the_north_node_has_a_label_so_its_long_contact_is_stated() -> None:
    # Since week-rules-v4 the week rotates through the durable factors, so the north node is not
    # always the one named first; what must hold is that it is a candidate and can be stated.
    sky = _fake_sky(_four_durable_contacts("true_node"))
    note = _build(_chart(), sky)
    assert note.state is WeekState.READY and note.content is not None
    assert len(note.factors) == MAX_FACTORS
    node = next(
        factor
        for factor in durable_factors(_chart(), WEEK, sky, date_only_sky_from=None)
        if factor.ref == "transit:true_node:opposition:sun"
    )
    assert node.days == 7
    claim = _claim_for(node)
    assert claim is not None
    assert "Nút Bắc" in claim.text


def test_the_fix_changed_the_rendered_week_so_its_versions_changed_and_replay_is_exact() -> None:
    # No week is stored or served (flag off, rebuilt every time), so there is no older snapshot to
    # replay; the version strings are what a later reader uses to tell the old rule from this one.
    sky = _fake_sky(_four_durable_contacts("true_node"))
    first = _build(_chart(), sky)
    again = _build(_chart(), sky)
    assert first == again
    assert first.versions.rules == "week-rules-v4+factor-planner-v3"
    assert first.versions.content == week_copy.content_version()
    assert first.versions.week_catalog == "week-catalog-v0-pending"
