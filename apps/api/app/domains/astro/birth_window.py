"""How wide the birth-time uncertainty of an approximate chart is (#1116, Plan week 3).

An approximate chart is calculated at the stored midpoint of its window, but the birth can sit
anywhere in the window, so a fact is read only when it holds over all of it. The window is not
stored on the chart; it is recognised from the midpoint's local clock hour in the birthplace zone:

* 03, 08, 12, 15 or 19 h on the minute is one of the five daytime windows of the birth picker
  (00-06, 06-10, 10-14, 14-18, 18-22 h); each midpoint is at most 3 h from its window's edges;
* anything else is the **night** window, which is also the fail-closed answer: the 23:00 night
  window may hold any birth of that civil date (PL-37 kept old records, born 00-06 h, in it), a
  typed time whose UTC offset is uncertain has no daytime window, and a zone that is missing,
  unknown or foreign could turn a night midpoint into a daytime hour. A birthplace that is not
  known cannot give an approximate chart at all (the birth service needs a place to calculate it),
  so the zone is always present in production; the default below is the only catalogue zone and
  ``tests/astro/test_birth_window.py`` fails the day another zone enters the catalogue.

Geometry only: no copy, no persistence and no logging; the result is a number of days.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

# Half-width of a daytime window, around its stored midpoint.
NARROW_HALF_WIDTH_DAYS = 3.0 / 24.0
NARROW_WINDOW_MIDPOINT_HOURS = frozenset({3, 8, 12, 15, 19})
# The date-only interval is local noon +-14 h, which reaches 25 h before a 23:00 instant; +-25 h
# around the night midpoint therefore covers the whole civil date with the same margin.
NIGHT_HALF_WIDTH_DAYS = (23.0 - 12.0 + 14.0) / 24.0
# The only birthplace zone of the place catalogue (Vietnam).
CATALOGUE_BIRTH_TIMEZONE = "Asia/Ho_Chi_Minh"

_UNIX_EPOCH_JULIAN_DAY = 2440587.5


def is_narrow_window(julian_day_ut: float, birth_timezone: str | None = None) -> bool:
    """Whether the stored midpoint is one of the five daytime window midpoints."""

    try:
        zone = ZoneInfo(birth_timezone or CATALOGUE_BIRTH_TIMEZONE)
    except (ZoneInfoNotFoundError, ValueError):
        return False
    stored = datetime(1970, 1, 1, tzinfo=UTC) + timedelta(
        days=julian_day_ut - _UNIX_EPOCH_JULIAN_DAY
    )
    local = (stored + timedelta(seconds=30)).astimezone(zone)
    return local.minute == 0 and local.hour in NARROW_WINDOW_MIDPOINT_HOURS


def window_half_width_days(julian_day_ut: float, birth_timezone: str | None = None) -> float:
    """Half-width of the birth-time window of an approximate chart, fail closed to the night."""

    if is_narrow_window(julian_day_ut, birth_timezone):
        return NARROW_HALF_WIDTH_DAYS
    return NIGHT_HALF_WIDTH_DAYS
