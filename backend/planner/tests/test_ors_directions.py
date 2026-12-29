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
DIRECT_MID = (-104.0, 39.5)


def make_client(handler) -> OrsClient:
    return OrsClient(
        api_key="test-key",
        base_url="https://ors.example",
        transport=httpx.MockTransport(handler),
    )


def route_feature(
    distance_mi: float,
    duration_min: float,
    mid: tuple[float, float] = DIRECT_MID,
) -> dict:
    mid_lon, mid_lat = mid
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
            "coordinates": [[-104.99, 39.74], [mid_lon, mid_lat], [-94.58, 39.1]],
        },
    }


def candidate_key(body: dict) -> str:
    options = body.get("options") or {}
    avoid = options.get("avoid_features") or []
    if body.get("preference") == "shortest":
        return "shortest"
    if "highways" in avoid and "tollways" in avoid:
        return "highways_tolls"
    if "highways" in avoid:
        return "highways"
    if "tollways" in avoid:
        return "tolls"
    return "direct"


CANDIDATE_RESPONSES = {
    "direct": (100.0, 120.0, (-104.0, 39.5)),
    "highways": (110.0, 140.0, (-104.0, 39.8)),
    "shortest": (98.0, 160.0, (-103.5, 39.2)),
    "tolls": (108.0, 150.0, (-104.5, 39.0)),
    "highways_tolls": (112.0, 155.0, (-104.5, 39.8)),
}


def test_directions_builds_three_natural_options_without_alternatives_param() -> None:
    lock = threading.Lock()
    bodies: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == SNAP_PATH:
            return httpx.Response(200, json={"locations": [None]})
        body = json.loads(request.content)
        with lock:
            bodies.append(body)
        distance, duration, mid = CANDIDATE_RESPONSES[candidate_key(body)]
        return httpx.Response(
            200,
            json={
                "type": "FeatureCollection",
                "features": [route_feature(distance, duration, mid)],
            },
        )

    routes = make_client(handler).directions(ORIGIN, DESTINATION)

    assert len(routes) == 3
    assert [route.route_id for route in routes] == ["route-1", "route-2", "route-3"]
    assert routes[0].distance_mi == pytest.approx(100.0)
    assert [route.distance_mi for route in routes] == pytest.approx([100.0, 110.0, 108.0])
    assert all("alternative_routes" not in body for body in bodies)
    assert all(body["instructions"] is False for body in bodies)
    assert len(bodies) == 5


def test_keeps_parallel_route_with_same_length_and_duration() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == SNAP_PATH:
            return httpx.Response(200, json={"locations": [None]})
        body = json.loads(request.content)
        key = candidate_key(body)
        if key == "direct":
            return httpx.Response(200, json={"features": [route_feature(100.0, 120.0)]})
        if key == "highways":
            return httpx.Response(
                200,
                json={"features": [route_feature(100.0, 120.0, (-104.0, 39.8))]},
            )
        return httpx.Response(404, json={"error": "not found"})

    routes = make_client(handler).directions(ORIGIN, DESTINATION)

    assert len(routes) == 2
    assert [route.distance_mi for route in routes] == pytest.approx([100.0, 100.0])


def test_directions_uses_bounded_snap_detour_when_natural_candidates_duplicate() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == SNAP_PATH:
            body = json.loads(request.content)
            return httpx.Response(200, json={"locations": [{"location": body["locations"][0]}]})
        body = json.loads(request.content)
        if len(body["coordinates"]) == 3:
            return httpx.Response(
                200,
                json={"features": [route_feature(106.0, 128.0, (-104.0, 39.6))]},
            )
        return httpx.Response(200, json={"features": [route_feature(100.0, 120.0)]})

    routes = make_client(handler).directions(ORIGIN, DESTINATION)

    assert len(routes) == 2
    assert [route.distance_mi for route in routes] == pytest.approx([100.0, 106.0])


def test_rejects_snap_detour_with_excessive_penalty() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == SNAP_PATH:
            body = json.loads(request.content)
            return httpx.Response(200, json={"locations": [{"location": body["locations"][0]}]})
        body = json.loads(request.content)
        if len(body["coordinates"]) == 3:
            return httpx.Response(
                200,
                json={"features": [route_feature(150.0, 200.0, (-104.0, 39.9))]},
            )
        return httpx.Response(200, json={"features": [route_feature(100.0, 120.0)]})

    routes = make_client(handler).directions(ORIGIN, DESTINATION)

    assert len(routes) == 1


@pytest.mark.parametrize("status", [400, 404])
def test_directions_maps_not_found_statuses(status: int) -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(status, json={"error": "not found"})

    with pytest.raises(RouteNotFound):
        make_client(handler).directions(ORIGIN, DESTINATION)


def test_malformed_direct_route_raises_response_error() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if candidate_key(json.loads(request.content)) != "direct":
            return httpx.Response(404, json={"error": "not found"})
        return httpx.Response(200, json={"features": [{"properties": {}}]})

    with pytest.raises(ProviderResponseError):
        make_client(handler).directions(ORIGIN, DESTINATION)


@pytest.mark.parametrize(
    ("status", "expected"),
    [(429, ProviderRateLimited), (503, ProviderUnavailable)],
)
def test_alternative_provider_failure_propagates(status: int, expected: type[Exception]) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        if candidate_key(body) == "highways":
            return httpx.Response(status, json={"error": "failure"})
        if candidate_key(body) == "direct":
            return httpx.Response(200, json={"features": [route_feature(100.0, 120.0)]})
        return httpx.Response(404, json={"error": "not found"})

    with pytest.raises(expected):
        make_client(handler).directions(ORIGIN, DESTINATION)
