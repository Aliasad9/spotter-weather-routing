from __future__ import annotations

from collections.abc import Sequence
from datetime import datetime, timedelta, timezone

from planner.domain.assessment_types import HeatmapPoint, HeatmapResult
from planner.domain.corridor import MAX_CORRIDOR_POINTS
from planner.domain.errors import InvalidTripInput, WeatherDataUnavailable
from planner.domain.risk import assess_weather, validate_load_lb
from planner.domain.route_types import Coordinate
from planner.domain.weather import interpolate_reading
from planner.providers.protocols import WeatherProvider
from planner.services.departure import forecast_date_range

HEATMAP_MAX_HOUR = 48


def build_heatmap(
    points: Sequence[Coordinate],
    departure_utc: datetime,
    load_lb: float,
    *,
    weather: WeatherProvider,
    now_utc: datetime | None = None,
) -> HeatmapResult:
    now = now_utc or datetime.now(timezone.utc)
    if now.tzinfo is None:
        raise ValueError("now_utc must be timezone-aware.")
    if departure_utc.tzinfo is None:
        raise InvalidTripInput("Departure must be timezone-aware.")
    validate_load_lb(load_lb)

    point_list = tuple(points)
    if not point_list:
        raise InvalidTripInput("At least one corridor point is required.")
    if len(point_list) > MAX_CORRIDOR_POINTS:
        raise InvalidTripInput(f"At most {MAX_CORRIDOR_POINTS} corridor points are allowed.")

    hours = tuple(departure_utc + timedelta(hours=offset) for offset in range(HEATMAP_MAX_HOUR + 1))
    start_date, end_date = forecast_date_range(departure_utc, hours[-1], now)
    series_list = weather.hourly_forecast(point_list, start_date=start_date, end_date=end_date)
    if len(series_list) != len(point_list):
        raise WeatherDataUnavailable("Weather service returned an unexpected number of forecasts.")

    heatmap_points: list[HeatmapPoint] = []
    for coordinate, series in zip(point_list, series_list, strict=True):
        levels: list[int] = []
        for at in hours:
            reading = interpolate_reading(series, at)
            assessment = assess_weather(
                wind_mph=reading.wind_mph,
                rain_in_hr=reading.rain_in_hr,
                snow_in_hr=reading.snow_in_hr,
                load_lb=load_lb,
            )
            levels.append(int(assessment.overall))
        heatmap_points.append(HeatmapPoint(coordinate=coordinate, risk_levels=tuple(levels)))

    return HeatmapResult(hours=hours, points=tuple(heatmap_points))
