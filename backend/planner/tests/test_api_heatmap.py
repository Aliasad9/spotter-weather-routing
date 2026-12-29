from api_fakes import FakeWeather, post_json
from django.test import Client
from planner.domain.weather import WeatherReading


def test_heatmap_returns_compact_risk_matrix(client: Client, patched_providers) -> None:
    patched_providers(
        weather=FakeWeather(WeatherReading(wind_mph=50.0, rain_in_hr=0.0, snow_in_hr=0.0))
    )
    payload = {
        "points": [{"lat": 39.74, "lon": -104.99}, {"lat": 39.5, "lon": -104.5}],
        "departure_utc": "2026-12-29T17:00:00Z",
        "load_lb": 42_000,
    }

    response = post_json(client, "/api/heatmap", payload)

    assert response.status_code == 200
    body = response.json()
    assert len(body["hours"]) == 49
    assert body["hours"][0] == "2026-12-29T17:00:00Z"
    assert body["hours"][-1] == "2026-12-31T17:00:00Z"
    assert len(body["points"]) == 2
    assert body["points"][0]["risk"] == [4] * 49


def test_heatmap_validates_timezone_and_point_count(client: Client, patched_providers) -> None:
    patched_providers()

    naive = post_json(
        client,
        "/api/heatmap",
        {
            "points": [{"lat": 39.74, "lon": -104.99}],
            "departure_utc": "2026-12-29T17:00:00",
            "load_lb": 0,
        },
    )
    assert naive.status_code == 400
    assert "departure_utc" in naive.json()["error"]["fields"]

    too_many = post_json(
        client,
        "/api/heatmap",
        {
            "points": [{"lat": 39.0, "lon": -105.0}] * 251,
            "departure_utc": "2026-12-29T17:00:00Z",
            "load_lb": 0,
        },
    )
    assert too_many.status_code == 400
    assert "points" in too_many.json()["error"]["fields"]
