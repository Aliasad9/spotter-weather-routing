from __future__ import annotations

from collections.abc import Iterable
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
NO_TRAVEL_NOTE = "Recommended route still has No Travel miles."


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
        warning=_warning(ranked),
    )

    return ranked, recommendation


def _warning(ranked: tuple[RoutePlan, ...]) -> str | None:
    if all(route.summary.no_travel_miles > 0 for route in ranked):
        return NO_TRAVEL_WARNING
    if ranked[0].summary.no_travel_miles > 0:
        return NO_TRAVEL_NOTE
    return None


def _rank_key(plan: RoutePlan) -> tuple[float, float, float, float, str]:
    summary = plan.summary

    return (
        round(summary.severe_miles, 6),
        round(summary.high_miles, 6),
        round(summary.avg_risk, 9),
        round(plan.path.duration_min, 6),
        plan.route_id,
    )


def _build_reasons(top: RoutePlan, others: tuple[RoutePlan, ...]) -> tuple[str, ...]:
    summary = top.summary
    reasons: list[str] = []
    if _leads(summary.severe_miles, (other.summary.severe_miles for other in others), 6):
        reasons.append(_miles_reason("Severe", summary.severe_miles))
    if _leads(summary.high_miles, (other.summary.high_miles for other in others), 6):
        reasons.append(_miles_reason("High-risk", summary.high_miles))
    if _leads(summary.avg_risk, (other.summary.avg_risk for other in others), 9):
        reasons.append(f"Lowest average risk score: {summary.avg_risk:.2f}")
    if all(summary.duration_min <= other.path.duration_min + 1e-9 for other in others):
        reasons.append(f"Shortest travel time: {format_duration(summary.duration_min)}")

    return tuple(reasons) or (f"Lowest risk score: {summary.avg_risk:.2f}",)


def _leads(value: float, others: Iterable[float], digits: int) -> bool:
    return all(round(value, digits) <= round(other, digits) for other in others)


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
