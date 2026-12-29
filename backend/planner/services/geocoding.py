from __future__ import annotations

from dataclasses import dataclass

from planner.domain.route_types import Coordinate
from planner.providers.protocols import RoutingProvider
from planner.services.departure import find_timezone_name

MAX_GEOCODE_RESULTS = 5


@dataclass(frozen=True)
class GeocodeResult:
    label: str
    lat: float
    lon: float
    layer: str
    timezone: str | None


def search_places(query: str, *, ors: RoutingProvider) -> list[GeocodeResult]:
    text = query.strip()
    if not text:
        return []

    candidates = ors.geocode(text, limit=MAX_GEOCODE_RESULTS)
    results: list[GeocodeResult] = []
    for candidate in candidates:
        coordinate = Coordinate(lat=candidate.lat, lon=candidate.lon)
        results.append(
            GeocodeResult(
                label=candidate.label,
                lat=candidate.lat,
                lon=candidate.lon,
                layer=candidate.layer,
                timezone=find_timezone_name(coordinate),
            )
        )

    return results
