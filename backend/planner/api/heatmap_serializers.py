from __future__ import annotations

import math
from datetime import datetime
from typing import Any

from rest_framework import serializers

from planner.domain.assessment_types import CorridorCell, CorridorGrid
from planner.domain.corridor import MAX_CORRIDOR_CELLS
from planner.domain.route_types import Coordinate

MAX_GRID_CELLS = 20_000


def _ensure_finite(value: float, field_name: str) -> float:
    if not math.isfinite(value):
        raise serializers.ValidationError(f"{field_name} must be a finite number.")

    return value


class GridSerializer(serializers.Serializer):
    west = serializers.FloatField(min_value=-180.0, max_value=180.0)
    east = serializers.FloatField(min_value=-180.0, max_value=180.0)
    south = serializers.FloatField(min_value=-85.0, max_value=85.0)
    north = serializers.FloatField(min_value=-85.0, max_value=85.0)
    rows = serializers.IntegerField(min_value=1, max_value=500)
    cols = serializers.IntegerField(min_value=1, max_value=500)
    buffer_miles = serializers.FloatField(min_value=1.0, max_value=100.0)

    def validate_west(self, value: float) -> float:
        return _ensure_finite(value, "West bound")

    def validate_east(self, value: float) -> float:
        return _ensure_finite(value, "East bound")

    def validate_south(self, value: float) -> float:
        return _ensure_finite(value, "South bound")

    def validate_north(self, value: float) -> float:
        return _ensure_finite(value, "North bound")

    def validate_buffer_miles(self, value: float) -> float:
        return _ensure_finite(value, "Corridor buffer")

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        if attrs["west"] >= attrs["east"] or attrs["south"] >= attrs["north"]:
            raise serializers.ValidationError("Grid bounds are inverted.")
        if attrs["rows"] * attrs["cols"] > MAX_GRID_CELLS:
            raise serializers.ValidationError("Grid contains too many cells.")

        return attrs


class CorridorCellSerializer(serializers.Serializer):
    row = serializers.IntegerField(min_value=0)
    col = serializers.IntegerField(min_value=0)
    lat = serializers.FloatField(min_value=-90.0, max_value=90.0)
    lon = serializers.FloatField(min_value=-180.0, max_value=180.0)

    def validate_lat(self, value: float) -> float:
        return _ensure_finite(value, "Latitude")

    def validate_lon(self, value: float) -> float:
        return _ensure_finite(value, "Longitude")


class CorridorSerializer(serializers.Serializer):
    grid = GridSerializer()
    cells = serializers.ListField(
        child=CorridorCellSerializer(),
        allow_empty=False,
        max_length=MAX_CORRIDOR_CELLS,
    )

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        grid = attrs["grid"]
        seen: set[tuple[int, int]] = set()
        lat_cell = (grid["north"] - grid["south"]) / grid["rows"]
        lon_cell = (grid["east"] - grid["west"]) / grid["cols"]
        for cell in attrs["cells"]:
            row = cell["row"]
            col = cell["col"]
            if row >= grid["rows"] or col >= grid["cols"]:
                raise serializers.ValidationError(
                    {"cells": ["A corridor cell lies outside the grid bounds."]}
                )
            if (row, col) in seen:
                raise serializers.ValidationError(
                    {"cells": ["Corridor cells must have unique row/col positions."]}
                )
            expected_lat = grid["south"] + (row + 0.5) * lat_cell
            expected_lon = grid["west"] + (col + 0.5) * lon_cell
            lat_tol = max(1e-4, lat_cell * 0.05)
            lon_tol = max(1e-4, lon_cell * 0.05)
            if (
                abs(cell["lat"] - expected_lat) > lat_tol
                or abs(cell["lon"] - expected_lon) > lon_tol
            ):
                raise serializers.ValidationError(
                    {"cells": ["A corridor cell coordinate does not match its grid position."]}
                )
            seen.add((row, col))

        return attrs


class HeatmapRequestSerializer(serializers.Serializer):
    corridor = CorridorSerializer()
    departure_utc = serializers.CharField(max_length=40)
    load_lb = serializers.FloatField(min_value=0.0)

    def validate_departure_utc(self, value: str) -> datetime:
        try:
            parsed = datetime.fromisoformat(value.strip())
        except ValueError as exc:
            raise serializers.ValidationError("Departure must be an ISO-8601 timestamp.") from exc
        if parsed.tzinfo is None:
            raise serializers.ValidationError("Departure must include a timezone offset.")

        return parsed

    def validate_load_lb(self, value: float) -> float:
        return _ensure_finite(value, "Load weight")

    def to_corridor_grid(self) -> CorridorGrid:
        corridor = self.validated_data["corridor"]
        grid = corridor["grid"]
        cells = tuple(
            CorridorCell(
                row=int(cell["row"]),
                col=int(cell["col"]),
                coordinate=Coordinate(
                    lat=float(cell["lat"]),
                    lon=float(cell["lon"]),
                ),
            )
            for cell in corridor["cells"]
        )

        return CorridorGrid(
            west=float(grid["west"]),
            east=float(grid["east"]),
            south=float(grid["south"]),
            north=float(grid["north"]),
            rows=int(grid["rows"]),
            cols=int(grid["cols"]),
            buffer_miles=float(grid["buffer_miles"]),
            cells=cells,
        )
