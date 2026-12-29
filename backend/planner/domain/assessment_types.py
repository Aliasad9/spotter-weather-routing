from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from planner.domain.risk import RiskAssessment
from planner.domain.route_types import (
    Coordinate,
    Place,
    RoutePath,
    SampledCheckpoint,
)
from planner.domain.weather import WeatherReading


@dataclass(frozen=True)
class CheckpointAssessment:
    checkpoint: SampledCheckpoint
    weather: WeatherReading
    risk: RiskAssessment


@dataclass(frozen=True)
class RouteSummary:
    distance_mi: float
    duration_min: float
    arrival_utc: datetime
    no_travel_miles: float
    severe_miles: float
    high_miles: float
    moderate_miles: float
    low_miles: float
    avg_risk: float


@dataclass(frozen=True)
class RoutePlan:
    route_id: str
    rank: int
    recommended: bool
    path: RoutePath
    checkpoints: tuple[CheckpointAssessment, ...]
    summary: RouteSummary


@dataclass(frozen=True)
class Recommendation:
    route_id: str
    reasons: tuple[str, ...]
    warning: str | None = None


@dataclass(frozen=True)
class ResolvedDeparture:
    local_naive: datetime
    utc: datetime
    timezone_name: str


@dataclass(frozen=True)
class CorridorCell:
    row: int
    col: int
    coordinate: Coordinate


@dataclass(frozen=True)
class CorridorGrid:
    west: float
    east: float
    south: float
    north: float
    rows: int
    cols: int
    buffer_miles: float
    cells: tuple[CorridorCell, ...]


@dataclass(frozen=True)
class HeatmapCell:
    row: int
    col: int
    risk_levels: tuple[int, ...]


@dataclass(frozen=True)
class HeatmapResult:
    grid: CorridorGrid
    hours: tuple[datetime, ...]
    cells: tuple[HeatmapCell, ...]


@dataclass(frozen=True)
class PlannedTrip:
    origin: Place
    destination: Place
    departure: ResolvedDeparture
    load_lb: float
    interval_mi: int
    routes: tuple[RoutePlan, ...]
    recommendation: Recommendation
    corridor: CorridorGrid
