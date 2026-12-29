from __future__ import annotations

import bisect
import math

from planner.domain.route_types import Coordinate, RoutePath
from planner.domain.sampling import (
    cumulative_distances,
    haversine_miles,
    point_at_distance,
)

MILES_PER_DEGREE_LAT = 69.172
CORRIDOR_BUFFER_MILES = 25.0
CORRIDOR_OFFSETS_MILES = (-25.0, -12.5, 0.0, 12.5, 25.0)
BASE_ALONG_SPACING_MILES = 25.0
MAX_CORRIDOR_POINTS = 250
DEDUPE_DISTANCE_MILES = 8.0
MIN_POSITION_EPSILON_MI = 1e-9


def sample_corridor(
    routes: tuple[RoutePath, ...],
    *,
    max_points: int = MAX_CORRIDOR_POINTS,
) -> tuple[Coordinate, ...]:
    if not routes:
        return ()
    if max_points < len(CORRIDOR_OFFSETS_MILES):
        raise ValueError("max_points is too small for corridor offsets.")

    spacing = BASE_ALONG_SPACING_MILES
    points: list[Coordinate] = []
    for _ in range(40):
        points = _collect_points(routes, spacing)
        if len(points) <= max_points:
            return tuple(points)
        spacing *= 1.35

    return tuple(points[:max_points])


def _collect_points(routes: tuple[RoutePath, ...], spacing_miles: float) -> list[Coordinate]:
    collected: list[Coordinate] = []
    for route in routes:
        cumulative = cumulative_distances(route.coordinates)
        for distance in _along_route_positions(cumulative[-1], spacing_miles):
            base, tangent = _point_and_tangent(route.coordinates, cumulative, distance)
            for offset in CORRIDOR_OFFSETS_MILES:
                candidate = _offset_point(base, tangent, offset)
                if candidate is None:
                    continue
                if _is_new_point(candidate, collected):
                    collected.append(candidate)

    return collected


def _along_route_positions(total_miles: float, spacing_miles: float) -> list[float]:
    positions = [0.0]
    next_distance = spacing_miles
    while next_distance < total_miles - MIN_POSITION_EPSILON_MI:
        positions.append(next_distance)
        next_distance += spacing_miles
    if total_miles - positions[-1] > MIN_POSITION_EPSILON_MI:
        positions.append(total_miles)

    return positions


def _point_and_tangent(
    coordinates: tuple[Coordinate, ...],
    cumulative: list[float],
    distance_mi: float,
) -> tuple[Coordinate, tuple[float, float]]:
    total = cumulative[-1]
    if distance_mi <= 0:
        segment_index = 0
    elif distance_mi >= total:
        segment_index = len(coordinates) - 2
    else:
        segment_index = min(
            bisect.bisect_right(cumulative, distance_mi) - 1,
            len(coordinates) - 2,
        )

    base = point_at_distance(coordinates, cumulative, distance_mi)
    start = coordinates[segment_index]
    end = coordinates[segment_index + 1]
    mid_lat = math.radians((start.lat + end.lat) / 2)
    east = (end.lon - start.lon) * MILES_PER_DEGREE_LAT * math.cos(mid_lat)
    north = (end.lat - start.lat) * MILES_PER_DEGREE_LAT
    length = math.hypot(east, north)
    if length <= 0:
        return base, (0.0, 1.0)

    return base, (east / length, north / length)


def _offset_point(
    base: Coordinate, tangent: tuple[float, float], offset_miles: float
) -> Coordinate | None:
    if offset_miles == 0:
        return base

    tangent_east, tangent_north = tangent
    perpendicular_east = -tangent_north
    perpendicular_north = tangent_east
    lat = base.lat + (perpendicular_north * offset_miles) / MILES_PER_DEGREE_LAT
    cos_lat = math.cos(math.radians(base.lat))
    if abs(cos_lat) < 1e-6 or not (-90.0 <= lat <= 90.0):
        return None

    lon = base.lon + (perpendicular_east * offset_miles / (MILES_PER_DEGREE_LAT * cos_lat))
    wrapped_lon = ((lon + 180.0) % 360.0) - 180.0

    return Coordinate(lat=lat, lon=wrapped_lon)


def _is_new_point(candidate: Coordinate, existing: list[Coordinate]) -> bool:
    for point in existing:
        if haversine_miles(candidate, point) < DEDUPE_DISTANCE_MILES:
            return False

    return True
