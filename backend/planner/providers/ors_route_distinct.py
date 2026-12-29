from __future__ import annotations

import math
from collections.abc import Sequence

from planner.domain.route_types import Coordinate, RoutePath
from planner.domain.sampling import haversine_miles

MAX_DETOUR_DISTANCE_RATIO = 1.15
MAX_DETOUR_DURATION_RATIO = 1.25
DISTINCT_MILES = 3.0
DISTINCT_SAMPLES = 17
DISTINCT_MIN_POINTS = 2
MILES_PER_DEGREE = 69.172


def within_detour_bounds(candidate: RoutePath, direct: RoutePath) -> bool:
    return (
        candidate.distance_mi <= direct.distance_mi * MAX_DETOUR_DISTANCE_RATIO
        and candidate.duration_min <= direct.duration_min * MAX_DETOUR_DURATION_RATIO
    )


def routes_distinct(candidate: RoutePath, existing: Sequence[RoutePath]) -> bool:
    existing_samples = [_sample_points(path) for path in existing]
    if not any(len(samples) >= 2 for samples in existing_samples):
        return True
    far_points = sum(
        1
        for point in _sample_points(candidate)
        if all(
            _distance_to_polyline_miles(point, samples) >= DISTINCT_MILES
            for samples in existing_samples
        )
    )
    return far_points >= DISTINCT_MIN_POINTS


def _distance_to_polyline_miles(point: Coordinate, samples: Sequence[Coordinate]) -> float:
    if len(samples) < 2:
        return min(haversine_miles(point, sample) for sample in samples)
    return min(
        _point_segment_miles(point, start, end)
        for start, end in zip(samples, samples[1:], strict=False)
    )


def _point_segment_miles(point: Coordinate, start: Coordinate, end: Coordinate) -> float:
    cos_lat = math.cos(math.radians(point.lat))
    px, py = point.lon * cos_lat * MILES_PER_DEGREE, point.lat * MILES_PER_DEGREE
    ax, ay = start.lon * cos_lat * MILES_PER_DEGREE, start.lat * MILES_PER_DEGREE
    bx, by = end.lon * cos_lat * MILES_PER_DEGREE, end.lat * MILES_PER_DEGREE
    dx, dy = bx - ax, by - ay
    length_sq = dx * dx + dy * dy
    ratio = (
        0.0 if length_sq == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / length_sq))
    )
    nearest_x = ax + ratio * dx
    nearest_y = ay + ratio * dy
    return math.hypot(px - nearest_x, py - nearest_y)


def _sample_points(path: RoutePath, count: int = DISTINCT_SAMPLES) -> list[Coordinate]:
    coordinates = path.coordinates
    if len(coordinates) < 2:
        return list(coordinates)
    cumulative = [0.0]
    for start, end in zip(coordinates, coordinates[1:], strict=False):
        cumulative.append(cumulative[-1] + haversine_miles(start, end))
    total = cumulative[-1]
    if total <= 0:
        return list(coordinates)
    samples: list[Coordinate] = []
    for index in range(1, count + 1):
        target = total * index / (count + 1)
        segment = max(0, min(len(coordinates) - 2, _segment_for(cumulative, target)))
        start_distance = cumulative[segment]
        span = cumulative[segment + 1] - start_distance
        ratio = 0.0 if span <= 0 else (target - start_distance) / span
        start = coordinates[segment]
        end = coordinates[segment + 1]
        samples.append(
            Coordinate(
                lat=start.lat + (end.lat - start.lat) * ratio,
                lon=start.lon + (end.lon - start.lon) * ratio,
            )
        )
    return samples


def _segment_for(cumulative: Sequence[float], target: float) -> int:
    for index in range(len(cumulative) - 1):
        if cumulative[index + 1] >= target:
            return index
    return len(cumulative) - 2
