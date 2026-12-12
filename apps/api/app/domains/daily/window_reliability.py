"""Whether the Sun's sign is still true over a birth-time window (#1117 AC2, Plan week 3).

A chart without an exact birth time is calculated at one instant, but the birth can sit anywhere in
its window (the five daytime windows, the whole civil date for the night window, or the whole date
for an unknown time). The daily note of such a chart reads the Sun's sign, so it may do so only when
the Sun cannot reach a sign boundary inside the window. The bound is the same one the readings
planner uses (``readings.planner``: maximum Sun speed with a margin, window width from
``astro.birth_window`` and ``DATE_DOMAIN_HALF_WIDTH_DAYS``), so the daily note and the readings
cannot disagree about which facts are reliable (#1116).

Geometry only: no copy, no persistence, no logging and no input beyond the chart already in hand.
"""

from __future__ import annotations

from app.domains.astro.birth_window import window_half_width_days
from app.domains.astro.engine import DATE_DOMAIN_HALF_WIDTH_DAYS
from app.domains.astro.models import BodyName, NatalChart, TimePrecision
from app.domains.readings.planner import _HALF_WINDOW_DAYS, _sign_is_time_stable


def birth_window_half_width_days(chart: NatalChart) -> float:
    """Half-width, in days, of the window an inexact chart must hold over; never below the
    planner's conservative half-day floor. An exact chart has no window."""

    if chart.time_precision is TimePrecision.EXACT:
        return 0.0
    if chart.time_precision is TimePrecision.UNKNOWN:
        return max(_HALF_WINDOW_DAYS, DATE_DOMAIN_HALF_WIDTH_DAYS)
    return max(_HALF_WINDOW_DAYS, window_half_width_days(chart.julian_day_ut))


def sun_sign_holds_over_birth_window(chart: NatalChart) -> bool:
    """True when the Sun's sign is the same for every birth time the chart allows.

    An exact chart always holds. An inexact chart without a Sun position does not (fail closed).
    """

    if chart.time_precision is TimePrecision.EXACT:
        return True
    sun = next((body for body in chart.bodies if body.body is BodyName.SUN), None)
    if sun is None:
        return False
    return _sign_is_time_stable(
        BodyName.SUN, sun.degree_in_sign, birth_window_half_width_days(chart)
    )
