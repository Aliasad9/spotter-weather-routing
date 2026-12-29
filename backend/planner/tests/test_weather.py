from datetime import datetime, timedelta, timezone

import pytest
from planner.domain.errors import InvalidWeatherReading, WeatherDataUnavailable
from planner.domain.weather import WeatherReading, interpolate_reading

START = datetime(2026, 12, 29, 8, tzinfo=timezone.utc)


def make_series() -> tuple:
    return (
        (START, WeatherReading(wind_mph=10.0, rain_in_hr=0.0, snow_in_hr=0.0)),
        (
            START + timedelta(hours=1),
            WeatherReading(wind_mph=20.0, rain_in_hr=0.4, snow_in_hr=1.0),
        ),
    )


def test_returns_exact_hourly_reading() -> None:
    series = make_series()

    reading = interpolate_reading(series, START + timedelta(hours=1))

    assert reading == series[1][1]


def test_linearly_interpolates_between_hourly_readings() -> None:
    reading = interpolate_reading(make_series(), START + timedelta(minutes=30))

    assert reading.wind_mph == pytest.approx(15.0)
    assert reading.rain_in_hr == pytest.approx(0.2)
    assert reading.snow_in_hr == pytest.approx(0.5)


def test_interpolates_fractional_offset() -> None:
    reading = interpolate_reading(make_series(), START + timedelta(minutes=15))

    assert reading.wind_mph == pytest.approx(12.5)


def test_rejects_timestamp_before_series() -> None:
    with pytest.raises(WeatherDataUnavailable):
        interpolate_reading(make_series(), START - timedelta(minutes=1))


def test_rejects_timestamp_after_series() -> None:
    with pytest.raises(WeatherDataUnavailable):
        interpolate_reading(make_series(), START + timedelta(hours=2))


def test_rejects_naive_timestamp() -> None:
    with pytest.raises(WeatherDataUnavailable):
        interpolate_reading(make_series(), datetime(2026, 12, 29, 8, 30))


def test_rejects_empty_series() -> None:
    with pytest.raises(WeatherDataUnavailable):
        interpolate_reading((), START)


@pytest.mark.parametrize(
    "reading",
    [
        {"wind_mph": -1.0, "rain_in_hr": 0.0, "snow_in_hr": 0.0},
        {"wind_mph": 1.0, "rain_in_hr": float("nan"), "snow_in_hr": 0.0},
        {"wind_mph": 1.0, "rain_in_hr": 0.0, "snow_in_hr": float("inf")},
    ],
)
def test_reading_rejects_invalid_values(reading: dict[str, float]) -> None:
    with pytest.raises(InvalidWeatherReading):
        WeatherReading(**reading)
