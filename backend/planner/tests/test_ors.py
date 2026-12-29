import json

import httpx
import pytest
from planner.domain.errors import RouteNotFound
from planner.domain.route_types import Coordinate
from planner.providers.errors import (
    ProviderNotConfigured,
    ProviderRateLimited,
    ProviderResponseError,
    ProviderUnavailable,
)
from planner.providers.ors import OrsClient

ORIGIN = Coordinate(lat=39.74, lon=-104.99)
DESTINATION = Coordinate(lat=39.1, lon=-94.58)


def make_client(handler) -> OrsClient:
    return OrsClient(
        api_key="test-key",
        base_url="https://ors.example",
        transport=httpx.MockTransport(handler),
    )


def geocode_payload() -> dict:
    return {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {"label": "Denver, Colorado, USA", "layer": "locality"},
                "geometry": {"type": "Point", "coordinates": [-104.99, 39.74]},
            },
            {
                "type": "Feature",
                "properties": {"name": "Colorado"},
                "geometry": {"type": "Point", "coordinates": [-105.55, 39.0]},
            },
        ],
    }


def route_feature(distance_m: float = 1609.344, duration_s: float = 600.0) -> dict:
    return {
        "type": "Feature",
        "properties": {"summary": {"distance": distance_m, "duration": duration_s}},
        "geometry": {
            "type": "LineString",
            "coordinates": [[-104.99, 39.74], [-104.0, 39.5], [-94.58, 39.1]],
        },
    }


def test_geocode_parses_candidates_and_sends_auth_header() -> None:
    captured: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["path"] = request.url.path
        captured["params"] = dict(request.url.params)
        captured["auth"] = request.headers.get("authorization")
        return httpx.Response(200, json=geocode_payload())

    results = make_client(handler).geocode("Denver", limit=2)

    assert captured["path"] == "/geocode/autocomplete"
    assert captured["params"]["text"] == "Denver"
    assert captured["params"]["size"] == "2"
    assert captured["auth"] == "test-key"
    assert [result.label for result in results] == [
        "Denver, Colorado, USA",
        "Colorado",
    ]
    assert results[0].lat == 39.74
    assert results[0].lon == -104.99
    assert results[0].layer == "locality"


def test_geocode_blank_query_skips_request() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        raise AssertionError("No request expected")

    assert make_client(handler).geocode("   ") == []


def test_directions_requests_three_hgv_alternatives() -> None:
    captured: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["path"] = request.url.path
        captured["body"] = json.loads(request.content)
        return httpx.Response(
            200,
            json={"type": "FeatureCollection", "features": [route_feature(), route_feature()]},
        )

    routes = make_client(handler).directions(ORIGIN, DESTINATION)

    assert captured["path"] == "/v2/directions/driving-hgv/geojson"
    assert captured["body"]["coordinates"] == [
        [-104.99, 39.74],
        [-94.58, 39.1],
    ]
    assert captured["body"]["alternative_routes"]["target_count"] == 3
    assert captured["body"]["instructions"] is False
    assert len(routes) == 2
    assert routes[0].route_id == "route-1"
    assert routes[0].distance_mi == pytest.approx(1.0)
    assert routes[0].duration_min == pytest.approx(10.0)
    assert routes[0].coordinates[0] == ORIGIN
    assert routes[0].coordinates[-1] == DESTINATION


def test_directions_limits_to_three_routes() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"features": [route_feature() for _ in range(5)]},
        )

    assert len(make_client(handler).directions(ORIGIN, DESTINATION)) == 3


@pytest.mark.parametrize("status", [400, 404])
def test_directions_maps_not_found_statuses(status: int) -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(status, json={"error": "not found"})

    with pytest.raises(RouteNotFound):
        make_client(handler).directions(ORIGIN, DESTINATION)


def test_directions_empty_features_is_route_not_found() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"features": []})

    with pytest.raises(RouteNotFound):
        make_client(handler).directions(ORIGIN, DESTINATION)


@pytest.mark.parametrize(
    ("status", "expected_error"),
    [
        (401, ProviderNotConfigured),
        (403, ProviderNotConfigured),
        (429, ProviderRateLimited),
        (500, ProviderUnavailable),
        (503, ProviderUnavailable),
    ],
)
def test_maps_http_errors(status: int, expected_error: type[Exception]) -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(status, json={"error": "failure"})

    with pytest.raises(expected_error):
        make_client(handler).geocode("Denver")


def test_timeout_maps_to_provider_unavailable() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow", request=request)

    with pytest.raises(ProviderUnavailable):
        make_client(handler).geocode("Denver")


def test_missing_api_key_raises_not_configured() -> None:
    with pytest.raises(ProviderNotConfigured):
        OrsClient(api_key=" ", base_url="https://ors.example")


def test_malformed_directions_response_raises_response_error() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"features": [{"properties": {}}]})

    with pytest.raises(ProviderResponseError):
        make_client(handler).directions(ORIGIN, DESTINATION)
