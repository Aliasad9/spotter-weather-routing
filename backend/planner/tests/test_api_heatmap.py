from api_fakes import FakeWeather, plan_payload, post_json
from django.test import Client
from planner.domain.weather import WeatherReading


def heatmap_payload(plan_body: dict, **overrides) -> dict:
    payload = {
        "corridor": plan_body["corridor"],
        "departure_utc": plan_body["departure"]["utc"],
        "load_lb": plan_body["load_lb"],
    }
    payload.update(overrides)

    return payload


def test_heatmap_returns_grid_risk_matrix(client: Client, patched_providers) -> None:
    patched_providers(
        weather=FakeWeather(WeatherReading(wind_mph=50.0, rain_in_hr=0.0, snow_in_hr=0.0))
    )
    plan_body = post_json(client, "/api/plan", plan_payload()).json()

    response = post_json(client, "/api/heatmap", heatmap_payload(plan_body))

    assert response.status_code == 200
    body = response.json()
    assert body["grid"] == plan_body["corridor"]["grid"]
    assert len(body["hours"]) == 49
    assert body["hours"][0] == plan_body["departure"]["utc"]
    assert len(body["cells"]) == len(plan_body["corridor"]["cells"])
    first_cell = body["cells"][0]
    assert set(first_cell) == {"row", "col", "risk"}
    assert first_cell["risk"] == [4] * 49


def test_heatmap_validates_departure_corridor_and_load(client: Client, patched_providers) -> None:
    patched_providers()
    plan_body = post_json(client, "/api/plan", plan_payload()).json()
    payload = heatmap_payload(plan_body)

    naive = post_json(
        client,
        "/api/heatmap",
        {**payload, "departure_utc": "2026-12-29T17:00:00"},
    )
    assert naive.status_code == 400
    assert "departure_utc" in naive.json()["error"]["fields"]

    broken_corridor = {
        **plan_body["corridor"],
        "cells": [
            {
                **plan_body["corridor"]["cells"][0],
                "row": plan_body["corridor"]["grid"]["rows"],
            }
        ],
    }
    bad_cell = post_json(client, "/api/heatmap", {**payload, "corridor": broken_corridor})
    assert bad_cell.status_code == 400
    assert "corridor" in bad_cell.json()["error"]["fields"]

    bad_load = post_json(client, "/api/heatmap", {**payload, "load_lb": -1})
    assert bad_load.status_code == 400
    assert "load_lb" in bad_load.json()["error"]["fields"]

    shifted_corridor = {
        **plan_body["corridor"],
        "cells": [{**plan_body["corridor"]["cells"][0], "lat": 0.0, "lon": 0.0}],
    }
    bad_coord = post_json(client, "/api/heatmap", {**payload, "corridor": shifted_corridor})
    assert bad_coord.status_code == 400
    assert "corridor" in bad_coord.json()["error"]["fields"]

    past = post_json(
        client,
        "/api/heatmap",
        {**payload, "departure_utc": "2026-12-29T15:00:00Z"},
    )
    assert past.status_code == 400
    assert past.json()["error"]["code"] == "invalid_trip"
