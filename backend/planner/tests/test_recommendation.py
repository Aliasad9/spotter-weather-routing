from datetime import timedelta

import pytest
from planner.domain.recommendation import (
    NO_TRAVEL_NOTE,
    NO_TRAVEL_WARNING,
    rank_routes,
)
from planner.domain.risk import RiskLevel
from recommendation_fakes import START, plan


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


def test_ranks_fewer_severe_miles_before_no_travel_miles() -> None:
    clean = plan("clean", [(RiskLevel.LOW, 0.0), (RiskLevel.SEVERE, 100.0)], 100.0)
    blocked = plan("blocked", [(RiskLevel.LOW, 0.0), (RiskLevel.NO_TRAVEL, 1.0)], 50.0)

    ranked, recommendation = rank_routes((blocked, clean))

    assert [route.route_id for route in ranked] == ["blocked", "clean"]
    assert ranked[0].recommended is True
    assert ranked[0].rank == 1
    assert recommendation.route_id == "blocked"
    assert recommendation.warning == NO_TRAVEL_NOTE


def test_ranks_fewest_severe_then_high_then_avg_risk_then_duration() -> None:
    a = plan(
        "a",
        [
            (RiskLevel.LOW, 0.0),
            (RiskLevel.SEVERE, 10.0),
            (RiskLevel.HIGH, 0.0),
            (RiskLevel.LOW, 20.0),
        ],
        90.0,
    )
    b = plan(
        "b",
        [
            (RiskLevel.LOW, 0.0),
            (RiskLevel.SEVERE, 5.0),
            (RiskLevel.HIGH, 0.0),
            (RiskLevel.HIGH, 30.0),
        ],
        120.0,
    )
    c = plan(
        "c",
        [
            (RiskLevel.LOW, 0.0),
            (RiskLevel.HIGH, 0.0),
            (RiskLevel.HIGH, 10.0),
            (RiskLevel.HIGH, 20.0),
        ],
        180.0,
    )

    ranked, _ = rank_routes((a, b, c))

    assert [route.route_id for route in ranked] == ["c", "b", "a"]
    assert ranked[0].summary.severe_miles < ranked[1].summary.severe_miles
    assert ranked[1].summary.severe_miles < ranked[2].summary.severe_miles


def test_ties_use_duration_then_route_id() -> None:
    segments = [
        (RiskLevel.LOW, 0.0),
        (RiskLevel.LOW, 25.0),
        (RiskLevel.LOW, 25.0),
        (RiskLevel.LOW, 25.0),
    ]
    slow = plan("slow", segments, 120.0)
    fast = plan("fast", segments, 80.0)
    fast_alt = plan("fast-alt", segments, 80.0)

    ranked, _ = rank_routes((slow, fast_alt, fast))

    assert [route.route_id for route in ranked] == ["fast", "fast-alt", "slow"]


def test_all_no_travel_routes_emit_warning() -> None:
    first = plan(
        "first",
        [
            (RiskLevel.LOW, 0.0),
            (RiskLevel.LOW, 1.0),
            (RiskLevel.SEVERE, 1.0),
            (RiskLevel.NO_TRAVEL, 2.0),
        ],
        60.0,
    )
    second = plan(
        "second",
        [
            (RiskLevel.LOW, 0.0),
            (RiskLevel.LOW, 1.0),
            (RiskLevel.SEVERE, 2.0),
            (RiskLevel.NO_TRAVEL, 3.0),
        ],
        70.0,
    )

    ranked, recommendation = rank_routes((first, second))

    assert ranked[0].route_id == "first"
    assert recommendation.warning == NO_TRAVEL_WARNING


def test_reasons_describe_recommended_route_highlights() -> None:
    best_segments = [
        (RiskLevel.LOW, 0.0),
        (RiskLevel.LOW, 25.0),
        (RiskLevel.LOW, 25.0),
        (RiskLevel.LOW, 25.0),
    ]
    other_segments = [
        (RiskLevel.LOW, 0.0),
        (RiskLevel.HIGH, 25.0),
        (RiskLevel.LOW, 25.0),
        (RiskLevel.LOW, 25.0),
    ]
    best = plan("best", best_segments, 95.0)
    other = plan("other", other_segments, 110.0)

    _, recommendation = rank_routes((other, best))

    assert "Zero Severe miles" in recommendation.reasons
    assert "Zero High-risk miles" in recommendation.reasons
    assert "Lowest average risk score: 0.00" in recommendation.reasons
    assert "Shortest travel time: 1h 35m" in recommendation.reasons
    assert not any("No-Travel" in reason for reason in recommendation.reasons)


def test_reasons_do_not_claim_metrics_the_winner_does_not_lead() -> None:
    winner = plan(
        "winner",
        [
            (RiskLevel.LOW, 0.0),
            (RiskLevel.HIGH, 25.0),
            (RiskLevel.HIGH, 25.0),
            (RiskLevel.HIGH, 25.0),
            (RiskLevel.HIGH, 25.0),
        ],
        100.0,
    )
    other = plan(
        "other",
        [
            (RiskLevel.LOW, 0.0),
            (RiskLevel.SEVERE, 20.0),
            (RiskLevel.LOW, 30.0),
            (RiskLevel.LOW, 30.0),
            (RiskLevel.LOW, 20.0),
        ],
        80.0,
    )

    ranked, recommendation = rank_routes((other, winner))

    assert ranked[0].route_id == "winner"
    assert "Zero Severe miles" in recommendation.reasons
    assert not any("High-risk" in reason for reason in recommendation.reasons)
    assert not any("average risk" in reason for reason in recommendation.reasons)
    assert not any("Shortest travel time" in reason for reason in recommendation.reasons)
