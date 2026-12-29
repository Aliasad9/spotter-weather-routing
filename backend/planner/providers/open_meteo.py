from __future__ import annotations

from collections.abc import Iterator, Sequence
from datetime import date, datetime, timezone
from typing import Any

import httpx

from planner.domain.errors import InvalidWeatherReading, WeatherDataUnavailable
from planner.domain.route_types import Coordinate
from planner.domain.weather import WeatherReading, WeatherSeries
from planner.providers.errors import ProviderResponseError
from planner.providers.http import request_json

HOURLY_FIELDS = ("wind_speed_10m", "rain", "snowfall")
CHUNK_SIZE = 80
ALLOWED_WIND_UNITS = {"mp/h", "mph"}
ALLOWED_PRECIPITATION_UNITS = {"inch", "in"}


class OpenMeteoClient:
    def __init__(
        self,
        *,
        base_url: str,
        timeout_seconds: float = 20.0,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self._timeout_seconds = timeout_seconds
        self._transport = transport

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

        series: list[WeatherSeries] = []
        for chunk in _chunks(points, CHUNK_SIZE):
            entries = self._fetch_chunk(chunk, start_date, end_date)
            if len(entries) != len(chunk):
                raise ProviderResponseError(
                    "Weather service returned the wrong number of locations."
                )
            series.extend(_parse_hourly_entry(entry) for entry in entries)

        return series

    def _fetch_chunk(
        self, chunk: Sequence[Coordinate], start_date: date, end_date: date
    ) -> list[Any]:
        payload = {
            "latitude": ",".join(f"{point.lat:.4f}" for point in chunk),
            "longitude": ",".join(f"{point.lon:.4f}" for point in chunk),
            "hourly": ",".join(HOURLY_FIELDS),
            "wind_speed_unit": "mph",
            "precipitation_unit": "inch",
            "timezone": "UTC",
            "start_date": start_date.isoformat(),
            "end_date": end_date.isoformat(),
        }
        with httpx.Client(
            base_url=self._base_url,
            timeout=self._timeout_seconds,
            headers={"User-Agent": "spotter-weather-routing/1.0"},
            transport=self._transport,
        ) as client:
            response = request_json(client, "POST", "/v1/forecast", data=payload, service="weather")

        if isinstance(response, dict):
            return [response]
        if isinstance(response, list):
            return response
        raise ProviderResponseError("Weather service returned an unexpected response.")


def _chunks(items: Sequence[Coordinate], size: int) -> Iterator[Sequence[Coordinate]]:
    for start in range(0, len(items), size):
        yield items[start : start + size]


def _parse_hourly_entry(entry: Any) -> WeatherSeries:
    if not isinstance(entry, dict):
        raise ProviderResponseError("Weather location entry is malformed.")
    hourly = entry.get("hourly")
    if not isinstance(hourly, dict):
        raise ProviderResponseError("Weather response is missing hourly data.")
    units = entry.get("hourly_units")
    if not isinstance(units, dict):
        raise ProviderResponseError("Weather response is missing units.")
    if units.get("wind_speed_10m") not in ALLOWED_WIND_UNITS or (
        units.get("rain") not in ALLOWED_PRECIPITATION_UNITS
        or units.get("snowfall") not in ALLOWED_PRECIPITATION_UNITS
    ):
        raise ProviderResponseError("Weather service returned unexpected units.")

    times = hourly.get("time")
    if not isinstance(times, list) or not times:
        raise ProviderResponseError("Weather response is missing timestamps.")
    columns = [hourly.get(field) for field in HOURLY_FIELDS]
    if any(not isinstance(column, list) for column in columns):
        raise ProviderResponseError("Weather response is missing hourly fields.")
    if any(len(column) != len(times) for column in columns):
        raise ProviderResponseError("Weather hourly arrays have mismatched lengths.")

    series: list[tuple[datetime, WeatherReading]] = []
    previous_time: datetime | None = None
    for index, raw_time in enumerate(times):
        timestamp = _parse_timestamp(raw_time)
        if previous_time is not None and timestamp <= previous_time:
            raise ProviderResponseError("Weather timestamps are not increasing.")
        values = [column[index] for column in columns]
        if any(value is None for value in values):
            raise WeatherDataUnavailable("Hourly weather data is incomplete.")
        try:
            reading = WeatherReading(
                wind_mph=float(values[0]),
                rain_in_hr=float(values[1]),
                snow_in_hr=float(values[2]),
            )
        except (TypeError, ValueError, InvalidWeatherReading) as exc:
            raise ProviderResponseError("Weather values are invalid.") from exc
        series.append((timestamp, reading))
        previous_time = timestamp

    return tuple(series)


def _parse_timestamp(raw: Any) -> datetime:
    if not isinstance(raw, str):
        raise ProviderResponseError("Weather timestamp is invalid.")
    try:
        parsed = datetime.fromisoformat(raw)
    except ValueError as exc:
        raise ProviderResponseError("Weather timestamp is invalid.") from exc
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)

    return parsed.astimezone(timezone.utc)
