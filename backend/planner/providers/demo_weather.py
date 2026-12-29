from __future__ import annotations

import math
from collections.abc import Sequence
from datetime import date, datetime, timedelta, timezone

from planner.domain.route_types import Coordinate
from planner.domain.weather import WeatherReading, WeatherSeries

EPOCH = datetime(2020, 1, 1, tzinfo=timezone.utc)
HOUR = timedelta(hours=1)


class DemoWeatherClient:
    def hourly_forecast(
        self,
        points: Sequence[Coordinate],
        *,
        start_date: date,
        end_date: date,
    ) -> list[WeatherSeries]:
        if not points:
            return []
        if end_date < start_date:
            raise ValueError("Forecast end date cannot precede start date.")

        start = datetime(start_date.year, start_date.month, start_date.day, tzinfo=timezone.utc)
        end = datetime(
            end_date.year, end_date.month, end_date.day, tzinfo=timezone.utc
        ) + timedelta(days=1)
        times: list[datetime] = []
        timestamp = start
        while timestamp < end:
            times.append(timestamp)
            timestamp += HOUR

        return [
            tuple((timestamp, _reading(point.lat, point.lon, timestamp)) for timestamp in times)
            for point in points
        ]


def _reading(lat: float, lon: float, at: datetime) -> WeatherReading:
    hours = (at - EPOCH).total_seconds() / 3600.0
    wind_phase = lat * 0.19 + lon * 0.13 + hours * 0.08
    band = 0.5 + 0.5 * math.sin(lat * 0.07 - lon * 0.05 + hours * 0.021 + 1.1)
    wind = round(max(0.0, 18.0 + 28.0 * math.sin(wind_phase) * band), 1)
    rain_wave = max(0.0, math.sin(lat * 0.31 + lon * 0.23 + hours * 0.13 + 0.6))
    rain = round(0.55 * rain_wave**3, 2)
    cold = max(0.0, min(1.0, (lat - 34.0) / 12.0))
    snow_wave = max(0.0, math.sin(lat * 0.29 - lon * 0.17 + hours * 0.11 + 2.2))
    snow = round(2.4 * cold * snow_wave**3, 2)
    return WeatherReading(wind_mph=wind, rain_in_hr=rain, snow_in_hr=snow)
