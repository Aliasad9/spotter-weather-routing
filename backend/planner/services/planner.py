from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import datetime, timedelta, timezone

from planner.domain.assessment_types import (
    CheckpointAssessment,
    PlannedTrip,
    RoutePlan,
)
from planner.domain.corridor import build_corridor_grid
from planner.domain.errors import (
    InvalidTripInput,
    RouteNotFound,
    WeatherDataUnavailable,
)
from planner.domain.recommendation import rank_routes, summarize_route
from planner.domain.risk import assess_weather, validate_load_lb
from planner.domain.route_types import Place
from planner.domain.sampling import (
    haversine_miles,
    sample_route,
    validate_spacing_mi,
)
from planner.domain.weather import interpolate_reading
from planner.providers.protocols import RoutingProvider, WeatherProvider
from planner.services.departure import forecast_date_range, resolve_departure

MIN_ORIGIN_DESTINATION_MILES = 0.1
HEATMAP_HOURS_AHEAD = 48


@dataclass(frozen=True)
class PlanRequest:
    origin: Place
    destination: Place
    departure_local: str | None
    load_lb: float
    interval_mi: int


def plan_trip(
    request: PlanRequest,
    *,
    ors: RoutingProvider,
    weather: WeatherProvider,
    now_utc: datetime | None = None,
) -> PlannedTrip:
    now = now_utc or datetime.now(timezone.utc)
    if now.tzinfo is None:
        raise ValueError("now_utc must be timezone-aware.")

    origin = request.origin.coordinate
    destination = request.destination.coordinate
    if haversine_miles(origin, destination) < MIN_ORIGIN_DESTINATION_MILES:
        raise InvalidTripInput("Origin and destination must be different places.")
    validate_spacing_mi(request.interval_mi)
    validate_load_lb(request.load_lb)

    resolved = resolve_departure(request.departure_local, origin, now)
    raw_paths = ors.directions(origin, destination)
    if not raw_paths:
        raise RouteNotFound("No truck route found between these locations.")

    paths = tuple(
        replace(path, route_id=f"route-{index}")
        for index, path in enumerate(raw_paths[:3], start=1)
    )
    sampled_routes = [sample_route(path, resolved.utc, request.interval_mi) for path in paths]
    checkpoint_coordinates = [
        checkpoint.coordinate for sampled in sampled_routes for checkpoint in sampled.checkpoints
    ]
    max_eta = max(
        checkpoint.eta for sampled in sampled_routes for checkpoint in sampled.checkpoints
    )
    forecast_end = max(max_eta, resolved.utc + timedelta(hours=HEATMAP_HOURS_AHEAD))
    start_date, end_date = forecast_date_range(resolved.utc, forecast_end, now)
    series_list = weather.hourly_forecast(
        checkpoint_coordinates, start_date=start_date, end_date=end_date
    )
    if len(series_list) != len(checkpoint_coordinates):
        raise WeatherDataUnavailable("Weather service returned an unexpected number of forecasts.")

    cursor = 0
    route_plans: list[RoutePlan] = []
    for sampled in sampled_routes:
        assessments: list[CheckpointAssessment] = []
        for checkpoint in sampled.checkpoints:
            reading = interpolate_reading(series_list[cursor], checkpoint.eta)
            cursor += 1
            risk = assess_weather(
                wind_mph=reading.wind_mph,
                rain_in_hr=reading.rain_in_hr,
                snow_in_hr=reading.snow_in_hr,
                load_lb=request.load_lb,
            )
            assessments.append(
                CheckpointAssessment(checkpoint=checkpoint, weather=reading, risk=risk)
            )
        checkpoints = tuple(assessments)
        route_plans.append(
            RoutePlan(
                route_id=sampled.path.route_id,
                rank=0,
                recommended=False,
                path=sampled.path,
                checkpoints=checkpoints,
                summary=summarize_route(sampled.path, checkpoints),
            )
        )

    ranked, recommendation = rank_routes(tuple(route_plans))
    corridor = build_corridor_grid(tuple(plan.path for plan in ranked))

    return PlannedTrip(
        origin=request.origin,
        destination=request.destination,
        departure=resolved,
        load_lb=request.load_lb,
        interval_mi=request.interval_mi,
        routes=ranked,
        recommendation=recommendation,
        corridor=corridor,
    )
