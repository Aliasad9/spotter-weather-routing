import json
import threading

import httpx
import pytest
from planner.domain.errors import RouteNotFound
from planner.domain.route_types import Coordinate
from planner.providers.errors import (
    ProviderRateLimited,
    ProviderResponseError,
    ProviderUnavailable,
)
from planner.providers.ors import OrsClient

ORIGIN = Coordinate(lat=39.74, lon=-104.99)
DESTINATION = Coordinate(lat=39.1, lon=-94.58)
SNAP_PATH = "/openrouteservice/v2/snap/driving-hgv"


def make_client(handler) -> OrsClient:
    return OrsClient(
        api_key="test-key",
        base_url="https://ors.example",
        transport=httpx.MockTransport(handler),
    )


def route_feature(distance_mi: float, duration_min: float) -> dict:
    return {
        "type": "Feature",
        "properties": {
            "summary": {
                "distance": distance_mi * 1609.344,
                "duration": duration_min * 60.0,
            }
        },
        "geometry": {
            "type": "LineString",
            "coordinates": [[-104.99, 39.74], [-104.0, 39.5], [-94.58, 39.1]],
        },
    }


def route_summary(body: dict) -> tuple[float, float]:
    coords = body["coordinates"]
    options = body.get("options") or {}
    avoid = options.get("avoid_features") or []
    if len(coords) == 3:
        return (106.0, 128.0)
    if "tollways" in avoid:
        return (108.0, 150.0)
    if "highways" in avoid:
        return (110.0, 140.0)
    if body.get("preference") == "shortest":
        return (98.0, 160.0)
    return (100.0, 120.0)


def test_directions_builds_three_distinct_options_without_alternatives_param() -> None:
    lock = threading.Lock()
    bodies: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == SNAP_PATH:
            body = json.loads(request.content)
            return httpx.Response(200, json={"locations": [{"location": body["locations"][0]}]})
        body = json.loads(request.content)
        with lock:
            bodies.append(body)
        distance, duration = route_summary(body)
        return httpx.Response(
            200,
            json={
                "type": "FeatureCollection",
                "features": [route_feature(distance, duration)],
            },
        )

    routes = make_client(handler).directions(ORIGIN, DESTINATION)

    assert len(routes) == 3
    assert [route.route_id for route in routes] == ["route-1", "route-2", "route-3"]
    assert routes[0].distance_mi == pytest.approx(100.0)
    assert {round(route.distance_mi) for route in routes} == {100, 106, 110}
    assert all("alternative_routes" not in body for body in bodies)
    assert all(body["instructions"] is False for body in bodies)
    direct_body = next(
        body for body in bodies if len(body["coordinates"]) == 2 and "options" not in body
    )
    assert direct_body["coordinates"] == [[-104.99, 39.74], [-94.58, 39.1]]


def test_directions_uses_fallback_when_snap_finds_no_road() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == SNAP_PATH:
            return httpx.Response(200, json={"locations": [None]})
        body = json.loads(request.content)
        options = body.get("options") or {}
        avoid = options.get("avoid_features") or []
        if "highways" in avoid and "tollways" not in avoid:
            return httpx.Response(200, json={"features": [route_feature(100.0, 120.0)]})
        if "tollways" in avoid:
            return httpx.Response(200, json={"features": [route_feature(108.0, 150.0)]})
        return httpx.Response(200, json={"features": [route_feature(100.0, 120.0)]})

    routes = make_client(handler).directions(ORIGIN, DESTINATION)

    assert len(routes) == 2
    assert [round(route.distance_mi) for route in routes] == [100, 108]


@pytest.mark.parametrize("status", [400, 404])
def test_directions_maps_not_found_statuses(status: int) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == SNAP_PATH:
            return httpx.Response(200, json={"locations": [None]})
        return httpx.Response(status, json={"error": "not found"})

    with pytest.raises(RouteNotFound):
        make_client(handler).directions(ORIGIN, DESTINATION)


def test_malformed_direct_route_raises_response_error() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == SNAP_PATH:
            return httpx.Response(200, json={"locations": [None]})
        body = json.loads(request.content)
        if "options" in body:
            return httpx.Response(200, json={"features": [route_feature(110.0, 140.0)]})
        return httpx.Response(200, json={"features": [{"properties": {}}]})

    with pytest.raises(ProviderResponseError):
        make_client(handler).directions(ORIGIN, DESTINATION)


@pytest.mark.parametrize(
    ("status", "expected"),
    [(429, ProviderRateLimited), (503, ProviderUnavailable)],
)
def test_alternative_provider_failure_propagates(status: int, expected: type[Exception]) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == SNAP_PATH:
            return httpx.Response(200, json={"locations": [None]})
        body = json.loads(request.content)
        options = body.get("options") or {}
        avoid = options.get("avoid_features") or []
        if "highways" in avoid:
            return httpx.Response(status, json={"error": "failure"})
        return httpx.Response(200, json={"features": [route_feature(100.0, 120.0)]})

    with pytest.raises(expected):
        make_client(handler).directions(ORIGIN, DESTINATION)
