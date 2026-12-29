from __future__ import annotations

from datetime import UTC, datetime, timedelta

from planner.domain.assessment_types import (
    CorridorGrid,
    HeatmapCell,
    HeatmapResult,
)
from planner.domain.corridor import MAX_CORRIDOR_CELLS
from planner.domain.errors import InvalidTripInput, WeatherDataUnavailable
from planner.domain.risk import assess_weather, validate_load_lb
from planner.domain.weather import interpolate_reading
from planner.providers.protocols import WeatherProvider
from planner.services.departure import forecast_date_range

HEATMAP_MAX_HOUR = 48


def build_heatmap(
    grid: CorridorGrid,
    departure_utc: datetime,
    load_lb: float,
    *,
    weather: WeatherProvider,
    now_utc: datetime | None = None,
) -> HeatmapResult:
    now = now_utc or datetime.now(UTC)
    if now.tzinfo is None:
        raise ValueError("now_utc must be timezone-aware.")
    if departure_utc.tzinfo is None:
        raise InvalidTripInput("Departure must be timezone-aware.")
    if departure_utc < now:
        raise InvalidTripInput("Departure must be in the future.")
    validate_load_lb(load_lb)

    if not grid.cells:
        raise InvalidTripInput("Corridor grid has no cells.")
    if len(grid.cells) > MAX_CORRIDOR_CELLS:
        raise InvalidTripInput(f"At most {MAX_CORRIDOR_CELLS} corridor cells are allowed.")

    hours = tuple(departure_utc + timedelta(hours=offset) for offset in range(HEATMAP_MAX_HOUR + 1))
    start_date, end_date = forecast_date_range(departure_utc, hours[-1], now)
    coordinates = tuple(cell.coordinate for cell in grid.cells)
    series_list = weather.hourly_forecast(coordinates, start_date=start_date, end_date=end_date)
    if len(series_list) != len(coordinates):
        raise WeatherDataUnavailable("Weather service returned an unexpected number of forecasts.")

    heatmap_cells: list[HeatmapCell] = []
    for cell, series in zip(grid.cells, series_list, strict=True):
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
        heatmap_cells.append(
            HeatmapCell(
                row=cell.row,
                col=cell.col,
                risk_levels=tuple(levels),
            )
        )

    return HeatmapResult(grid=grid, hours=hours, cells=tuple(heatmap_cells))
