from datetime import UTC, datetime, timedelta

from planner.domain.assessment_types import (
    CheckpointAssessment,
    RoutePlan,
)
from planner.domain.recommendation import summarize_route
from planner.domain.risk import RiskAssessment, RiskLevel
from planner.domain.route_types import Coordinate, RoutePath, SampledCheckpoint
from planner.domain.weather import WeatherReading

START = datetime(2026, 12, 29, 12, 0, tzinfo=UTC)
NEUTRAL_WEATHER = WeatherReading(wind_mph=0.0, rain_in_hr=0.0, snow_in_hr=0.0)


def assessment(risk: RiskLevel, segment: float, index: int) -> CheckpointAssessment:
    checkpoint = SampledCheckpoint(
        index=index,
        coordinate=Coordinate(40.0, -105.0),
        distance_mi=float(index),
        segment_miles=segment,
        eta=START + timedelta(hours=index),
    )
    risk_assessment = RiskAssessment(
        wind_base=risk,
        wind_adjusted=risk,
        rain=RiskLevel.LOW,
        snow=RiskLevel.LOW,
        overall=risk,
    )

    return CheckpointAssessment(
        checkpoint=checkpoint, weather=NEUTRAL_WEATHER, risk=risk_assessment
    )


def plan(route_id: str, segments: list[tuple[RiskLevel, float]], duration: float) -> RoutePlan:
    checkpoints = tuple(
        assessment(risk, segment, index) for index, (risk, segment) in enumerate(segments)
    )
    path = RoutePath(
        route_id=route_id,
        coordinates=(Coordinate(40.0, -105.0), Coordinate(41.0, -105.0)),
        distance_mi=sum(segment for _, segment in segments) or 1.0,
        duration_min=duration,
    )

    return RoutePlan(
        route_id=route_id,
        rank=0,
        recommended=False,
        path=path,
        checkpoints=checkpoints,
        summary=summarize_route(path, checkpoints),
    )
