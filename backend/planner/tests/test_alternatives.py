import pytest
from planner.domain.alternatives import detour_waypoints
from planner.domain.route_types import Coordinate
from planner.domain.sampling import haversine_miles

DENVER = Coordinate(39.7392, -104.9903)
KANSAS_CITY = Coordinate(39.0997, -94.5786)


def test_detour_waypoints_sit_on_opposite_sides_of_midpoint() -> None:
    waypoints = detour_waypoints(DENVER, KANSAS_CITY)

    assert len(waypoints) == 2
    midpoint_lat = (DENVER.lat + KANSAS_CITY.lat) / 2
    assert min(point.lat for point in waypoints) < midpoint_lat
    assert max(point.lat for point in waypoints) > midpoint_lat
    assert all(point.lon < -94.5786 for point in waypoints)


def test_detour_waypoints_are_within_offset_bounds() -> None:
    waypoints = detour_waypoints(DENVER, KANSAS_CITY)
    distance = haversine_miles(DENVER, KANSAS_CITY)
    expected_offset = min(max(distance * 0.12, 2.0), 80.0)
    midpoint = Coordinate(
        lat=(DENVER.lat + KANSAS_CITY.lat) / 2,
        lon=(DENVER.lon + KANSAS_CITY.lon) / 2,
    )

    for waypoint in waypoints:
        offset = haversine_miles(waypoint, midpoint)
        assert 0.75 * expected_offset < offset < 1.25 * expected_offset


def test_detour_waypoints_symmetric_for_northbound_short_route() -> None:
    start = Coordinate(40.0, -105.0)
    end = Coordinate(40.1, -105.0)

    waypoints = detour_waypoints(start, end)

    assert len(waypoints) == 2
    assert waypoints[0].lat == pytest.approx(waypoints[1].lat, abs=1e-4)
    assert (waypoints[0].lon + 105.0) * (waypoints[1].lon + 105.0) < 0
    assert abs(waypoints[0].lon + 105.0) == pytest.approx(abs(waypoints[1].lon + 105.0), rel=0.05)


def test_detour_waypoints_empty_for_same_point() -> None:
    assert detour_waypoints(DENVER, DENVER) == ()
