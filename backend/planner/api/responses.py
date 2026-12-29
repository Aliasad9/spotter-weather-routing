from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from planner.domain.assessment_types import (
    CheckpointAssessment,
    CorridorGrid,
    HeatmapResult,
    PlannedTrip,
    RoutePlan,
)
from planner.domain.route_types import Place


def iso_utc(value: datetime) -> str:
    return value.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def build_plan_response(trip: PlannedTrip) -> dict[str, Any]:
    return {
        "origin": _place_payload(trip.origin),
        "destination": _place_payload(trip.destination),
        "departure": {
            "local": trip.departure.local_naive.isoformat(timespec="minutes"),
            "utc": iso_utc(trip.departure.utc),
            "timezone": trip.departure.timezone_name,
        },
        "load_lb": trip.load_lb,
        "interval_mi": trip.interval_mi,
        "routes": [_route_payload(route) for route in trip.routes],
        "recommendation": {
            "route_id": trip.recommendation.route_id,
            "reasons": list(trip.recommendation.reasons),
            "warning": trip.recommendation.warning,
        },
        "corridor": {
            "grid": _grid_payload(trip.corridor),
            "cells": [
                {
                    "row": cell.row,
                    "col": cell.col,
                    "lat": round(cell.coordinate.lat, 5),
                    "lon": round(cell.coordinate.lon, 5),
                }
                for cell in trip.corridor.cells
            ],
        },
    }


def build_heatmap_response(result: HeatmapResult) -> dict[str, Any]:
    return {
        "grid": _grid_payload(result.grid),
        "hours": [iso_utc(hour) for hour in result.hours],
        "cells": [
            {
                "row": cell.row,
                "col": cell.col,
                "risk": list(cell.risk_levels),
            }
            for cell in result.cells
        ],
    }


def _grid_payload(grid: CorridorGrid) -> dict[str, Any]:
    return {
        "west": round(grid.west, 5),
        "east": round(grid.east, 5),
        "south": round(grid.south, 5),
        "north": round(grid.north, 5),
        "rows": grid.rows,
        "cols": grid.cols,
        "buffer_miles": grid.buffer_miles,
    }


def _place_payload(place: Place) -> dict[str, Any]:
    return {"label": place.label, "lat": place.lat, "lon": place.lon}


def _route_payload(route: RoutePlan) -> dict[str, Any]:
    geometry = {
        "type": "LineString",
        "coordinates": [[point.lon, point.lat] for point in route.path.coordinates],
    }
    summary = route.summary

    return {
        "id": route.route_id,
        "rank": route.rank,
        "recommended": route.recommended,
        "geometry": geometry,
        "checkpoints": [_checkpoint_payload(checkpoint) for checkpoint in route.checkpoints],
        "summary": {
            "distance_mi": round(summary.distance_mi, 1),
            "duration_min": round(summary.duration_min, 1),
            "arrival_utc": iso_utc(summary.arrival_utc),
            "no_travel_miles": round(summary.no_travel_miles, 1),
            "severe_miles": round(summary.severe_miles, 1),
            "high_miles": round(summary.high_miles, 1),
            "moderate_miles": round(summary.moderate_miles, 1),
            "low_miles": round(summary.low_miles, 1),
            "avg_risk": round(summary.avg_risk, 2),
        },
    }


def _checkpoint_payload(checkpoint: CheckpointAssessment) -> dict[str, Any]:
    sampled = checkpoint.checkpoint
    weather = checkpoint.weather
    risk = checkpoint.risk

    return {
        "index": sampled.index,
        "lat": round(sampled.coordinate.lat, 5),
        "lon": round(sampled.coordinate.lon, 5),
        "distance_mi": round(sampled.distance_mi, 1),
        "segment_miles": round(sampled.segment_miles, 1),
        "eta_utc": iso_utc(sampled.eta),
        "weather": {
            "wind_mph": round(weather.wind_mph, 1),
            "rain_in_hr": round(weather.rain_in_hr, 3),
            "snow_in_hr": round(weather.snow_in_hr, 3),
        },
        "risk": {
            "wind": risk.wind_base.slug,
            "wind_adjusted": risk.wind_adjusted.slug,
            "rain": risk.rain.slug,
            "snow": risk.snow.slug,
            "overall": risk.overall.slug,
            "load_rule": risk.load_rule,
        },
    }
