import math

from planner.domain.corridor import (
    CORRIDOR_BUFFER_MILES,
    MAX_CORRIDOR_POINTS,
    sample_corridor,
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


def test_corridor_points_stay_within_buffer_of_route() -> None:
    start = Coordinate(40.0, -105.0)
    end = Coordinate(41.0, -105.0)
    corridor = sample_corridor((route("r1", start, end),))

    assert len(corridor) > 5
    for point in corridor:
        assert distance_to_segment_miles(point, start, end) <= CORRIDOR_BUFFER_MILES + 0.5


def test_corridor_respects_max_points_for_long_routes() -> None:
    long_route = route("long", Coordinate(30.0, -105.0), Coordinate(45.0, -105.0))

    corridor = sample_corridor((long_route,), max_points=MAX_CORRIDOR_POINTS)

    assert len(corridor) == MAX_CORRIDOR_POINTS or len(corridor) <= MAX_CORRIDOR_POINTS
    assert 0 < len(corridor) <= MAX_CORRIDOR_POINTS


def test_corridor_deduplicates_shared_route_segments() -> None:
    shared = route("shared", Coordinate(40.0, -105.0), Coordinate(41.0, -105.0))
    reversed_route = route("reverse", Coordinate(41.0, -105.0), Coordinate(40.0, -105.0))

    single = sample_corridor((shared,))
    overlapping = sample_corridor((shared, reversed_route))

    assert len(overlapping) <= len(single) * 1.2


def test_corridor_is_deterministic_and_offsets_both_sides() -> None:
    path = route("r1", Coordinate(40.0, -105.0), Coordinate(41.0, -105.0))

    first = sample_corridor((path,))
    second = sample_corridor((path,))

    assert first == second
    longitudes = [point.lon for point in first]
    assert min(longitudes) < -105.0 < max(longitudes)


def test_corridor_returns_empty_without_routes() -> None:
    assert sample_corridor(()) == ()
