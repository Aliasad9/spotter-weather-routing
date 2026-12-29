import math

import pytest
from planner.domain.corridor import (
    CORRIDOR_BUFFER_MILES,
    MAX_CORRIDOR_CELLS,
    build_corridor_grid,
)
from planner.domain.route_types import Coordinate, RoutePath
from planner.domain.sampling import haversine_miles

MILES_PER_DEGREE = 69.172


def route(route_id: str, start: Coordinate, end: Coordinate) -> RoutePath:
    distance = haversine_miles(start, end)

    return RoutePath(
        route_id=route_id,
        coordinates=(start, end),
        distance_mi=distance,
        duration_min=distance,
    )


def distance_to_segment_miles(point: Coordinate, start: Coordinate, end: Coordinate) -> float:
    mid_lat = math.radians((start.lat + end.lat) / 2)
    cos_lat = math.cos(mid_lat)
    px, py = point.lon * cos_lat * MILES_PER_DEGREE, point.lat * MILES_PER_DEGREE
    ax = start.lon * cos_lat * MILES_PER_DEGREE
    ay = start.lat * MILES_PER_DEGREE
    bx = end.lon * cos_lat * MILES_PER_DEGREE
    by = end.lat * MILES_PER_DEGREE
    dx, dy = bx - ax, by - ay
    length_sq = dx * dx + dy * dy
    if length_sq == 0:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / length_sq))

    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def distance_to_route_miles(point: Coordinate, path: RoutePath) -> float:
    return min(
        distance_to_segment_miles(point, start, end)
        for start, end in zip(path.coordinates, path.coordinates[1:], strict=False)
    )


def test_grid_cells_follow_route_corridor_within_buffer() -> None:
    start = Coordinate(40.0, -105.0)
    end = Coordinate(41.0, -105.0)
    path = route("r1", start, end)

    grid = build_corridor_grid((path,))

    assert grid.rows > 0
    assert grid.cols > 0
    assert len(grid.cells) > 5
    assert grid.buffer_miles == pytest.approx(CORRIDOR_BUFFER_MILES)
    for cell in grid.cells:
        distance = distance_to_route_miles(cell.coordinate, path)
        assert distance <= CORRIDOR_BUFFER_MILES + 1.5


def test_grid_cells_are_unique_regular_and_inside_bounds() -> None:
    path = route("r1", Coordinate(40.0, -105.0), Coordinate(41.0, -105.0))

    grid = build_corridor_grid((path,))

    positions = [(cell.row, cell.col) for cell in grid.cells]
    assert positions == sorted(positions)
    assert len(positions) == len(set(positions))
    lat_span = grid.north - grid.south
    lon_span = grid.east - grid.west
    for cell in grid.cells:
        assert 0 <= cell.row < grid.rows
        assert 0 <= cell.col < grid.cols
        expected_lat = grid.south + (cell.row + 0.5) * lat_span / grid.rows
        expected_lon = grid.west + (cell.col + 0.5) * lon_span / grid.cols
        assert cell.coordinate.lat == pytest.approx(expected_lat)
        assert cell.coordinate.lon == pytest.approx(expected_lon)


def test_grid_is_union_of_multiple_route_corridors() -> None:
    west_route = route("west", Coordinate(40.0, -105.0), Coordinate(41.0, -105.0))
    east_route = route("east", Coordinate(40.0, -103.0), Coordinate(41.0, -103.0))

    single = build_corridor_grid((west_route,))
    both = build_corridor_grid((west_route, east_route))

    west_near = [
        cell for cell in both.cells if distance_to_route_miles(cell.coordinate, west_route) <= 26
    ]
    east_near = [
        cell for cell in both.cells if distance_to_route_miles(cell.coordinate, east_route) <= 26
    ]
    assert len(west_near) > 0
    assert len(east_near) > 0
    assert both.east > single.east
    assert not any(
        distance_to_route_miles(cell.coordinate, east_route) <= 26 for cell in single.cells
    )


def test_grid_respects_max_cells_for_long_routes() -> None:
    long_route = route("long", Coordinate(30.0, -105.0), Coordinate(45.0, -105.0))

    grid = build_corridor_grid((long_route,), max_cells=MAX_CORRIDOR_CELLS)

    assert 0 < len(grid.cells) <= MAX_CORRIDOR_CELLS


def test_grid_is_deterministic_and_empty_without_routes() -> None:
    path = route("r1", Coordinate(40.0, -105.0), Coordinate(41.0, -105.0))

    first = build_corridor_grid((path,))
    second = build_corridor_grid((path,))
    empty = build_corridor_grid(())

    assert first == second
    assert empty.cells == ()
    assert empty.rows == 0
    assert empty.cols == 0
