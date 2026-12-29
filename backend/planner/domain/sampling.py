from __future__ import annotations

import bisect
import math
from datetime import datetime, timedelta

from planner.domain.errors import InvalidTripInput
from planner.domain.route_types import (
    Coordinate,
    RoutePath,
    SampledCheckpoint,
    SampledRoute,
)

EARTH_RADIUS_MILES = 3958.7613
CHECKPOINT_SPACINGS_MI = (10, 25, 50)
MIN_POSITION_EPSILON_MI = 1e-9


def validate_spacing_mi(spacing_mi: int) -> int:
    if spacing_mi not in CHECKPOINT_SPACINGS_MI:
        raise InvalidTripInput("Checkpoint interval must be 10, 25, or 50 miles.")

    return spacing_mi


def haversine_miles(start: Coordinate, end: Coordinate) -> float:
    lat1 = math.radians(start.lat)
    lat2 = math.radians(end.lat)
    delta_lat = lat2 - lat1
    delta_lon = math.radians(end.lon - start.lon)
    a = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin(delta_lon / 2) ** 2
    )

    return 2 * EARTH_RADIUS_MILES * math.asin(min(1.0, math.sqrt(a)))


def cumulative_distances(coordinates: tuple[Coordinate, ...]) -> list[float]:
    totals = [0.0]
    for start, end in zip(coordinates, coordinates[1:], strict=False):
        totals.append(totals[-1] + haversine_miles(start, end))

    return totals


def scaled_cumulative_distances(
    coordinates: tuple[Coordinate, ...], total_distance_mi: float
) -> list[float]:
    raw = cumulative_distances(coordinates)
    if raw[-1] <= 0:
        raise InvalidTripInput("Route geometry has zero length.")

    scale = total_distance_mi / raw[-1]

    return [distance * scale for distance in raw]


def checkpoint_positions(total_miles: float, spacing_miles: int) -> list[float]:
    validate_spacing_mi(spacing_miles)
    if not math.isfinite(total_miles) or total_miles <= 0:
        raise InvalidTripInput("Route distance must be positive.")

    positions = [0.0]
    next_distance = float(spacing_miles)
    while next_distance < total_miles - MIN_POSITION_EPSILON_MI:
        positions.append(next_distance)
        next_distance += spacing_miles

    if total_miles - positions[-1] > MIN_POSITION_EPSILON_MI:
        positions.append(total_miles)

    return positions


def point_at_distance(
    coordinates: tuple[Coordinate, ...],
    scaled_cumulative: list[float],
    distance_mi: float,
) -> Coordinate:
    if distance_mi <= 0:
        return coordinates[0]
    if distance_mi >= scaled_cumulative[-1]:
        return coordinates[-1]

    index = bisect.bisect_right(scaled_cumulative, distance_mi) - 1
    start_distance = scaled_cumulative[index]
    end_distance = scaled_cumulative[index + 1]
    span = end_distance - start_distance
    fraction = 0.0 if span <= 0 else (distance_mi - start_distance) / span
    start = coordinates[index]
    end = coordinates[index + 1]

    return Coordinate(
        lat=start.lat + (end.lat - start.lat) * fraction,
        lon=start.lon + (end.lon - start.lon) * fraction,
    )


def sample_route(path: RoutePath, departure_utc: datetime, spacing_miles: int) -> SampledRoute:
    if departure_utc.tzinfo is None:
        raise InvalidTripInput("Departure must be timezone-aware.")
    validate_spacing_mi(spacing_miles)

    scaled = scaled_cumulative_distances(path.coordinates, path.distance_mi)
    positions = checkpoint_positions(path.distance_mi, spacing_miles)
    checkpoints: list[SampledCheckpoint] = []
    total_miles = path.distance_mi

    for index, distance in enumerate(positions):
        fraction = distance / total_miles
        eta = departure_utc + timedelta(minutes=path.duration_min * fraction)
        left = 0.0 if index == 0 else (positions[index - 1] + distance) / 2.0
        right = (
            total_miles if index == len(positions) - 1 else (distance + positions[index + 1]) / 2.0
        )
        checkpoints.append(
            SampledCheckpoint(
                index=index,
                coordinate=point_at_distance(path.coordinates, scaled, distance),
                distance_mi=distance,
                segment_miles=right - left,
                eta=eta,
            )
        )

    return SampledRoute(path=path, checkpoints=tuple(checkpoints))
