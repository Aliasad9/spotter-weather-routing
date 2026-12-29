from __future__ import annotations

import math

from planner.domain.assessment_types import CorridorCell, CorridorGrid
from planner.domain.route_types import Coordinate, RoutePath
from planner.domain.sampling import (
    cumulative_distances,
    haversine_miles,
    point_at_distance,
)

MILES_PER_DEGREE_LAT = 69.172
CORRIDOR_BUFFER_MILES = 25.0
GRID_PADDING_MILES = 12.0
TARGET_CORRIDOR_CELLS = 200
MAX_CORRIDOR_CELLS = 250
MIN_CELL_SIZE_MILES = 2.0
MAX_CELL_SIZE_MILES = 30.0
ROUTE_SAMPLE_SPACING_MILES = 4.0
CELL_TOLERANCE_MILES = 0.75
GRID_PADDING_EPSILON = 0.5
MAX_MERCATOR_LAT = 85.0


def build_corridor_grid(
    routes: tuple[RoutePath, ...],
    *,
    buffer_miles: float = CORRIDOR_BUFFER_MILES,
    max_cells: int = MAX_CORRIDOR_CELLS,
    target_cells: int = TARGET_CORRIDOR_CELLS,
) -> CorridorGrid:
    if not routes:
        return CorridorGrid(
            west=0.0,
            east=0.0,
            south=0.0,
            north=0.0,
            rows=0,
            cols=0,
            buffer_miles=buffer_miles,
            cells=(),
        )
    if max_cells < 1:
        raise ValueError("max_cells must be positive.")

    lats = [point.lat for route in routes for point in route.coordinates]
    lons = [point.lon for route in routes for point in route.coordinates]
    mid_lat = (min(lats) + max(lats)) / 2
    cos_mid = max(0.1, math.cos(math.radians(mid_lat)))
    bounds_pad = buffer_miles + GRID_PADDING_MILES
    lat_pad = bounds_pad / MILES_PER_DEGREE_LAT
    lon_pad = bounds_pad / (MILES_PER_DEGREE_LAT * cos_mid)
    south = max(-MAX_MERCATOR_LAT, min(lats) - lat_pad)
    north = min(MAX_MERCATOR_LAT, max(lats) + lat_pad)
    west = max(-180.0, min(lons) - lon_pad)
    east = min(180.0, max(lons) + lon_pad)

    total_length = sum(route.distance_mi for route in routes)
    area_estimate = max(total_length * 2 * buffer_miles, 1.0)
    spacing = min(
        max(math.sqrt(area_estimate / target_cells), MIN_CELL_SIZE_MILES),
        MAX_CELL_SIZE_MILES,
    )
    sample_points = _route_sample_points(routes)

    grid = CorridorGrid(
        west=west,
        east=east,
        south=south,
        north=north,
        rows=0,
        cols=0,
        buffer_miles=buffer_miles,
        cells=(),
    )
    for _ in range(30):
        grid = _build_grid(
            west=west,
            east=east,
            south=south,
            north=north,
            spacing_miles=spacing,
            buffer_miles=buffer_miles,
            sample_points=sample_points,
        )
        if len(grid.cells) <= max_cells:
            return grid
        spacing *= 1.2

    return grid


def _build_grid(
    *,
    west: float,
    east: float,
    south: float,
    north: float,
    spacing_miles: float,
    buffer_miles: float,
    sample_points: tuple[Coordinate, ...],
) -> CorridorGrid:
    lat_span = max(1e-6, north - south)
    lon_span = max(1e-6, east - west)
    mid_lat = (south + north) / 2
    cos_mid = max(0.1, math.cos(math.radians(mid_lat)))
    lat_step = spacing_miles / MILES_PER_DEGREE_LAT
    lon_step = spacing_miles / (MILES_PER_DEGREE_LAT * cos_mid)
    rows = max(1, math.ceil(lat_span / lat_step))
    cols = max(1, math.ceil(lon_span / lon_step))
    cell_lat = lat_span / rows
    cell_lon = lon_span / cols
    valid: set[int] = set()

    for point in sample_points:
        cos_point = max(0.2, math.cos(math.radians(point.lat)))
        lat_radius = buffer_miles / MILES_PER_DEGREE_LAT
        lon_radius = buffer_miles / (MILES_PER_DEGREE_LAT * cos_point)
        row_lo = max(
            0,
            math.floor(((point.lat - lat_radius) - south) / cell_lat - 0.5) - 1,
        )
        row_hi = min(
            rows - 1,
            math.ceil(((point.lat + lat_radius) - south) / cell_lat - 0.5) + 1,
        )
        col_lo = max(
            0,
            math.floor(((point.lon - lon_radius) - west) / cell_lon - 0.5) - 1,
        )
        col_hi = min(
            cols - 1,
            math.ceil(((point.lon + lon_radius) - west) / cell_lon - 0.5) + 1,
        )
        for row in range(row_lo, row_hi + 1):
            lat = south + (row + 0.5) * cell_lat
            if not (-MAX_MERCATOR_LAT <= lat <= MAX_MERCATOR_LAT):
                continue
            for col in range(col_lo, col_hi + 1):
                index = row * cols + col
                if index in valid:
                    continue
                lon = west + (col + 0.5) * cell_lon
                distance = haversine_miles(point, Coordinate(lat=lat, lon=lon))
                if distance <= buffer_miles + CELL_TOLERANCE_MILES:
                    valid.add(index)

    cells = tuple(
        CorridorCell(
            row=row,
            col=col,
            coordinate=Coordinate(
                lat=south + (row + 0.5) * cell_lat,
                lon=west + (col + 0.5) * cell_lon,
            ),
        )
        for row in range(rows)
        for col in range(cols)
        if row * cols + col in valid
    )

    return CorridorGrid(
        west=west,
        east=east,
        south=south,
        north=north,
        rows=rows,
        cols=cols,
        buffer_miles=buffer_miles,
        cells=cells,
    )


def _route_sample_points(
    routes: tuple[RoutePath, ...],
) -> tuple[Coordinate, ...]:
    points: list[Coordinate] = []
    for route in routes:
        cumulative = cumulative_distances(route.coordinates)
        total = cumulative[-1]
        if total <= 0:
            continue
        positions = [0.0]
        next_distance = ROUTE_SAMPLE_SPACING_MILES
        while next_distance < total - 1e-9:
            positions.append(next_distance)
            next_distance += ROUTE_SAMPLE_SPACING_MILES
        if total - positions[-1] > 1e-9:
            positions.append(total)
        for distance in positions:
            points.append(point_at_distance(route.coordinates, cumulative, distance))

    return tuple(points)
