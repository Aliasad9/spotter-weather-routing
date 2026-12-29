from datetime import date, datetime, timezone

import pytest
from planner.domain.route_types import Coordinate
from planner.providers.demo_weather import DemoWeatherClient

START = date(2026, 12, 29)
END = date(2026, 12, 31)


def test_demo_forecast_is_hourly_aligned_and_deterministic() -> None:
    points = [Coordinate(39.7392, -104.9903), Coordinate(33.4484, -112.074)]
    client = DemoWeatherClient()

    series = client.hourly_forecast(points, start_date=START, end_date=END)

    assert len(series) == 2
    assert len(series[0]) == 72
    assert series[0][0][0] == datetime(2026, 12, 29, tzinfo=timezone.utc)
    assert series[0][-1][0] == datetime(2026, 12, 31, 23, tzinfo=timezone.utc)
    assert series == client.hourly_forecast(points, start_date=START, end_date=END)
    assert series[0] != series[1]


def test_demo_forecast_produces_varied_non_negative_readings() -> None:
    points = [
        Coordinate(39.0 + lat * 0.5, -105.0 + lon * 0.5) for lat in range(3) for lon in range(4)
    ]
    series = DemoWeatherClient().hourly_forecast(points, start_date=START, end_date=END)

    readings = [reading for point_series in series for _, reading in point_series]
    assert all(
        reading.wind_mph >= 0 and reading.rain_in_hr >= 0 and reading.snow_in_hr >= 0
        for reading in readings
    )
    assert len({reading.wind_mph for reading in readings}) > 1
    assert any(reading.rain_in_hr > 0 for reading in readings)
    assert any(reading.snow_in_hr > 0 for reading in readings)


def test_demo_forecast_handles_no_points_and_invalid_range() -> None:
    client = DemoWeatherClient()

    assert client.hourly_forecast([], start_date=START, end_date=END) == []
    with pytest.raises(ValueError):
        client.hourly_forecast(
            [Coordinate(39.7392, -104.9903)],
            start_date=END,
            end_date=START,
        )
