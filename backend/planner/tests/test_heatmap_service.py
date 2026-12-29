from datetime import timedelta

import pytest
from planner.domain.assessment_types import CorridorCell, CorridorGrid
from planner.domain.corridor import build_corridor_grid
from planner.domain.errors import InvalidTripInput
from planner.domain.route_types import Coordinate
from planner.domain.weather import WeatherReading
from planner.services.heatmap import build_heatmap
from service_fakes import NOW, FakeWeather, make_path


def test_build_heatmap_returns_49_load_adjusted_layers() -> None:
    grid = build_corridor_grid((make_path("raw-1", 120.0, 120.0),))
    weather = FakeWeather(WeatherReading(wind_mph=36.0, rain_in_hr=0.0, snow_in_hr=0.0))

    result = build_heatmap(grid, NOW, 42_000.0, weather=weather, now_utc=NOW)

    assert result.grid == grid
    assert len(result.hours) == 49
    assert result.hours[0] == NOW
    assert result.hours[-1] == NOW + timedelta(hours=48)
    assert len(result.cells) == len(grid.cells)
    assert result.cells[0].risk_levels == (3,) * 49
    assert (result.cells[0].row, result.cells[0].col) == (
        grid.cells[0].row,
        grid.cells[0].col,
    )
    assert weather.calls[0]["count"] == len(grid.cells)


def test_build_heatmap_validates_grid_and_load() -> None:
    weather = FakeWeather(WeatherReading(wind_mph=5.0, rain_in_hr=0.0, snow_in_hr=0.0))
    empty_grid = build_corridor_grid(())

    with pytest.raises(InvalidTripInput):
        build_heatmap(empty_grid, NOW, 0.0, weather=weather, now_utc=NOW)

    too_many_grid = CorridorGrid(
        west=-105.0,
        east=-104.0,
        south=39.0,
        north=40.0,
        rows=1,
        cols=251,
        buffer_miles=25.0,
        cells=tuple(
            CorridorCell(row=0, col=index, coordinate=Coordinate(39.5, -104.9))
            for index in range(251)
        ),
    )
    with pytest.raises(InvalidTripInput):
        build_heatmap(too_many_grid, NOW, 0.0, weather=weather, now_utc=NOW)
