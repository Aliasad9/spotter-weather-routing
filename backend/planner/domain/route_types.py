from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import datetime

from planner.domain.errors import InvalidTripInput


@dataclass(frozen=True)
class Coordinate:
    lat: float
    lon: float

    def __post_init__(self) -> None:
        if not (math.isfinite(self.lat) and math.isfinite(self.lon)):
            raise InvalidTripInput("Coordinates must be finite numbers.")
        if not (-90.0 <= self.lat <= 90.0 and -180.0 <= self.lon <= 180.0):
            raise InvalidTripInput("Coordinates are outside valid latitude/longitude bounds.")


@dataclass(frozen=True)
class Place:
    label: str
    lat: float
    lon: float

    @property
    def coordinate(self) -> Coordinate:
        return Coordinate(lat=self.lat, lon=self.lon)


@dataclass(frozen=True)
class RoutePath:
    route_id: str
    coordinates: tuple[Coordinate, ...]
    distance_mi: float
    duration_min: float

    def __post_init__(self) -> None:
        if len(self.coordinates) < 2:
            raise InvalidTripInput("A route needs at least two geometry points.")
        if not math.isfinite(self.distance_mi) or self.distance_mi <= 0:
            raise InvalidTripInput("Route distance must be a positive number.")
        if not math.isfinite(self.duration_min) or self.duration_min <= 0:
            raise InvalidTripInput("Route duration must be a positive number.")


@dataclass(frozen=True)
class SampledCheckpoint:
    index: int
    coordinate: Coordinate
    distance_mi: float
    segment_miles: float
    eta: datetime


@dataclass(frozen=True)
class SampledRoute:
    path: RoutePath
    checkpoints: tuple[SampledCheckpoint, ...]
