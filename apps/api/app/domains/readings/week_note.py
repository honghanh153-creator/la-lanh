"""Note Tuần (US-26, #1114): one deterministic reading for the current week.

Nothing here is stored. A week is rebuilt from the same inputs every time (owner scope, week start,
chart snapshot, versions), so a replay after a restart or a cache miss returns the same text and
the same ``factor_ref`` values and no new personal data, table or erasure path exists
(contract §3.2 option "dựng lại tất định"; plan comment on #1114).

One place answers "which factors may day D use": ``day_factor_keys``. The week takes the factors
that hold on at least ``MIN_DAYS`` of its seven days, so the week never claims a factor a day
cannot see. A day may still use a short factor the week leaves out; that is a different time
scale, not a contradiction (contract §3.3, C1).

All sentences below are placeholders. They are pending copy (``week-catalog-v0-pending``): the
route stays switched off for real users until the copy is approved.
"""

from __future__ import annotations

import hmac
from asyncio import to_thread
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from enum import StrEnum
from hashlib import sha256
from uuid import UUID
from zoneinfo import ZoneInfo

from app.domains.astro.aspects import TRANSIT_ORB_VERSION
from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import (
    BodyName,
    BodyPosition,
    DateOnlySunResult,
    NatalChart,
    TimePrecision,
    Tradition,
    TransitToNatalSnapshot,
)
from app.domains.birth.models import BirthSnapshotRecord
from app.domains.readings import week_copy
from app.domains.readings.application import DAILY_OBSERVED_HOUR_UTC, MVP_TIMEZONE
from app.domains.readings.date_only_sky import local_day_sky_contacts
from app.domains.readings.knowledge import ASPECTS as ASPECT_MEANINGS
from app.domains.readings.knowledge import PLANETS as PLANET_MEANINGS
from app.domains.readings.models import INTERPRETATION_KNOWLEDGE_VERSION, DerivedFactor
from app.domains.readings.planner import (
    DAILY_PLANNER_RULES_VERSION,
    PLANNER_RULES_VERSION,
    ReadingPlanner,
)
from app.domains.readings.renderers import DETERMINISTIC_RENDERER_VERSION

WEEK_TIMEZONE = "Asia/Ho_Chi_Minh"
WEEK_RULES_VERSION = "week-rules-v4"
WEEK_CONTENT_VERSION = "week-content-v1-pending"
WEEK_CATALOG_VERSION = "week-catalog-v0-pending"
# Epoch of ``week_index`` (contract §2): the first Monday of 2026.
WEEK_INDEX_EPOCH = date(2026, 1, 5)
# A factor is "durable" for the week when it holds on at least this many of the seven days.
MIN_DAYS = 5
MAX_FACTORS = 3
_PLANNER = ReadingPlanner()
_BODY_LABEL = {
    BodyName.SUN: "Mặt Trời",
    BodyName.MOON: "Mặt Trăng",
    BodyName.MERCURY: "Sao Thủy",
    BodyName.VENUS: "Sao Kim",
    BodyName.MARS: "Sao Hỏa",
    BodyName.JUPITER: "Sao Mộc",
    BodyName.SATURN: "Sao Thổ",
    BodyName.URANUS: "Thiên Vương",
    BodyName.NEPTUNE: "Hải Vương",
    BodyName.PLUTO: "Diêm Vương",
    BodyName.CHIRON: "Chiron",
    # The label the Daily knowledge already uses (``knowledge.BODY_LABELS``); not new copy.
    BodyName.TRUE_NODE: "Nút Bắc",
}


class WeekPrecision(StrEnum):
    EXACT = "exact"
    APPROX = "approx"
    DATE_ONLY = "date_only"


class WeekState(StrEnum):
    READY = "ready"
    INSUFFICIENT = "insufficient"


class FactorKind(StrEnum):
    TRANSIT = "transit"
    NATAL_STABLE = "natal_stable"
    SKY = "sky"


class Tone(StrEnum):
    EASY = "easy"
    TENSE = "tense"
    NEUTRAL = "neutral"


ChartResult = NatalChart | DateOnlySunResult


@dataclass(frozen=True, slots=True)
class FactorKey:
    """A factor as structured data: the unit the week and the day must agree on."""

    ref: str
    kind: FactorKind
    tone: Tone


@dataclass(frozen=True, slots=True)
class WeekFactor:
    ref: str
    kind: FactorKind
    precision: WeekPrecision
    tone: Tone
    days: int


@dataclass(frozen=True, slots=True)
class WeekClaim:
    factor_ref: str
    text: str


@dataclass(frozen=True, slots=True)
class WeekContent:
    headline: str
    summary: str
    claims: tuple[WeekClaim, ...]


@dataclass(frozen=True, slots=True)
class WeekVersions:
    rules: str
    knowledge: str
    renderer: str
    content: str
    week_catalog: str
    transit: str


@dataclass(frozen=True, slots=True)
class WeekNote:
    week_start: date
    week_end: date
    timezone: str
    precision: WeekPrecision
    state: WeekState
    content: WeekContent | None
    factors: tuple[WeekFactor, ...]
    versions: WeekVersions
    chart_snapshot_id: UUID
    fallback_used: bool


class WeekNoteUnavailable(Exception):
    """The sky could not be calculated; nothing is invented in its place."""


def planner_rules_of(precision: WeekPrecision) -> str:
    """The planner rules the Daily of this precision is planned under, so the week names the same.

    Exact and approx Daily notes are planned with a ``daily_selection`` (``factor-planner-v3``).
    A date-only Daily has none and is served under ``factor-planner-v2``, and the week's date-only
    factors are those same whole-sign sky contacts; naming v3 there would claim rules the date-only
    Daily does not run under (contract section 6, C4). Precision is never changed by this."""

    if precision is WeekPrecision.DATE_ONLY:
        return PLANNER_RULES_VERSION
    return DAILY_PLANNER_RULES_VERSION


def current_versions(
    week_catalog: str = WEEK_CATALOG_VERSION,
    precision: WeekPrecision = WeekPrecision.EXACT,
    content: str | None = None,
) -> WeekVersions:
    """``content`` is the version of the lines a week was built from; without it the version of
    the registry as it reads now."""

    return WeekVersions(
        rules=f"{WEEK_RULES_VERSION}+{planner_rules_of(precision)}",
        knowledge=INTERPRETATION_KNOWLEDGE_VERSION,
        renderer=DETERMINISTIC_RENDERER_VERSION,
        content=content if content is not None else week_copy.content_version(),
        week_catalog=week_catalog,
        transit=TRANSIT_ORB_VERSION,
    )


def local_date_of(instant: datetime) -> date:
    if instant.tzinfo is None or instant.utcoffset() is None:
        raise ValueError("instant must be timezone-aware")
    return instant.astimezone(ZoneInfo(WEEK_TIMEZONE)).date()


def week_start_of(local_date: date) -> date:
    return local_date - timedelta(days=local_date.weekday())


def week_days(week_start: date) -> tuple[date, ...]:
    if week_start.weekday() != 0:
        raise ValueError("a week starts on Monday")
    return tuple(week_start + timedelta(days=offset) for offset in range(7))


def week_index(week_start: date) -> int:
    return (week_start - WEEK_INDEX_EPOCH).days // 7


def precision_of(result: ChartResult) -> WeekPrecision:
    """The one mapping from stored precision to the Note Tuần label (contract §4.1)."""

    if isinstance(result, DateOnlySunResult):
        return WeekPrecision.DATE_ONLY
    if result.time_precision is TimePrecision.EXACT:
        return WeekPrecision.EXACT
    if result.time_precision is TimePrecision.APPROXIMATE:
        return WeekPrecision.APPROX
    return WeekPrecision.DATE_ONLY


def allowed_factor_kinds(precision: WeekPrecision) -> frozenset[FactorKind]:
    """Which kinds of factor a Note ngay of this precision may use (the Daily's own kinds)."""

    return {
        WeekPrecision.EXACT: frozenset({FactorKind.TRANSIT, FactorKind.NATAL_STABLE}),
        WeekPrecision.APPROX: frozenset({FactorKind.NATAL_STABLE}),
        WeekPrecision.DATE_ONLY: frozenset({FactorKind.SKY}),
    }[precision]


def week_claim_kinds(precision: WeekPrecision) -> frozenset[FactorKind]:
    """Kinds the week chooses to state: a subset of what the day may use. An exact-time week
    speaks of the sky's contacts; placements that hold all week are not a weekly claim."""

    if precision is WeekPrecision.EXACT:
        return frozenset({FactorKind.TRANSIT})
    return allowed_factor_kinds(precision)


def _tone_of_aspect(kind: str) -> Tone:
    if kind in {"trine", "sextile", "coop"}:
        return Tone.EASY
    if kind in {"square", "opposition", "tense"}:
        return Tone.TENSE
    return Tone.NEUTRAL


class SkyReader:
    """The two public-sky calls the week needs; kept apart so tests can pass their own."""

    def __init__(
        self,
        transit_to_natal: Callable[[NatalChart, datetime], TransitToNatalSnapshot],
        positions: Callable[[datetime], tuple[BodyPosition, ...]],
    ) -> None:
        self.transit_to_natal = transit_to_natal
        self.positions = positions


def _natal_key(factor: DerivedFactor) -> FactorKey:
    return FactorKey(
        ref=f"natal:{factor.subjects[0]}:{factor.id.rsplit(':', 1)[1]}",
        kind=FactorKind.NATAL_STABLE,
        tone=Tone.NEUTRAL,
    )


def _transit_key(factor: DerivedFactor) -> FactorKey:
    # Daily id: transit:<body>:<kind>:natal:<body>:orb:<orb>:phase:<phase>; the week drops
    # orb and phase, which change by the day.
    _, transit, kind, _, natal = factor.id.split(":")[:5]
    return FactorKey(
        ref=f"transit:{transit}:{kind}:{natal}", kind=FactorKind.TRANSIT, tone=_tone_of_aspect(kind)
    )


def day_factor_keys(
    result: ChartResult,
    day: date,
    sky: SkyReader,
    *,
    date_only_sky_from: date | None,
) -> frozenset[FactorKey]:
    """Every factor a Note ngay of ``day`` may use for this chart (the single answer, 3.4).

    Eligibility is the Daily's own: the transit pool and the placements come from the
    ``ReadingPlanner`` that serves the Daily, and the date-only sky from the same
    ``local_day_sky_contacts`` call. Nothing is re-decided here. The instant is the one the
    Daily reads (``DAILY_OBSERVED_HOUR_UTC`` on the local date)."""

    precision = precision_of(result)
    if isinstance(result, NatalChart):
        if precision is WeekPrecision.EXACT:
            instant = datetime.combine(day, time(hour=DAILY_OBSERVED_HOUR_UTC), tzinfo=UTC)
            transits = (
                sky.transit_to_natal(result, instant)
                if result.config.tradition is Tradition.WESTERN
                else None
            )
            return frozenset(
                {
                    *(_transit_key(f) for f in _PLANNER.daily_transit_pool(result, transits)),
                    *(_natal_key(f) for f in _PLANNER.daily_natal_placements(result)),
                }
            )
        if precision is WeekPrecision.APPROX:
            return frozenset(_natal_key(f) for f in _PLANNER.daily_natal_placements(result))
        return frozenset()
    # date_only: a certain Sun sign and the public whole-sign sky, on days the Daily reads it
    if (
        result.status != "certain"
        or result.sign is None
        or date_only_sky_from is None
        or day < date_only_sky_from
    ):
        return frozenset()
    sign = result.sign.value
    return frozenset(
        FactorKey(
            ref=f"sky:{body}:{kind}:{sign}",
            kind=FactorKind.SKY,
            tone=_tone_of_aspect(kind),
        )
        for body, kind in (
            code.split(":")
            for code in local_day_sky_contacts(sign, day, sky.positions, ZoneInfo(MVP_TIMEZONE))
        )
    )


def durable_factors(
    result: ChartResult,
    week_start: date,
    sky: SkyReader,
    *,
    date_only_sky_from: date | None,
) -> tuple[WeekFactor, ...]:
    """Factors that hold on at least ``MIN_DAYS`` days of the week, strongest first."""

    precision = precision_of(result)
    counts: dict[str, int] = {}
    keys: dict[str, FactorKey] = {}
    for day in week_days(week_start):
        for key in day_factor_keys(result, day, sky, date_only_sky_from=date_only_sky_from):
            counts[key.ref] = counts.get(key.ref, 0) + 1
            keys[key.ref] = key
    allowed = week_claim_kinds(precision)
    return tuple(
        WeekFactor(
            ref=ref,
            kind=keys[ref].kind,
            precision=precision,
            tone=keys[ref].tone,
            days=days,
        )
        for ref, days in sorted(counts.items())
        if days >= MIN_DAYS and keys[ref].kind in allowed
    )


def week_seed(key: bytes, owner_scope: UUID, catalog_version: str = WEEK_CATALOG_VERSION) -> str:
    """Selection-only seed, a separate string from the Daily seed (contract §3.4)."""

    message = b"\x1f".join((owner_scope.bytes, b"week", catalog_version.encode()))
    return hmac.new(key, message, sha256).hexdigest()[:32]


def select_factors(
    candidates: tuple[WeekFactor, ...], seed: str, week_start: date
) -> tuple[WeekFactor, ...]:
    """Up to MAX_FACTORS durable factors, rotating through the candidates week by week.

    Every candidate already holds at least MIN_DAYS days, so each is fair to name. With more than
    MAX_FACTORS of them, the week takes the next MAX_FACTORS in a fixed order, starting from a
    point set by the owner's seed and moving MAX_FACTORS places each week: two weeks in a row
    name different factors whenever there are at least twice MAX_FACTORS candidates, and the
    same inputs always give the same weeks (week-rules-v4). Within the pick, longest-holding
    first, ties broken by the seed and the week."""

    def order(factor: WeekFactor) -> tuple[int, str]:
        tie = sha256(f"{seed}\x1f{week_index(week_start)}\x1f{factor.ref}".encode()).hexdigest()
        return (-factor.days, tie)

    if len(candidates) <= MAX_FACTORS:
        return tuple(sorted(candidates, key=order))
    ring = sorted(candidates, key=lambda factor: factor.ref)
    offset = int(sha256(f"{seed}\x1frotation".encode()).hexdigest()[:8], 16)
    first = (offset + week_index(week_start) * MAX_FACTORS) % len(ring)
    picked = [ring[(first + step) % len(ring)] for step in range(MAX_FACTORS)]
    return tuple(sorted(picked, key=order))


def _label(body: str) -> str | None:
    try:
        return _BODY_LABEL[BodyName(body)]
    except (KeyError, ValueError):
        return None


def _registry_claim(factor: WeekFactor, lines: Mapping[str, str]) -> WeekClaim | None:
    """The approved registry sentence(s) for this factor, or None while any is not approved."""

    parts = factor.ref.split(":")
    tone = factor.tone.value
    if factor.kind is FactorKind.TRANSIT and len(parts) == 4:
        first_id, second_id = week_copy.transit_ids(parts[1], tone, parts[3])
        first, second = lines.get(first_id), lines.get(second_id)
        if first is None or second is None:
            return None
        return WeekClaim(factor_ref=factor.ref, text=f"{first} {second}")
    if factor.kind is FactorKind.NATAL_STABLE and len(parts) == 3:
        text = lines.get(week_copy.stable_id(parts[1]))
    elif factor.kind is FactorKind.SKY and len(parts) == 4:
        text = lines.get(week_copy.sky_id(parts[1], tone))
    else:
        return None
    return WeekClaim(factor_ref=factor.ref, text=text) if text else None


def _claim_for(factor: WeekFactor, lines: Mapping[str, str] | None = None) -> WeekClaim | None:
    """The approved registry sentence when there is one, else a pending placeholder sentence
    built from the existing knowledge tables only. ``lines`` is the approved registry set; None
    means "none approved" here, so a caller that does not pass it keeps the placeholder."""

    if lines and (claim := _registry_claim(factor, lines)) is not None:
        return claim
    return _placeholder_claim(factor)


def _placeholder_claim(factor: WeekFactor) -> WeekClaim | None:
    """A pending placeholder sentence built from the existing knowledge tables only."""

    parts = factor.ref.split(":")
    if factor.kind is FactorKind.TRANSIT and len(parts) == 4:
        transit, natal = _label(parts[1]), _label(parts[3])
        t_meaning, n_meaning = PLANET_MEANINGS.get(parts[1]), PLANET_MEANINGS.get(parts[3])
        aspect = ASPECT_MEANINGS.get(parts[2])
        if not (transit and natal and t_meaning and n_meaning and aspect):
            return None
        text = (
            f"Tuần này {transit} và {natal} {aspect.bridge}: nhu cầu {n_meaning.drive} "
            f"đang gặp lực muốn {t_meaning.drive}."
        )
    elif factor.kind is FactorKind.NATAL_STABLE and len(parts) == 3:
        body, meaning = _label(parts[1]), PLANET_MEANINGS.get(parts[1])
        if not (body and meaning):
            return None
        text = f"Điều bền trong cả tuần là {body} của bạn: bạn cần {meaning.drive}."
    elif factor.kind is FactorKind.SKY and len(parts) == 4:
        body, meaning = _label(parts[1]), PLANET_MEANINGS.get(parts[1])
        if not (body and meaning):
            return None
        text = f"Cả tuần {body} cùng nhịp với cung Mặt Trời của bạn, hướng về {meaning.drive}."
    else:
        return None
    return WeekClaim(factor_ref=factor.ref, text=text)


def _headline_group(factors: tuple[WeekFactor, ...]) -> str:
    """easy / tense / mixed from the contact tones; steady when the week names only placements."""

    if all(factor.kind is FactorKind.NATAL_STABLE for factor in factors):
        return "steady"
    tones = {factor.tone for factor in factors}
    if Tone.EASY in tones and Tone.TENSE not in tones:
        return "easy"
    if Tone.TENSE in tones and Tone.EASY not in tones:
        return "tense"
    return "mixed"


def render(
    factors: tuple[WeekFactor, ...],
    lines: Mapping[str, str] | None = None,
    variant: int = 0,
) -> WeekContent | None:
    """Every claim carries a factor; no factor, no sentence. Registry sentences are used where
    Codex has approved them; the rest keep the placeholder frames (``lines`` None or empty)."""

    approved = lines or {}
    claims = tuple(
        claim for factor in factors if (claim := _claim_for(factor, approved)) is not None
    )
    if not claims:
        return None
    headline = "Hướng cho tuần này"
    summary = "Bản đọc tuần này dựa trên các yếu tố bền cả tuần trong lá số của bạn."
    if approved:
        options = week_copy.headline_ids(approved, _headline_group(factors))
        if options:
            headline = approved[options[variant % len(options)]]
        served_summary = approved.get(week_copy.summary_id(factors[0].precision.value))
        if served_summary:
            summary = served_summary
    return WeekContent(headline=headline, summary=summary, claims=claims)


def build_week(
    result: ChartResult,
    *,
    chart_snapshot_id: UUID,
    owner_scope: UUID,
    local_date: date,
    sky: SkyReader,
    variety_key: bytes,
    date_only_sky_from: date | None,
    catalog_version: str = WEEK_CATALOG_VERSION,
) -> WeekNote:
    """Pure and synchronous: the whole Note Tuần from its identity tuple (contract §3.1)."""

    start = week_start_of(local_date)
    lines = week_copy.approved_week_lines()
    # A factor with no sentence is dropped BEFORE the cut to MAX_FACTORS, so it never takes the
    # place of a lower-ranked factor that can be stated (week-rules-v2).
    candidates = tuple(
        factor
        for factor in durable_factors(result, start, sky, date_only_sky_from=date_only_sky_from)
        if _claim_for(factor, lines) is not None
    )
    seed = week_seed(variety_key, owner_scope, catalog_version)
    selected = select_factors(candidates, seed, start)
    # Which of the approved headlines this week uses: fixed by the seed and the week, so a replay
    # is the same and two weeks of one reader differ.
    variant = int(sha256(f"{seed}\x1f{week_index(start)}\x1fheadline".encode()).hexdigest()[:8], 16)
    content = render(selected, lines, variant)
    # Every selected factor has a sentence now; this keeps "no claim, no factor listed" explicit.
    shown = tuple(
        f for f in selected if content and any(c.factor_ref == f.ref for c in content.claims)
    )
    state = WeekState.READY if content is not None else WeekState.INSUFFICIENT
    return WeekNote(
        week_start=start,
        week_end=start + timedelta(days=6),
        timezone=WEEK_TIMEZONE,
        precision=precision_of(result),
        state=state,
        content=content,
        factors=shown,
        # The version comes from the lines captured above, so an edit of the registry while this
        # week is built cannot return old text under a new version (AC-W06).
        versions=current_versions(
            catalog_version, precision_of(result), content=week_copy.content_version(lines)
        ),
        chart_snapshot_id=chart_snapshot_id,
        fallback_used=False,
    )


class WeekNoteService:
    """Owner-scoped entry point; the astro engine is only asked for public sky and the chart."""

    def __init__(
        self,
        engine: NatalChartEngine,
        variety_key: bytes,
        *,
        date_only_sky_from: date | None,
    ) -> None:
        self._sky = SkyReader(engine.calculate_transit_to_natal, engine.transiting_positions)
        self._key = variety_key
        self._date_only_sky_from = date_only_sky_from

    async def read(self, snapshot: BirthSnapshotRecord, now: datetime) -> WeekNote:
        try:
            return await to_thread(
                build_week,
                snapshot.result,
                chart_snapshot_id=snapshot.id,
                owner_scope=snapshot.profile_id,
                local_date=local_date_of(now),
                sky=self._sky,
                variety_key=self._key,
                date_only_sky_from=self._date_only_sky_from,
            )
        except Exception as error:
            raise WeekNoteUnavailable from error
