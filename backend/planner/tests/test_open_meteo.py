from datetime import date

import httpx
import pytest
from planner.domain.errors import WeatherDataUnavailable
from planner.domain.route_types import Coordinate
from planner.providers.errors import ProviderResponseError
from planner.providers.open_meteo import OpenMeteoClient


def make_entry(
    times: list[str],
    wind: list[float | None],
    rain: list[float | None],
    snow: list[float | None],
) -> dict:
    return {
        "latitude": 39.75,
        "longitude": -104.99,
        "hourly_units": {
            "time": "iso8601",
            "wind_speed_10m": "mp/h",
            "rain": "inch",
            "snowfall": "inch",
        },
        "hourly": {
            "time": times,
            "wind_speed_10m": wind,
            "rain": rain,
            "snowfall": snow,
        },
    }


def make_client(handler) -> OpenMeteoClient:
    return OpenMeteoClient(
        base_url="https://weather.example",
        transport=httpx.MockTransport(handler),
    )


def test_parses_multiple_locations_and_sends_expected_form() -> None:
    captured: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["path"] = request.url.path
        captured["form"] = dict(httpx.QueryParams(request.content.decode()))
        return httpx.Response(
            200,
            json=[
                make_entry(
                    ["2026-12-29T00:00", "2026-12-29T01:00"],
                    [10.0, 12.5],
                    [0.0, 0.2],
                    [0.0, 0.5],
                ),
                make_entry(
                    ["2026-12-29T00:00", "2026-12-29T01:00"],
                    [20.0, 25.0],
                    [0.1, 0.1],
                    [0.0, 0.0],
                ),
            ],
        )

    series = make_client(handler).hourly_forecast(
        [Coordinate(39.74, -104.99), Coordinate(39.1, -94.58)],
        start_date=date(2026, 12, 29),
        end_date=date(2026, 12, 31),
    )

    assert captured["path"] == "/v1/forecast"
    assert captured["form"]["latitude"] == "39.7400,39.1000"
    assert captured["form"]["longitude"] == "-104.9900,-94.5800"
    assert captured["form"]["hourly"] == "wind_speed_10m,rain,snowfall"
    assert captured["form"]["wind_speed_unit"] == "mph"
    assert captured["form"]["precipitation_unit"] == "inch"
    assert captured["form"]["timezone"] == "UTC"
    assert captured["form"]["start_date"] == "2026-12-29"
    assert captured["form"]["end_date"] == "2026-12-31"
    assert len(series) == 2
    assert series[0][0][1].wind_mph == 10.0
    assert series[0][1][1].rain_in_hr == 0.2
    assert series[1][0][1].snow_in_hr == 0.0


def test_single_location_dict_response() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json=make_entry(["2026-12-29T00:00"], [5.0], [0.0], [0.0]),
        )

    series = make_client(handler).hourly_forecast(
        [Coordinate(39.74, -104.99)],
        start_date=date(2026, 12, 29),
        end_date=date(2026, 12, 29),
    )

    assert len(series) == 1
    assert series[0][0][1].wind_mph == 5.0


def test_chunks_large_point_requests() -> None:
    calls: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        form = dict(httpx.QueryParams(request.content.decode()))
        calls.append(form)
        lat_count = len(form["latitude"].split(","))
        return httpx.Response(
            200,
            json=[make_entry(["2026-12-29T00:00"], [1.0], [0.0], [0.0]) for _ in range(lat_count)],
        )

    points = [Coordinate(39.0 + index * 0.01, -105.0) for index in range(81)]
    series = make_client(handler).hourly_forecast(
        points, start_date=date(2026, 12, 29), end_date=date(2026, 12, 29)
    )

    assert [len(call["latitude"].split(",")) for call in calls] == [80, 1]
    assert len(series) == 81


def test_empty_points_returns_empty_without_request() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        raise AssertionError("No request expected")

    assert (
        make_client(handler).hourly_forecast(
            [], start_date=date(2026, 12, 29), end_date=date(2026, 12, 29)
        )
        == []
    )


def test_missing_hourly_value_raises_weather_unavailable() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json=make_entry(["2026-12-29T00:00"], [None], [0.0], [0.0]),
        )

    with pytest.raises(WeatherDataUnavailable):
        make_client(handler).hourly_forecast(
            [Coordinate(39.74, -104.99)],
            start_date=date(2026, 12, 29),
            end_date=date(2026, 12, 29),
        )


def test_unexpected_units_raise_provider_response_error() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        entry = make_entry(["2026-12-29T00:00"], [1.0], [0.0], [0.0])
        entry["hourly_units"]["wind_speed_10m"] = "km/h"
        return httpx.Response(200, json=entry)

    with pytest.raises(ProviderResponseError):
        make_client(handler).hourly_forecast(
            [Coordinate(39.74, -104.99)],
            start_date=date(2026, 12, 29),
            end_date=date(2026, 12, 29),
        )


def test_location_count_mismatch_raises_provider_response_error() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"latitude": 39.0})

    with pytest.raises(ProviderResponseError):
        make_client(handler).hourly_forecast(
            [Coordinate(39.74, -104.99), Coordinate(39.1, -94.58)],
            start_date=date(2026, 12, 29),
            end_date=date(2026, 12, 29),
        )
