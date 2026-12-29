import httpx
import pytest
from planner.providers.errors import (
    ProviderNotConfigured,
    ProviderRateLimited,
    ProviderUnavailable,
)
from planner.providers.ors import OrsClient

GEOCODE_PATH = "/pelias/v1/autocomplete"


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


def test_geocode_parses_candidates_and_sends_auth_header() -> None:
    captured: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["path"] = request.url.path
        captured["params"] = dict(request.url.params)
        captured["auth"] = request.headers.get("authorization")
        return httpx.Response(200, json=geocode_payload())

    results = make_client(handler).geocode("Denver", limit=2)

    assert captured["path"] == GEOCODE_PATH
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
