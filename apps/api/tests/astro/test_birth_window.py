"""#1116: one definition of the birth-time window, shared by readings and the daily geometry."""

from datetime import UTC, datetime, timedelta

import pytest

from app.domains.astro import birth_window as window
from app.domains.daily import interval_transits, sky_selection


def _jd(year: int, month: int, day: int, hour: int, minute: int = 0) -> float:
    moment = datetime(year, month, day, hour, minute, tzinfo=UTC)
    return 2440587.5 + moment.timestamp() / 86400.0


def test_constants_match_the_daily_geometry() -> None:
    assert window.NARROW_HALF_WIDTH_DAYS == sky_selection.APPROXIMATE_HALF_WIDTH_DAYS
    assert window.NIGHT_HALF_WIDTH_DAYS == sky_selection.NIGHT_HALF_WIDTH_DAYS
    assert window.NARROW_WINDOW_MIDPOINT_HOURS == sky_selection.DAYTIME_WINDOW_MIDPOINT_HOURS


@pytest.mark.parametrize(
    ("local_hour", "local_minute", "zone", "expected"),
    [
        (8, 0, None, window.NARROW_HALF_WIDTH_DAYS),
        (8, 0, "Asia/Ho_Chi_Minh", window.NARROW_HALF_WIDTH_DAYS),
        (23, 0, None, window.NIGHT_HALF_WIDTH_DAYS),
        (7, 30, None, window.NIGHT_HALF_WIDTH_DAYS),
        # A zone that cannot be read, or another zone's clock, is the wide window.
        (8, 0, "Not/AZone", window.NIGHT_HALF_WIDTH_DAYS),
        (8, 0, "Asia/Riyadh", window.NIGHT_HALF_WIDTH_DAYS),
    ],
)
def test_window_is_recognised_from_the_midpoint_in_the_birthplace_zone(
    local_hour: int, local_minute: int, zone: str | None, expected: float
) -> None:
    # The stored instant is local Vietnam time (UTC+7) in every row.
    jd = _jd(1990, 9, 1, local_hour, local_minute) - 7.0 / 24.0
    assert window.window_half_width_days(jd, zone) == expected


def test_it_agrees_with_the_interval_transit_window() -> None:
    from app.domains.astro.engine import NatalChartEngine
    from app.domains.astro.models import ChartInput

    engine = NatalChartEngine()
    for hour in (3, 8, 12, 15, 19, 23):
        chart = engine.calculate_chart(
            ChartInput(
                utc_datetime=datetime(1990, 9, 1, hour, tzinfo=UTC) - timedelta(hours=7),
                latitude=10.8,
                longitude=106.7,
            )
        )
        for zone in ("Asia/Ho_Chi_Minh", None):
            assert window.window_half_width_days(
                chart.julian_day_ut, zone
            ) == interval_transits.window_half_width_days(chart, zone or "Asia/Ho_Chi_Minh")
