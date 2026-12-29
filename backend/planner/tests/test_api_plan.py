import pytest
from api_fakes import FakeRouting, plan_payload, post_json
from django.test import Client
from planner.providers.errors import ProviderNotConfigured


def test_health_endpoint(client: Client) -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_geocode_returns_candidates_with_timezone(client: Client, patched_providers) -> None:
    patched_providers()

    response = client.get("/api/geocode", {"q": "Denver"})

    assert response.status_code == 200
    body = response.json()
    assert body["results"][0]["label"] == "Denver, Colorado, USA"
    assert body["results"][0]["timezone"] == "America/Denver"


def test_geocode_requires_query(client: Client) -> None:
    response = client.get("/api/geocode", {"q": "  "})

    assert response.status_code == 400
    body = response.json()
    assert body["error"]["code"] == "validation_error"
    assert "q" in body["error"]["fields"]


def test_plan_returns_full_response(client: Client, patched_providers) -> None:
    patched_providers()

    response = post_json(client, "/api/plan", plan_payload())

    assert response.status_code == 200
    body = response.json()
    assert body["departure"] == {
        "local": "2026-12-29T10:00",
        "utc": "2026-12-29T17:00:00Z",
        "timezone": "America/Denver",
    }
    assert [route["id"] for route in body["routes"]] == ["route-1", "route-2"]
    assert body["routes"][0]["recommended"] is True
    assert body["routes"][0]["rank"] == 1
    assert body["recommendation"]["route_id"] == "route-1"
    assert body["recommendation"]["warning"] is None
    assert body["recommendation"]["reasons"]
    geometry = body["routes"][0]["geometry"]
    assert geometry["type"] == "LineString"
    assert geometry["coordinates"][0] == [-104.9903, 39.7392]
    first_checkpoint = body["routes"][0]["checkpoints"][0]
    assert first_checkpoint["index"] == 0
    assert first_checkpoint["segment_miles"] == 0.0
    assert first_checkpoint["risk"]["overall"] == "low"
    assert first_checkpoint["risk"]["wind_adjusted"] == "low"
    assert body["routes"][0]["checkpoints"][-1]["eta_utc"] == "2026-12-30T03:00:00Z"
    corridor = body["corridor"]
    grid = corridor["grid"]
    assert set(grid) == {
        "west",
        "east",
        "south",
        "north",
        "rows",
        "cols",
        "buffer_miles",
    }
    assert grid["rows"] > 0
    assert grid["cols"] > 0
    assert 0 < len(corridor["cells"]) <= 250
    assert set(corridor["cells"][0]) == {"row", "col", "lat", "lon"}


def test_plan_validation_errors_are_structured(client: Client, patched_providers) -> None:
    patched_providers()

    response = post_json(client, "/api/plan", plan_payload(interval_mi=20))

    assert response.status_code == 400
    body = response.json()
    assert body["error"]["code"] == "validation_error"
    assert "interval_mi" in body["error"]["fields"]


def test_plan_rejects_load_above_standard_truck_limit(client: Client, patched_providers) -> None:
    patched_providers()

    response = post_json(client, "/api/plan", plan_payload(load_lb=80_001))

    assert response.status_code == 400
    assert "load_lb" in response.json()["error"]["fields"]


def test_plan_rejects_past_departure(client: Client, patched_providers) -> None:
    patched_providers()

    response = post_json(client, "/api/plan", plan_payload(departure_local="2020-01-01T09:00"))

    assert response.status_code == 400
    body = response.json()
    assert body["error"]["code"] == "departure_out_of_range"
    assert "future" in body["error"]["message"].lower()


def test_plan_maps_missing_provider_config_to_503(
    client: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    def missing():
        raise ProviderNotConfigured("ORS_API_KEY is not configured.")

    monkeypatch.setattr("planner.api.factories.make_ors_client", missing)

    response = post_json(client, "/api/plan", plan_payload())

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "provider_not_configured"


def test_plan_maps_no_route_to_422(client: Client, patched_providers) -> None:
    patched_providers(routing=FakeRouting(routes=[]))

    response = post_json(client, "/api/plan", plan_payload())

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "route_not_found"
