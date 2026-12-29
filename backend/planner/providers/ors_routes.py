from __future__ import annotations

from collections.abc import Callable, Sequence
from concurrent.futures import Future, ThreadPoolExecutor
from typing import Any

from planner.domain.alternatives import detour_waypoints
from planner.domain.errors import RouteNotFound
from planner.domain.route_types import Coordinate, RoutePath
from planner.providers.errors import ProviderResponseError
from planner.providers.ors_route_distinct import routes_distinct, within_detour_bounds

RouteFn = Callable[..., RoutePath]
SnapFn = Callable[[Coordinate], Coordinate | None]

METERS_PER_MILE = 1609.344
SECONDS_PER_MINUTE = 60.0
NATURAL_CANDIDATES: tuple[tuple[dict[str, object] | None, str | None], ...] = (
    ({"avoid_features": ["highways"]}, None),
    (None, "shortest"),
    ({"avoid_features": ["tollways"]}, None),
    ({"avoid_features": ["highways", "tollways"]}, None),
)


def build_route_options(
    origin: Coordinate,
    destination: Coordinate,
    *,
    route: RouteFn,
    snap: SnapFn,
) -> list[RoutePath]:
    with ThreadPoolExecutor(max_workers=len(NATURAL_CANDIDATES) + 1) as pool:
        direct_future = pool.submit(route, (origin, destination))
        candidate_futures = [
            pool.submit(route, (origin, destination), options=options, preference=preference)
            for options, preference in NATURAL_CANDIDATES
        ]
        direct = direct_future.result()
        candidates = [
            candidate
            for future in candidate_futures
            if (candidate := _optional_route(future)) is not None
        ]

    selected = _select_distinct(direct, candidates)
    if len(selected) < 2:
        selected = _append_detour_options(
            direct,
            selected,
            origin,
            destination,
            route=route,
            snap=snap,
        )

    return [direct, *selected]


def _append_detour_options(
    direct: RoutePath,
    selected: list[RoutePath],
    origin: Coordinate,
    destination: Coordinate,
    *,
    route: RouteFn,
    snap: SnapFn,
) -> list[RoutePath]:
    waypoints = detour_waypoints(origin, destination)
    if not waypoints:
        return selected
    with ThreadPoolExecutor(max_workers=len(waypoints)) as pool:
        snap_futures = [pool.submit(snap, point) for point in waypoints]
        snapped = [
            candidate
            for future in snap_futures
            if (candidate := _optional_future(future)) is not None
        ]
    if not snapped:
        return selected
    with ThreadPoolExecutor(max_workers=len(snapped)) as pool:
        via_futures = [pool.submit(route, (origin, point, destination)) for point in snapped]
        via_routes = [
            candidate
            for future in via_futures
            if (candidate := _optional_route(future)) is not None
        ]
    for candidate in sorted(via_routes, key=_candidate_sort_key):
        if len(selected) >= 2:
            break
        if not within_detour_bounds(candidate, direct):
            continue
        if routes_distinct(candidate, [direct, *selected]):
            selected.append(candidate)
    return selected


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


def _candidate_sort_key(item: RoutePath) -> tuple[float, float, str]:
    return (item.duration_min, item.distance_mi, item.route_id)


def _select_distinct(direct: RoutePath, candidates: Sequence[RoutePath]) -> list[RoutePath]:
    selected: list[RoutePath] = []
    for candidate in sorted(candidates, key=_candidate_sort_key):
        if len(selected) == 2:
            break
        if routes_distinct(candidate, [direct, *selected]):
            selected.append(candidate)
    return selected


def _optional_future(future: Future[Any]) -> Any | None:
    try:
        return future.result()
    except RouteNotFound:
        return None


def _optional_route(future: Future[RoutePath]) -> RoutePath | None:
    result = _optional_future(future)

    return result if isinstance(result, RoutePath) else None
