from __future__ import annotations

import math
from datetime import datetime
from typing import Any

from rest_framework import serializers

from planner.domain.corridor import MAX_CORRIDOR_POINTS
from planner.domain.route_types import Coordinate, Place
from planner.services.planner import PlanRequest


def _ensure_finite(value: float, field_name: str) -> float:
    if not math.isfinite(value):
        raise serializers.ValidationError(f"{field_name} must be a finite number.")

    return value


class PlaceSerializer(serializers.Serializer):
    label = serializers.CharField(max_length=300, allow_blank=False, trim_whitespace=True)
    lat = serializers.FloatField(min_value=-90.0, max_value=90.0)
    lon = serializers.FloatField(min_value=-180.0, max_value=180.0)

    def validate_lat(self, value: float) -> float:
        return _ensure_finite(value, "Latitude")

    def validate_lon(self, value: float) -> float:
        return _ensure_finite(value, "Longitude")


class PlanRequestSerializer(serializers.Serializer):
    origin = PlaceSerializer()
    destination = PlaceSerializer()
    departure_local = serializers.CharField(
        required=False,
        allow_null=True,
        allow_blank=True,
        trim_whitespace=True,
        max_length=40,
    )
    load_lb = serializers.FloatField(min_value=0.0, max_value=1_000_000.0)
    interval_mi = serializers.ChoiceField(choices=(10, 25, 50))

    def validate_load_lb(self, value: float) -> float:
        return _ensure_finite(value, "Load weight")

    def to_plan_request(self) -> PlanRequest:
        data = self.validated_data
        origin = _place_from_validated(data["origin"])
        destination = _place_from_validated(data["destination"])
        departure = data.get("departure_local")
        if isinstance(departure, str) and not departure.strip():
            departure = None

        return PlanRequest(
            origin=origin,
            destination=destination,
            departure_local=departure,
            load_lb=float(data["load_lb"]),
            interval_mi=int(data["interval_mi"]),
        )


class PointSerializer(serializers.Serializer):
    lat = serializers.FloatField(min_value=-90.0, max_value=90.0)
    lon = serializers.FloatField(min_value=-180.0, max_value=180.0)

    def validate_lat(self, value: float) -> float:
        return _ensure_finite(value, "Latitude")

    def validate_lon(self, value: float) -> float:
        return _ensure_finite(value, "Longitude")


class HeatmapRequestSerializer(serializers.Serializer):
    points = serializers.ListField(
        child=PointSerializer(),
        allow_empty=False,
        max_length=MAX_CORRIDOR_POINTS,
    )
    departure_utc = serializers.CharField(max_length=40)
    load_lb = serializers.FloatField(min_value=0.0, max_value=1_000_000.0)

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

    def to_points(self) -> list[Coordinate]:
        return [
            Coordinate(lat=float(point["lat"]), lon=float(point["lon"]))
            for point in self.validated_data["points"]
        ]


def _place_from_validated(data: dict[str, Any]) -> Place:
    return Place(
        label=str(data["label"]).strip(),
        lat=float(data["lat"]),
        lon=float(data["lon"]),
    )
