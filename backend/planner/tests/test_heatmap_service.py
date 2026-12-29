from datetime import timedelta

import pytest
from planner.domain.errors import InvalidTripInput
from planner.domain.route_types import Coordinate
from planner.domain.weather import WeatherReading
from planner.services.heatmap import build_heatmap
from service_fakes import NOW, FakeWeather


def test_build_heatmap_returns_49_load_adjusted_layers() -> None:
    weather = FakeWeather(WeatherReading(wind_mph=36.0, rain_in_hr=0.0, snow_in_hr=0.0))
    points = [Coordinate(39.74, -104.99), Coordinate(39.5, -104.5)]

    result = build_heatmap(points, NOW, 42_000.0, weather=weather, now_utc=NOW)

    assert len(result.hours) == 49
    assert result.hours[0] == NOW
    assert result.hours[-1] == NOW + timedelta(hours=48)
    assert len(result.points) == 2
    assert result.points[0].risk_levels == (3,) * 49
    assert weather.calls[0]["count"] == 2


def test_build_heatmap_validates_points_and_load() -> None:
    weather = FakeWeather(WeatherReading(wind_mph=5.0, rain_in_hr=0.0, snow_in_hr=0.0))

    with pytest.raises(InvalidTripInput):
        build_heatmap([], NOW, 0.0, weather=weather, now_utc=NOW)

    too_many = [Coordinate(39.0, -105.0) for _ in range(251)]
    with pytest.raises(InvalidTripInput):
        build_heatmap(too_many, NOW, 0.0, weather=weather, now_utc=NOW)
