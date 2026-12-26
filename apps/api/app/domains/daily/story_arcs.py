"""3-Tier Living Story Arc engine for Daily 3.0 (pure, additive, zero PII).

Selects one continuous multi-day chapter ("mạch sống") for every Vietnam civil day so users
experience a coherent 4-phase arc (opening -> building -> peak -> integrating) instead of
disconnected daily fragments:

* **Tier 1 (``tier1_fast_transit``):** Personal fast transits (``days`` / ``weeks`` tiers, or
  multi-day non-Moon contacts in ``today`` with ``span_days >= 2``), capped at
  ``FAST_ARC_MAX_SCAN_DAYS = 30``.
* **Tier 2 (``tier2_trend_milestone``):** Outer/trend contacts near a pass or carrying a sky event
  (within ``TREND_MILESTONE_WINDOW_DAYS = 3`` days of a pass).
* **Tier 3 (``tier3_lunar_phase``):** 365/365 guaranteed ~7-day lunar quarter fallback using
  Sun-Moon elongation so every day—including Jyotish and quiet date-only days—belongs to an arc.

Fail-closed by construction (US-21 AC08): always calls ``select_daily_sky`` with
``allow_approximate_moon=False``, ``allow_approximate_houses=False``, and explicit 50h
``date_only_half_width_days`` when birthplace is unknown. Emits structured ``ArcMeta`` only
(no copy, no persistence, no logging, never embeds ``:orb:`` in any identifier).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from enum import StrEnum

from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import BodyName, CalculationConfig, NatalChart
from app.domains.astro.sky_events import DEFAULT_REFERENCE_TIME, MoonPhase, day_sky_events
from app.domains.birth.models import DATE_ONLY_UNKNOWN_PLACE_HALF_WIDTH_DAYS
from app.domains.daily.house_confidence import EXACT_TIME_ERROR_MINUTES, Birthplace
from app.domains.daily.sky_selection import (
    DAILY_TIMEZONE,
    TREND_SCAN_DAYS,
    ContactEligibility,
    DailySkySelection,
    DayContact,
    NatalDomains,
    TrendContact,
    contact_eligibility,
    daily_house_frame,
    natal_domains,
    rank_key,
    select_daily_sky,
)
from app.domains.daily.transit_episodes import (
    EpisodeSegment,
    TransitEpisode,
    trend_episode,
)

STORY_ARC_VERSION = "daily-story-arc-v1"
FAST_ARC_MAX_SCAN_DAYS = 30
TREND_MILESTONE_WINDOW_DAYS = 3
_LUNAR_QUARTER_DEG = 90.0
_LUNAR_QUARTER_SPAN_DAYS = 7
_LUNAR_ANCHOR_MAX_LOOKBACK_DAYS = 10
_MIN_TIER1_TODAY_SPAN_DAYS = 2.0


class ArcTier(StrEnum):
    TIER1_FAST_TRANSIT = "tier1_fast_transit"
    TIER2_TREND_MILESTONE = "tier2_trend_milestone"
    TIER3_LUNAR_PHASE = "tier3_lunar_phase"


class ArcPhase(StrEnum):
    OPENING = "opening"
    BUILDING = "building"
    PEAK = "peak"
    INTEGRATING = "integrating"


@dataclass(frozen=True, slots=True)
class ArcMeta:
    """Structured astronomical rhythm metadata (safe to surface separately from prose)."""

    version: str
    tier: ArcTier
    episode_key: str
    phase: ArcPhase
    day_index: int
    total_days: int
    pass_index: int | None = None
    pass_total: int | None = None
    contact_id: str | None = None
    lunar_phase: MoonPhase | None = None


@dataclass(frozen=True, slots=True)
class DailyStoryArc:
    """Selected living story arc and its backing fail-closed daily sky selection."""

    meta: ArcMeta
    contact: DayContact | None
    episode: TransitEpisode | None
    sky_selection: DailySkySelection


def _safe_domain_half_width(
    domains: NatalDomains, contact: DayContact
) -> float | None:
    point = contact.natal_body
    if point is BodyName.SOUTH_NODE and point not in domains:
        for node in (BodyName.TRUE_NODE, BodyName.MEAN_NODE):
            if node in domains:
                point = node
                break
    domain = domains.get(point)
    if domain is None:
        return None
    return (domain[1] - domain[0]) / 2.0


def _active_segment(episode: TransitEpisode, local_date: date) -> EpisodeSegment | None:
    for segment in episode.segments:
        if segment.start_date <= local_date <= segment.end_date:
            return segment
    return None


def _pass_counters(episode: TransitEpisode, local_date: date) -> tuple[int | None, int | None]:
    if not episode.pass_count:
        return None, None
    seen = episode.passes_through(local_date)
    return max(1, min(seen or 1, episode.pass_count)), episode.pass_count


def _tier1_phase(
    contact: DayContact,
    episode: TransitEpisode,
    segment: EpisodeSegment,
    local_date: date,
    day_index: int,
    total_days: int,
) -> ArcPhase:
    if (
        contact.exact_today
        or contact.closest_at is not None
        or any(item.date == local_date for item in episode.passes)
    ):
        return ArcPhase.PEAK
    if day_index == 1:
        return ArcPhase.OPENING
    has_upcoming_pass = any(
        local_date < item.date <= segment.end_date for item in episode.passes
    )
    if has_upcoming_pass or day_index <= total_days // 2:
        return ArcPhase.BUILDING
    return ArcPhase.INTEGRATING


def _select_tier1(
    engine: NatalChartEngine,
    chart: NatalChart,
    selection: DailySkySelection,
    domains: NatalDomains,
    local_date: date,
    *,
    birth_timezone: str | None,
) -> tuple[ArcMeta, DayContact, TransitEpisode] | None:
    multi_day_today = tuple(
        item
        for item in selection.today
        if item.transit_body is not BodyName.MOON
        and item.span_days is not None
        and item.span_days >= _MIN_TIER1_TODAY_SPAN_DAYS
    )
    candidates = (*selection.days, *selection.weeks, *multi_day_today)
    if not candidates:
        return None
    # Prefer personal natal targets (Sun..Mars), then standard rank_key.
    ordered = sorted(candidates, key=lambda item: (not item.preferred_natal, rank_key(item)))
    for contact in ordered:
        half_width = _safe_domain_half_width(domains, contact)
        if half_width is None or half_width >= contact.orb_limit:
            continue
        episode = trend_episode(
            engine,
            chart,
            contact,
            local_date,
            max_scan_days=FAST_ARC_MAX_SCAN_DAYS,
            domains=domains,
            birth_timezone=birth_timezone,
        )
        segment = _active_segment(episode, local_date)
        if segment is None:
            continue
        day_index = (local_date - segment.start_date).days + 1
        total_days = max(1, (segment.end_date - segment.start_date).days + 1)
        pass_index, pass_total = _pass_counters(episode, local_date)
        phase = _tier1_phase(contact, episode, segment, local_date, day_index, total_days)
        episode_key = episode.key or f"{contact.id}@{segment.start_date.isoformat()}"
        meta = ArcMeta(
            version=STORY_ARC_VERSION,
            tier=ArcTier.TIER1_FAST_TRANSIT,
            episode_key=episode_key,
            phase=phase,
            day_index=day_index,
            total_days=total_days,
            pass_index=pass_index,
            pass_total=pass_total,
            contact_id=contact.id,
        )
        return meta, contact, episode
    return None


def _tier2_phase(
    trend: TrendContact,
    episode: TransitEpisode,
    segment: EpisodeSegment,
    local_date: date,
) -> ArcPhase | None:
    contact = trend.contact
    if contact.exact_today or any(item.date == local_date for item in episode.passes):
        return ArcPhase.PEAK
    if episode.passes:
        nearest = min(episode.passes, key=lambda item: abs((item.date - local_date).days))
        delta = (local_date - nearest.date).days
        if abs(delta) <= TREND_MILESTONE_WINDOW_DAYS:
            return ArcPhase.BUILDING if delta < 0 else ArcPhase.INTEGRATING
    if contact.sky_event is not None:
        return ArcPhase.PEAK
    if local_date == segment.start_date:
        return ArcPhase.OPENING
    return None


def _select_tier2(
    selection: DailySkySelection,
    local_date: date,
) -> tuple[ArcMeta, DayContact, TransitEpisode] | None:
    for trend in selection.trend:
        episode = trend.episode
        if episode is None:
            continue
        segment = _active_segment(episode, local_date)
        if segment is None:
            continue
        phase = _tier2_phase(trend, episode, segment, local_date)
        if phase is None:
            continue
        contact = trend.contact
        day_index = (local_date - segment.start_date).days + 1
        total_days = max(1, (segment.end_date - segment.start_date).days + 1)
        pass_index, pass_total = _pass_counters(episode, local_date)
        episode_key = episode.key or f"{contact.id}@{segment.start_date.isoformat()}"
        meta = ArcMeta(
            version=STORY_ARC_VERSION,
            tier=ArcTier.TIER2_TREND_MILESTONE,
            episode_key=episode_key,
            phase=phase,
            day_index=day_index,
            total_days=total_days,
            pass_index=pass_index,
            pass_total=pass_total,
            contact_id=contact.id,
        )
        return meta, contact, episode
    return None


def _noon_elongation(
    engine: NatalChartEngine, local_date: date, config: CalculationConfig
) -> float:
    at = datetime.combine(local_date, DEFAULT_REFERENCE_TIME, tzinfo=DAILY_TIMEZONE)
    sun = engine.transiting_position(BodyName.SUN, at, config).longitude
    moon = engine.transiting_position(BodyName.MOON, at, config).longitude
    return (moon - sun) % 360.0


def _lunar_quarter_anchor(
    engine: NatalChartEngine,
    local_date: date,
    quarter_idx: int,
    config: CalculationConfig,
) -> date:
    anchor = local_date
    for back in range(1, _LUNAR_ANCHOR_MAX_LOOKBACK_DAYS + 1):
        candidate = local_date - timedelta(days=back)
        if int(_noon_elongation(engine, candidate, config) // _LUNAR_QUARTER_DEG) == quarter_idx:
            anchor = candidate
        else:
            break
    return anchor


def _select_tier3(engine: NatalChartEngine, local_date: date) -> ArcMeta:
    moon_phase_at = day_sky_events(engine, local_date).moon_phase
    elongation = moon_phase_at.elongation % 360.0
    quarter_idx = int(elongation // _LUNAR_QUARTER_DEG)
    offset = elongation % _LUNAR_QUARTER_DEG
    day_index = min(_LUNAR_QUARTER_SPAN_DAYS, int(offset / (_LUNAR_QUARTER_DEG / 7.0)) + 1)
    if offset < 22.5:
        phase = ArcPhase.OPENING
    elif offset < 45.0:
        phase = ArcPhase.BUILDING
    elif offset < 67.5:
        phase = ArcPhase.PEAK
    else:
        phase = ArcPhase.INTEGRATING
    anchor = _lunar_quarter_anchor(
        engine, local_date, quarter_idx, CalculationConfig.western_recommended()
    )
    return ArcMeta(
        version=STORY_ARC_VERSION,
        tier=ArcTier.TIER3_LUNAR_PHASE,
        episode_key=f"lunar:q{quarter_idx}@{anchor.isoformat()}",
        phase=phase,
        day_index=day_index,
        total_days=_LUNAR_QUARTER_SPAN_DAYS,
        lunar_phase=moon_phase_at.phase,
    )


def select_daily_story_arc(
    engine: NatalChartEngine,
    chart: NatalChart,
    local_date: date,
    *,
    birth_timezone: str | None = None,
    birthplace: Birthplace | None = None,
    exact_time_error_minutes: float = EXACT_TIME_ERROR_MINUTES,
    date_only_half_width_days: float = DATE_ONLY_UNKNOWN_PLACE_HALF_WIDTH_DAYS,
    trend_max_scan_days: int = TREND_SCAN_DAYS,
) -> DailyStoryArc:
    """Select the day's fail-closed 3-tier living story arc for ``chart`` on ``local_date``.

    Always disables approximate-time natal Moon and houses (US-21 AC08) and applies an explicit
    50h birth-date window when birthplace is unknown.
    """

    selection = select_daily_sky(
        engine,
        chart,
        local_date,
        birth_timezone=birth_timezone,
        birthplace=birthplace,
        exact_time_error_minutes=exact_time_error_minutes,
        max_scan_days=trend_max_scan_days,
        allow_approximate_moon=False,
        allow_approximate_houses=False,
        date_only_half_width_days=date_only_half_width_days,
    )
    eligibility = contact_eligibility(chart, birth_timezone=birth_timezone)
    houses = (
        daily_house_frame(
            engine,
            chart,
            birthplace,
            birth_timezone=birth_timezone,
            exact_time_error_minutes=exact_time_error_minutes,
        )
        if eligibility is ContactEligibility.EXACT_TIME
        else None
    )
    domains = natal_domains(
        engine,
        chart,
        birth_timezone=birth_timezone,
        houses=houses,
        allow_approximate_moon=False,
        date_only_half_width_days=date_only_half_width_days,
    )
    picked = _select_tier1(
        engine, chart, selection, domains, local_date, birth_timezone=birth_timezone
    )
    if picked is not None:
        meta, contact, episode = picked
        return DailyStoryArc(meta=meta, contact=contact, episode=episode, sky_selection=selection)

    milestone = _select_tier2(selection, local_date)
    if milestone is not None:
        meta, contact, episode = milestone
        return DailyStoryArc(meta=meta, contact=contact, episode=episode, sky_selection=selection)

    return DailyStoryArc(
        meta=_select_tier3(engine, local_date),
        contact=None,
        episode=None,
        sky_selection=selection,
    )


__all__ = [
    "FAST_ARC_MAX_SCAN_DAYS",
    "STORY_ARC_VERSION",
    "TREND_MILESTONE_WINDOW_DAYS",
    "ArcMeta",
    "ArcPhase",
    "ArcTier",
    "DailyStoryArc",
    "select_daily_story_arc",
]
