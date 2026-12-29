from __future__ import annotations

from collections.abc import Callable, Sequence
from concurrent.futures import Future, ThreadPoolExecutor
from typing import Any

from planner.domain.alternatives import detour_waypoints
from planner.domain.errors import RouteNotFound
from planner.domain.route_types import Coordinate, RoutePath
from planner.providers.errors import ProviderError, ProviderResponseError

RouteFn = Callable[..., RoutePath]
SnapFn = Callable[[Coordinate], Coordinate | None]

METERS_PER_MILE = 1609.344
SECONDS_PER_MINUTE = 60.0
DISTINCT_TOLERANCE = 0.005
FALLBACK_ALTERNATIVES: tuple[tuple[dict[str, object] | None, str | None], ...] = (
    ({"avoid_features": ["tollways"]}, None),
    ({"avoid_features": ["highways", "tollways"]}, None),
    (None, "shortest"),
)


def build_route_options(
    origin: Coordinate,
    destination: Coordinate,
    *,
    route: RouteFn,
    snap: SnapFn,
) -> list[RoutePath]:
    waypoints = detour_waypoints(origin, destination)
    with ThreadPoolExecutor(max_workers=4) as pool:
        direct_future = pool.submit(route, (origin, destination))
        highway_future = pool.submit(
            route,
            (origin, destination),
            options={"avoid_features": ["highways"]},
        )
        snap_futures = [pool.submit(snap, point) for point in waypoints]
        direct = direct_future.result()
        alternative_candidates: list[RoutePath] = []
        highway_route = _optional_route(highway_future)
        if highway_route is not None:
            alternative_candidates.append(highway_route)
        snapped = [
            point for future in snap_futures if (point := _optional_future(future)) is not None
        ]

    if snapped:
        with ThreadPoolExecutor(max_workers=2) as pool:
            via_futures = [pool.submit(route, (origin, point, destination)) for point in snapped]
            for future in via_futures:
                via_route = _optional_route(future)
                if via_route is not None:
                    alternative_candidates.append(via_route)

    selected = _select_distinct(direct, alternative_candidates)
    if len(selected) < 2:
        for options, preference in FALLBACK_ALTERNATIVES:
            if len(selected) >= 2:
                break
            candidate = _optional_route_call(route, (origin, destination), options, preference)
            if candidate is not None and _is_distinct(candidate, [direct, *selected]):
                selected.append(candidate)

    return [direct, *selected]


def parse_route_response(payload: Any, *, index: int = 1) -> RoutePath:
    if not isinstance(payload, dict):
        raise ProviderResponseError("Router returned an unexpected response.")
    if payload.get("type") == "Feature":
        feature = payload
    else:
        features = payload.get("features")
        if not isinstance(features, list) or not features:
            raise RouteNotFound("No truck route found between these locations.")
        feature = features[0]

    return _parse_route_feature(feature, index)


def parse_snap_location(payload: Any) -> Coordinate | None:
    if not isinstance(payload, dict):
        raise ProviderResponseError("Snap service returned an unexpected response.")
    locations = payload.get("locations")
    if not isinstance(locations, list):
        raise ProviderResponseError("Snap response is missing locations.")
    if not locations or not isinstance(locations[0], dict):
        return None
    location = locations[0].get("location")
    if not isinstance(location, list) or len(location) < 2:
        return None
    try:
        return Coordinate(lat=float(location[1]), lon=float(location[0]))
    except (TypeError, ValueError) as exc:
        raise ProviderResponseError("Snap location numbers are invalid.") from exc


def _parse_route_feature(feature: Any, index: int) -> RoutePath:
    if not isinstance(feature, dict):
        raise ProviderResponseError("Router feature is malformed.")
    properties = feature.get("properties")
    geometry = feature.get("geometry")
    if not isinstance(properties, dict) or not isinstance(geometry, dict):
        raise ProviderResponseError("Router route is missing summary or geometry.")
    summary = properties.get("summary")
    coordinates = geometry.get("coordinates")
    if not isinstance(summary, dict) or not isinstance(coordinates, list):
        raise ProviderResponseError("Router route shape is invalid.")
    try:
        distance_m = float(summary["distance"])
        duration_s = float(summary["duration"])
        parsed_coordinates = tuple(
            Coordinate(lat=float(point[1]), lon=float(point[0])) for point in coordinates
        )
    except (KeyError, TypeError, ValueError, IndexError) as exc:
        raise ProviderResponseError("Router route numbers are invalid.") from exc

    try:
        return RoutePath(
            route_id=f"route-{index}",
            coordinates=parsed_coordinates,
            distance_mi=distance_m / METERS_PER_MILE,
            duration_min=duration_s / SECONDS_PER_MINUTE,
        )
    except ValueError as exc:
        raise ProviderResponseError("Router route values are invalid.") from exc


def _select_distinct(direct: RoutePath, candidates: Sequence[RoutePath]) -> list[RoutePath]:
    selected: list[RoutePath] = []
    ordered = sorted(candidates, key=lambda item: (item.duration_min, item.distance_mi))
    for candidate in ordered:
        if not _is_distinct(candidate, [direct, *selected]):
            continue
        selected.append(candidate)
        if len(selected) == 2:
            break

    return selected


def _is_distinct(candidate: RoutePath, existing: Sequence[RoutePath]) -> bool:
    for other in existing:
        distance_gap = abs(candidate.distance_mi - other.distance_mi) / max(
            candidate.distance_mi, other.distance_mi
        )
        duration_gap = abs(candidate.duration_min - other.duration_min) / max(
            candidate.duration_min, other.duration_min
        )
        if distance_gap < DISTINCT_TOLERANCE and duration_gap < DISTINCT_TOLERANCE:
            return False

    return True


def _optional_future(future: Future[Any]) -> Any | None:
    try:
        return future.result()
    except (ProviderError, RouteNotFound):
        return None


def _optional_route(future: Future[RoutePath]) -> RoutePath | None:
    result = _optional_future(future)

    return result if isinstance(result, RoutePath) else None


def _optional_route_call(
    route: RouteFn,
    waypoints: Sequence[Coordinate],
    options: dict[str, object] | None,
    preference: str | None,
) -> RoutePath | None:
    try:
        return route(waypoints, options=options, preference=preference)
    except (ProviderError, RouteNotFound):
        return None
