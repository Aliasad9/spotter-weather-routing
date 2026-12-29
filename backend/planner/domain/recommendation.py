from __future__ import annotations

from dataclasses import replace

from planner.domain.assessment_types import (
    CheckpointAssessment,
    Recommendation,
    RoutePlan,
    RouteSummary,
)
from planner.domain.errors import InvalidTripInput
from planner.domain.risk import RiskLevel
from planner.domain.route_types import RoutePath

NO_TRAVEL_WARNING = "No route avoids No Travel conditions. Showing the least risky option."


def summarize_route(path: RoutePath, checkpoints: tuple[CheckpointAssessment, ...]) -> RouteSummary:
    if not checkpoints:
        raise InvalidTripInput("A route must include at least one checkpoint.")

    miles_by_risk = {level: 0.0 for level in RiskLevel}
    for assessment in checkpoints:
        segment = assessment.checkpoint.segment_miles
        if segment < 0:
            raise InvalidTripInput("Checkpoint segment miles cannot be negative.")
        miles_by_risk[assessment.risk.overall] += segment

    total_miles = sum(miles_by_risk.values())
    weighted_risk = sum(int(level) * miles_by_risk[level] for level in RiskLevel)
    avg_risk = weighted_risk / total_miles if total_miles > 0 else 0.0

    return RouteSummary(
        distance_mi=path.distance_mi,
        duration_min=path.duration_min,
        arrival_utc=checkpoints[-1].checkpoint.eta,
        no_travel_miles=miles_by_risk[RiskLevel.NO_TRAVEL],
        severe_miles=miles_by_risk[RiskLevel.SEVERE],
        high_miles=miles_by_risk[RiskLevel.HIGH],
        moderate_miles=miles_by_risk[RiskLevel.MODERATE],
        low_miles=miles_by_risk[RiskLevel.LOW],
        avg_risk=avg_risk,
    )


def rank_routes(
    plans: tuple[RoutePlan, ...],
) -> tuple[tuple[RoutePlan, ...], Recommendation]:
    if not plans:
        raise InvalidTripInput("At least one route is required.")

    ordered = sorted(plans, key=_rank_key)
    ranked = tuple(
        replace(plan, rank=index + 1, recommended=index == 0) for index, plan in enumerate(ordered)
    )
    top = ranked[0]
    recommendation = Recommendation(
        route_id=top.route_id,
        reasons=_build_reasons(top, ranked[1:]),
        warning=(NO_TRAVEL_WARNING if top.summary.no_travel_miles > 0 else None),
    )

    return ranked, recommendation


def _rank_key(plan: RoutePlan) -> tuple[float, float, float, float, float, str]:
    summary = plan.summary

    return (
        round(summary.no_travel_miles, 6),
        round(summary.severe_miles, 6),
        round(summary.high_miles, 6),
        round(summary.avg_risk, 9),
        round(plan.path.duration_min, 6),
        plan.route_id,
    )


def _build_reasons(top: RoutePlan, others: tuple[RoutePlan, ...]) -> tuple[str, ...]:
    summary = top.summary
    reasons = [
        _miles_reason("No-Travel", summary.no_travel_miles),
        _miles_reason("Severe", summary.severe_miles),
        _miles_reason("High-risk", summary.high_miles),
        f"Lowest average risk score: {summary.avg_risk:.2f}",
    ]

    fastest = all(summary.duration_min <= other.path.duration_min + 1e-9 for other in others)
    if fastest:
        reasons.append(f"Shortest travel time: {format_duration(summary.duration_min)}")

    return tuple(reasons)


def _miles_reason(label: str, miles: float) -> str:
    if round(miles, 6) == 0:
        return f"Zero {label} miles"

    return f"Fewest {label} miles: {format_miles(miles)}"


def format_miles(miles: float) -> str:
    if abs(miles - round(miles)) < 0.05:
        return f"{miles:.0f} mi"

    return f"{miles:.1f} mi"


def format_duration(duration_min: float) -> str:
    total_minutes = max(1, int(round(duration_min)))
    hours, minutes = divmod(total_minutes, 60)
    if hours == 0:
        return f"{minutes}m"

    return f"{hours}h {minutes:02d}m"
