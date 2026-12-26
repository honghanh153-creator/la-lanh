from dataclasses import dataclass
from datetime import date, datetime, timedelta
from enum import StrEnum
from uuid import UUID

from app.domains.astro.models import BodyName, DateOnlySunResult, NatalChart, ZodiacSign
from app.domains.geo.models import PlaceResult

ChartResult = DateOnlySunResult | NatalChart
# 50h window covers UTC-12..UTC+14 offsets around local noon when birthplace is unknown.
DATE_ONLY_UNKNOWN_PLACE_HALF_WIDTH_DAYS = 25.0 / 24.0
DATE_ONLY_SAFE_BODIES: tuple[BodyName, ...] = (
    BodyName.SUN,
    BodyName.MERCURY,
    BodyName.VENUS,
    BodyName.MARS,
    BodyName.JUPITER,
    BodyName.SATURN,
)
# A correction that has not committed this long after it started rolls back instead (Codex r59).
# The web client keeps its quarantine until well past this, so a late commit cannot slip by.
DATE_CHANGE_COMMIT_DEADLINE_SECONDS = 60.0
# US-23 D5: at most this many birth-date corrections per person in a rolling window.
DATE_CHANGE_LIMIT = 3
DATE_CHANGE_WINDOW = timedelta(hours=24)


class BirthTimeMode(StrEnum):
    EXACT = "exact"
    APPROX_WINDOW = "approx_window"
    UNKNOWN = "unknown"


class ApproxWindow(StrEnum):
    # Local clock ranges the web picker shows: dawn 00-06, morning 06-10, noon 10-14,
    # afternoon 14-18, evening 18-22, night 22-24 (PL-37). All on the entered birth date.
    DAWN = "dawn"
    MORNING = "morning"
    NOON = "noon"
    AFTERNOON = "afternoon"
    EVENING = "evening"
    NIGHT = "night"


@dataclass(frozen=True, slots=True)
class BirthSnapshotRecord:
    id: UUID
    guest_id: UUID
    profile_id: UUID
    input_hash: bytes
    birth_date_ciphertext: str
    result: ChartResult
    created_at: datetime
    profile_revision: datetime | None = None


@dataclass(frozen=True, slots=True)
class BirthReveal:
    profile_id: UUID
    snapshot_id: UUID
    birth_date: date
    result: ChartResult
    created_at: datetime
    resumed: bool
    profile_revision: datetime | None = None


@dataclass(frozen=True, slots=True)
class BirthSupplement:
    birth_time_mode: BirthTimeMode
    birth_time_ciphertext: str | None
    approx_window: ApproxWindow | None
    birth_place_ciphertext: str | None
    consent_version: str


@dataclass(frozen=True, slots=True)
class BirthSupplementResult:
    profile_id: UUID
    snapshot_id: UUID | None
    profile_level: int
    time_precision: str
    place_display_name: str | None
    timezone_id: str | None
    chart: NatalChart | None


@dataclass(frozen=True, slots=True)
class BirthSupplementStored:
    profile_id: UUID
    profile_level: int
    birth_time_ciphertext: str | None
    birth_place_ciphertext: str | None
    time_precision: str
    supplement_consent_version: str | None
    updated_at: datetime | None = None


@dataclass(frozen=True, slots=True)
class BirthSupplementState:
    profile_id: UUID
    profile_level: int
    time_precision: str
    birth_time_mode: BirthTimeMode
    approx_window: ApproxWindow | None
    place_display_name: str | None
    timezone_id: str | None


@dataclass(frozen=True, slots=True)
class BirthSupplementEdit:
    birth_time_mode: BirthTimeMode
    birth_time_local: str | None
    approx_window: ApproxWindow | None
    place: PlaceResult | None


@dataclass(frozen=True, slots=True)
class DateOnlyPlanetDomains:
    """Safe 50h planet longitude domains & certain signs for date-only profiles.

    Computed inside ``birth/`` in memory so raw birth dates and cipher keys never cross into
    ``readings/``. Cusp/border planets are omitted from ``certain_signs`` rather than guessed.
    """

    profile_id: UUID
    half_width_days: float
    domains: dict[BodyName, tuple[float, float]]
    certain_signs: dict[BodyName, ZodiacSign]
