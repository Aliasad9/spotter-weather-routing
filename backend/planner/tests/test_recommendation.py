from datetime import datetime, timedelta, timezone

import pytest
from planner.domain.assessment_types import (
    CheckpointAssessment,
    RoutePlan,
)
from planner.domain.recommendation import (
    NO_TRAVEL_WARNING,
    rank_routes,
    summarize_route,
)
from planner.domain.risk import RiskAssessment, RiskLevel
from planner.domain.route_types import Coordinate, RoutePath, SampledCheckpoint
from planner.domain.weather import WeatherReading

START = datetime(2026, 12, 29, 12, 0, tzinfo=timezone.utc)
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


def test_summary_counts_miles_by_risk_and_distance_weighted_average() -> None:
    route = plan(
        "route-1",
        [
            (RiskLevel.LOW, 0.0),
            (RiskLevel.LOW, 50.0),
            (RiskLevel.HIGH, 25.0),
            (RiskLevel.SEVERE, 25.0),
        ],
        duration=100.0,
    )

    summary = route.summary

    assert summary.low_miles == pytest.approx(50.0)
    assert summary.high_miles == pytest.approx(25.0)
    assert summary.severe_miles == pytest.approx(25.0)
    assert summary.no_travel_miles == 0.0
    assert summary.avg_risk == pytest.approx((0 * 50 + 2 * 25 + 3 * 25) / 100)
    assert summary.arrival_utc == START + timedelta(hours=3)


def test_ranks_fewest_no_travel_miles_first() -> None:
    clean = plan("clean", [(RiskLevel.LOW, 0.0), (RiskLevel.SEVERE, 100.0)], 100.0)
    blocked = plan("blocked", [(RiskLevel.LOW, 0.0), (RiskLevel.NO_TRAVEL, 1.0)], 50.0)

    ranked, recommendation = rank_routes((blocked, clean))

    assert [route.route_id for route in ranked] == ["clean", "blocked"]
    assert ranked[0].recommended is True
    assert ranked[0].rank == 1
    assert recommendation.route_id == "clean"
    assert recommendation.warning is None


def test_ranks_fewest_severe_then_high_then_avg_risk_then_duration() -> None:
    a = plan(
        "a",
        [(RiskLevel.LOW, 0.0), (RiskLevel.SEVERE, 10.0), (RiskLevel.HIGH, 0.0)],
        90.0,
    )
    b = plan(
        "b",
        [(RiskLevel.LOW, 0.0), (RiskLevel.SEVERE, 5.0), (RiskLevel.HIGH, 30.0)],
        120.0,
    )
    c = plan(
        "c",
        [(RiskLevel.LOW, 0.0), (RiskLevel.HIGH, 5.0), (RiskLevel.MODERATE, 20.0)],
        180.0,
    )

    ranked, _ = rank_routes((a, b, c))

    assert [route.route_id for route in ranked] == ["c", "b", "a"]


def test_ties_use_duration_then_route_id() -> None:
    slow = plan("slow", [(RiskLevel.LOW, 0.0), (RiskLevel.LOW, 50.0)], 120.0)
    fast = plan("fast", [(RiskLevel.LOW, 0.0), (RiskLevel.LOW, 50.0)], 80.0)
    fast_alt = plan("fast-alt", [(RiskLevel.LOW, 0.0), (RiskLevel.LOW, 50.0)], 80.0)

    ranked, _ = rank_routes((slow, fast_alt, fast))

    assert [route.route_id for route in ranked] == ["fast", "fast-alt", "slow"]


def test_all_no_travel_routes_emit_warning() -> None:
    first = plan("first", [(RiskLevel.LOW, 0.0), (RiskLevel.NO_TRAVEL, 5.0)], 60.0)
    second = plan("second", [(RiskLevel.LOW, 0.0), (RiskLevel.NO_TRAVEL, 20.0)], 60.0)

    ranked, recommendation = rank_routes((first, second))

    assert ranked[0].route_id == "first"
    assert recommendation.warning == NO_TRAVEL_WARNING


def test_reasons_describe_recommended_route_highlights() -> None:
    best = plan("best", [(RiskLevel.LOW, 0.0), (RiskLevel.LOW, 100.0)], 95.0)
    other = plan("other", [(RiskLevel.LOW, 0.0), (RiskLevel.LOW, 100.0)], 110.0)

    _, recommendation = rank_routes((other, best))

    assert "Zero No-Travel miles" in recommendation.reasons
    assert "Zero Severe miles" in recommendation.reasons
    assert "Lowest average risk score: 0.00" in recommendation.reasons
    assert "Shortest travel time: 1h 35m" in recommendation.reasons
