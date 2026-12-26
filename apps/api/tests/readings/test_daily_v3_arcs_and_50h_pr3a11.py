"""Tests for PR 3A1.1: 3-tier story arcs, 50h date-only planet domains, precision fix, cache."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from itertools import pairwise
from types import SimpleNamespace
from uuid import uuid4

import pytest

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import (
    BodyName,
    CalculationConfig,
    ChartInput,
    NatalChart,
    TimePrecision,
    Tradition,
)
from app.domains.birth.models import (
    DATE_ONLY_SAFE_BODIES,
    DATE_ONLY_UNKNOWN_PLACE_HALF_WIDTH_DAYS,
    BirthSnapshotRecord,
)
from app.domains.birth.service import BirthChartService, compute_date_only_planet_domains
from app.domains.daily.house_confidence import Birthplace
from app.domains.daily.sky_selection import (
    clear_public_sky_cache,
    public_sky_cache_size,
    select_daily_sky,
)
from app.domains.daily.story_arcs import (
    ArcTier,
    select_daily_story_arc,
)
from app.domains.readings.application import _public_mode_and_precision
from app.domains.readings.models import (
    ClaimSlot,
    ClaimSlotName,
    ClaimTemplateId,
    EvidenceClaim,
    PlanMode,
)
from app.infrastructure.crypto import AesGcmEnvelopeCipher, SecretHasher, StaticDataKeyProvider


@pytest.fixture(scope="module")
def engine() -> NatalChartEngine:
    return NatalChartEngine()


def _western_chart(
    engine: NatalChartEngine,
    utc_dt: datetime,
    *,
    precision: TimePrecision = TimePrecision.EXACT,
    lat: float = 21.0285,
    lon: float = 105.8542,
) -> NatalChart:
    chart = engine.calculate_chart(
        ChartInput(utc_datetime=utc_dt, latitude=lat, longitude=lon),
        CalculationConfig.western_recommended(),
    )
    return chart.model_copy(update={"time_precision": precision})


def _jyotish_chart(engine: NatalChartEngine, utc_dt: datetime) -> NatalChart:
    chart = engine.calculate_chart(
        ChartInput(utc_datetime=utc_dt, latitude=21.0285, longitude=105.8542),
        CalculationConfig.jyotish_recommended(),
    )
    return chart.model_copy(update={"time_precision": TimePrecision.EXACT})


def test_public_mode_and_precision_never_labels_unknown_as_exact() -> None:
    non_vibe_claim = EvidenceClaim(
        factor_ref="western:body:sun",
        template_id=ClaimTemplateId.PLANET_IN_SIGN,
        slots=(ClaimSlot(name=ClaimSlotName.BODY, value="sun"),),
        display_text="Mặt Trời ở Song Tử.",
    )
    mode, precision = _public_mode_and_precision((non_vibe_claim,), TimePrecision.UNKNOWN)
    assert mode is PlanMode.LIMITED
    assert precision is TimePrecision.UNKNOWN

    approx_mode, approx_precision = _public_mode_and_precision(
        (non_vibe_claim,), TimePrecision.APPROXIMATE
    )
    assert approx_mode is PlanMode.FULL_SYNTHESIS
    assert approx_precision is TimePrecision.APPROXIMATE

    exact_mode, exact_precision = _public_mode_and_precision(
        (non_vibe_claim,), TimePrecision.EXACT
    )
    assert exact_mode is PlanMode.FULL_SYNTHESIS
    assert exact_precision is TimePrecision.EXACT


def test_compute_date_only_planet_domains_50h_and_excludes_cusp(engine: NatalChartEngine) -> None:
    # 1995-03-20T05:00Z puts the Sun near the Pisces/Aries border over a ±25h (50h) window.
    cusp_chart = _western_chart(
        engine,
        datetime(1995, 3, 20, 5, 0, tzinfo=UTC),
        precision=TimePrecision.UNKNOWN,
    )
    result = compute_date_only_planet_domains(engine, cusp_chart, profile_id=uuid4())
    assert result.half_width_days == pytest.approx(25.0 / 24.0)
    assert set(result.domains) == set(DATE_ONLY_SAFE_BODIES)
    assert BodyName.MOON not in result.domains
    assert BodyName.TRUE_NODE not in result.domains
    assert BodyName.MEAN_NODE not in result.domains
    assert BodyName.CHIRON not in result.domains
    # Sun crosses 0° Aries across ±25h -> omitted from certain_signs, never guessed.
    assert BodyName.SUN not in result.certain_signs
    # Outer slow planets stay strictly inside one sign over ±25h.
    assert BodyName.SATURN in result.certain_signs
    assert BodyName.JUPITER in result.certain_signs


def test_birth_service_date_only_planet_domains_for_hides_birth_date(
    engine: NatalChartEngine,
) -> None:
    import asyncio

    guest_id = uuid4()
    profile_id = uuid4()
    cipher = AesGcmEnvelopeCipher(StaticDataKeyProvider(b"0" * 32))
    hasher = SecretHasher(b"1" * 32)
    encrypted_date = cipher.encrypt(b"1994-06-15", context=f"birth-date:{guest_id}".encode())
    record = BirthSnapshotRecord(
        id=uuid4(),
        guest_id=guest_id,
        profile_id=profile_id,
        input_hash=b"hash",
        birth_date_ciphertext=encrypted_date,
        result=SimpleNamespace(),  # type: ignore[arg-type]
        created_at=datetime(2026, 12, 26, tzinfo=UTC),
    )

    class _FakeRepo:
        async def find_current(self, gid: object) -> BirthSnapshotRecord | None:
            return record if gid == guest_id else None

    service = BirthChartService(_FakeRepo(), engine, cipher, hasher)  # type: ignore[arg-type]
    dto = asyncio.run(
        service.date_only_planet_domains_for(guest_id, CalculationConfig.western_recommended())
    )
    assert dto.profile_id == profile_id
    assert dto.half_width_days == pytest.approx(DATE_ONLY_UNKNOWN_PLACE_HALF_WIDTH_DAYS)
    assert set(dto.domains) == set(DATE_ONLY_SAFE_BODIES)
    assert not hasattr(dto, "birth_date")
    assert BodyName.SUN in dto.certain_signs
    assert BodyName.MOON not in dto.domains


def test_story_arc_fail_closed_for_approximate_and_date_only_and_jyotish(
    engine: NatalChartEngine,
) -> None:
    hanoi = Birthplace(latitude=21.0285, longitude=105.8542)
    # Daytime approximate midpoint: 08:00 local = 01:00 UTC.
    approx_chart = _western_chart(
        engine,
        datetime(1994, 6, 15, 1, 0, tzinfo=UTC),
        precision=TimePrecision.APPROXIMATE,
    )
    day = date(2026, 12, 26)
    approx_arc = select_daily_story_arc(
        engine,
        approx_chart,
        day,
        birth_timezone="Asia/Ho_Chi_Minh",
        birthplace=hanoi,
    )
    assert approx_arc.sky_selection.houses is None
    for contact in (
        *approx_arc.sky_selection.picks,
        *approx_arc.sky_selection.today,
        *approx_arc.sky_selection.days,
        *approx_arc.sky_selection.weeks,
    ):
        assert contact.natal_body is not BodyName.MOON
        assert contact.transit_house is None
        assert contact.natal_house is None
        assert ":orb:" not in contact.id
    assert ":orb:" not in approx_arc.meta.episode_key

    date_only_chart = _western_chart(
        engine,
        datetime(1994, 6, 15, 5, 0, tzinfo=UTC),
        precision=TimePrecision.UNKNOWN,
    )
    date_only_arc = select_daily_story_arc(engine, date_only_chart, day, birthplace=hanoi)
    assert date_only_arc.sky_selection.houses is None
    for contact in (
        *date_only_arc.sky_selection.picks,
        *date_only_arc.sky_selection.today,
        *date_only_arc.sky_selection.days,
        *date_only_arc.sky_selection.weeks,
    ):
        assert contact.natal_body not in {
            BodyName.MOON,
            BodyName.TRUE_NODE,
            BodyName.MEAN_NODE,
            BodyName.SOUTH_NODE,
            BodyName.CHIRON,
        }
        assert ":orb:" not in contact.id

    jyotish = _jyotish_chart(engine, datetime(1994, 6, 15, 5, 0, tzinfo=UTC))
    assert jyotish.config.tradition is Tradition.JYOTISH
    jyotish_arc = select_daily_story_arc(engine, jyotish, day)
    assert jyotish_arc.meta.tier is ArcTier.TIER3_LUNAR_PHASE
    assert jyotish_arc.contact is None
    assert jyotish_arc.meta.lunar_phase is not None


def test_story_arc_60_day_continuity_and_determinism(engine: NatalChartEngine) -> None:
    start_day = date(2026, 11, 1)
    charts = (
        _western_chart(engine, datetime(1994, 6, 15, 3, 30, tzinfo=UTC)),
        _western_chart(
            engine,
            datetime(1992, 9, 8, 1, 0, tzinfo=UTC),
            precision=TimePrecision.APPROXIMATE,
        ),
        _western_chart(
            engine,
            datetime(1990, 2, 14, 5, 0, tzinfo=UTC),
            precision=TimePrecision.UNKNOWN,
        ),
    )
    for chart in charts:
        arcs = [
            select_daily_story_arc(engine, chart, start_day + timedelta(days=offset))
            for offset in range(60)
        ]
        assert len(arcs) == 60
        for arc in arcs:
            assert arc.meta.day_index >= 1
            assert arc.meta.total_days >= 1
            assert ":orb:" not in arc.meta.episode_key
            if arc.meta.contact_id is not None:
                assert ":orb:" not in arc.meta.contact_id
        # Consecutive days sharing the same episode_key advance day_index monotonically.
        for prev, curr in pairwise(arcs):
            if prev.meta.episode_key == curr.meta.episode_key:
                assert curr.meta.day_index >= prev.meta.day_index
        # Deterministic repeat call on day 0.
        repeat = select_daily_story_arc(engine, chart, start_day)
        assert repeat.meta == arcs[0].meta


def test_public_sky_cache_reuses_entry_across_users_and_clears(engine: NatalChartEngine) -> None:
    clear_public_sky_cache()
    assert public_sky_cache_size() == 0
    day = date(2026, 12, 26)
    chart_a = _western_chart(engine, datetime(1994, 6, 15, 5, 0, tzinfo=UTC))
    chart_b = _western_chart(engine, datetime(1988, 1, 20, 12, 0, tzinfo=UTC))

    sel_a = select_daily_sky(engine, chart_a, day, include_trend_windows=False)
    assert public_sky_cache_size() == 1
    sel_b = select_daily_sky(engine, chart_b, day, include_trend_windows=False)
    assert public_sky_cache_size() == 1
    # Distinct users produce their own selections (no cross-user bleed).
    assert sel_a.picks != sel_b.picks or sel_a.today != sel_b.today

    clear_public_sky_cache()
    assert public_sky_cache_size() == 0
