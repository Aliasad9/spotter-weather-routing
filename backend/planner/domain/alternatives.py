from __future__ import annotations

import math

from planner.domain.route_types import Coordinate
from planner.domain.sampling import haversine_miles

MILES_PER_DEGREE_LAT = 69.172
MIN_DETOUR_OFFSET_MILES = 2.0
MAX_DETOUR_OFFSET_MILES = 80.0
DETOUR_DISTANCE_FRACTION = 0.12


def detour_waypoints(origin: Coordinate, destination: Coordinate) -> tuple[Coordinate, ...]:
    distance = haversine_miles(origin, destination)
    if distance <= 0:
        return ()

    offset_miles = min(
        max(distance * DETOUR_DISTANCE_FRACTION, MIN_DETOUR_OFFSET_MILES),
        MAX_DETOUR_OFFSET_MILES,
    )
    mid_lat, mid_lon = _spherical_midpoint(origin, destination)
    bearing = _initial_bearing(origin, destination)
    tangent_east = math.sin(bearing)
    tangent_north = math.cos(bearing)
    right_east = tangent_north
    right_north = -tangent_east
    cos_lat = math.cos(math.radians(mid_lat))
    if abs(cos_lat) < 1e-6:
        return ()

    waypoints: list[Coordinate] = []
    for side in (1.0, -1.0):
        north = right_north * side * offset_miles
        east = right_east * side * offset_miles
        lat = mid_lat + north / MILES_PER_DEGREE_LAT
        if not -90.0 <= lat <= 90.0:
            continue
        lon = mid_lon + east / (MILES_PER_DEGREE_LAT * cos_lat)
        lon = ((lon + 180.0) % 360.0) - 180.0
        waypoints.append(Coordinate(lat=round(lat, 5), lon=round(lon, 5)))

    return tuple(waypoints)


def _spherical_midpoint(origin: Coordinate, destination: Coordinate) -> tuple[float, float]:
    lat1 = math.radians(origin.lat)
    lon1 = math.radians(origin.lon)
    lat2 = math.radians(destination.lat)
    lon2 = math.radians(destination.lon)
    delta_lon = lon2 - lon1
    bx = math.cos(lat2) * math.cos(delta_lon)
    by = math.cos(lat2) * math.sin(delta_lon)
    lat = math.atan2(
        math.sin(lat1) + math.sin(lat2),
        math.sqrt((math.cos(lat1) + bx) ** 2 + by**2),
    )
    lon = lon1 + math.atan2(by, math.cos(lat1) + bx)

    return math.degrees(lat), math.degrees(lon)


def _initial_bearing(origin: Coordinate, destination: Coordinate) -> float:
    lat1 = math.radians(origin.lat)
    lon1 = math.radians(origin.lon)
    lat2 = math.radians(destination.lat)
    lon2 = math.radians(destination.lon)
    delta_lon = lon2 - lon1
    y = math.sin(delta_lon) * math.cos(lat2)
    x = math.cos(lat1) * math.sin(lat2) - math.sin(lat1) * math.cos(lat2) * math.cos(delta_lon)

    return math.atan2(y, x)
