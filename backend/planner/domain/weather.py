from __future__ import annotations

import bisect
import math
from dataclasses import dataclass
from datetime import datetime

from planner.domain.errors import InvalidWeatherReading, WeatherDataUnavailable


@dataclass(frozen=True)
class WeatherReading:
    wind_mph: float
    rain_in_hr: float
    snow_in_hr: float

    def __post_init__(self) -> None:
        for name, value in (
            ("wind_mph", self.wind_mph),
            ("rain_in_hr", self.rain_in_hr),
            ("snow_in_hr", self.snow_in_hr),
        ):
            if not math.isfinite(value) or value < 0:
                raise InvalidWeatherReading(f"{name} must be a finite non-negative number.")


WeatherSeries = tuple[tuple[datetime, WeatherReading], ...]


def interpolate_reading(series: WeatherSeries, at: datetime) -> WeatherReading:
    if at.tzinfo is None:
        raise WeatherDataUnavailable("Weather lookup requires a timezone-aware timestamp.")

    if not series:
        raise WeatherDataUnavailable("No hourly weather data is available.")

    times = [timestamp for timestamp, _ in series]
    if at < times[0] or at > times[-1]:
        raise WeatherDataUnavailable("Weather forecast does not cover the requested time.")

    index = bisect.bisect_left(times, at)
    if times[index] == at:
        return series[index][1]

    left_time, left_reading = series[index - 1]
    right_time, right_reading = series[index]
    span_seconds = (right_time - left_time).total_seconds()
    if span_seconds <= 0:
        raise WeatherDataUnavailable("Hourly weather timestamps must increase.")

    ratio = (at - left_time).total_seconds() / span_seconds

    return WeatherReading(
        wind_mph=_lerp(left_reading.wind_mph, right_reading.wind_mph, ratio),
        rain_in_hr=_lerp(left_reading.rain_in_hr, right_reading.rain_in_hr, ratio),
        snow_in_hr=_lerp(left_reading.snow_in_hr, right_reading.snow_in_hr, ratio),
    )


def _lerp(left: float, right: float, ratio: float) -> float:
    return left + (right - left) * ratio
