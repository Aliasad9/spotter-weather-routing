from datetime import date

import httpx
import pytest
from planner.domain.route_types import Coordinate
from planner.providers.errors import ProviderRateLimited, ProviderUnavailable
from planner.providers.http import request_json
from planner.providers.open_meteo import OpenMeteoClient


def make_client(handler) -> httpx.Client:
    return httpx.Client(
        base_url="https://provider.example",
        transport=httpx.MockTransport(handler),
    )


def test_long_retry_after_fails_fast_with_details(monkeypatch) -> None:
    slept: list[float] = []
    monkeypatch.setattr("planner.providers.http.time.sleep", slept.append)
    calls = 0

    def handler(_request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(
            429,
            headers={"Retry-After": "23748"},
            json={
                "error": True,
                "reason": "Daily API request limit exceeded. Please try again tomorrow.",
            },
        )

    with pytest.raises(ProviderRateLimited) as exc_info:
        request_json(make_client(handler), "POST", "/v1/forecast", service="weather")

    error = exc_info.value
    assert calls == 1
    assert slept == []
    assert error.service == "weather"
    assert error.retry_after_seconds == 23748
    assert error.reason == "Daily API request limit exceeded. Please try again tomorrow."


def test_short_retry_after_is_honored_once(monkeypatch) -> None:
    slept: list[float] = []
    monkeypatch.setattr("planner.providers.http.time.sleep", slept.append)
    responses = [
        httpx.Response(429, headers={"Retry-After": "1"}),
        httpx.Response(200, json={"ok": True}),
    ]

    result = request_json(
        make_client(lambda _request: responses.pop(0)), "GET", "/x", service="routing"
    )

    assert result == {"ok": True}
    assert slept == [1.0]
    assert responses == []


def test_server_error_retries_once_then_reports_service(monkeypatch) -> None:
    slept: list[float] = []
    monkeypatch.setattr("planner.providers.http.time.sleep", slept.append)
    calls = 0

    def handler(_request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(503, json={"error": "failure"})

    with pytest.raises(ProviderUnavailable) as exc_info:
        request_json(make_client(handler), "GET", "/x", service="routing")

    assert calls == 2
    assert slept == [0.25]
    assert exc_info.value.service == "routing"


def test_open_meteo_429_is_weather_rate_limit_without_retry(monkeypatch) -> None:
    slept: list[float] = []
    monkeypatch.setattr("planner.providers.http.time.sleep", slept.append)
    calls = 0

    def handler(_request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(
            429,
            headers={"Retry-After": "23748"},
            json={
                "error": True,
                "reason": "Daily API request limit exceeded. Please try again tomorrow.",
            },
        )

    client = OpenMeteoClient(
        base_url="https://weather.example", transport=httpx.MockTransport(handler)
    )
    with pytest.raises(ProviderRateLimited) as exc_info:
        client.hourly_forecast(
            [Coordinate(39.74, -104.99)],
            start_date=date(2026, 12, 29),
            end_date=date(2026, 12, 29),
        )

    assert calls == 1
    assert slept == []
    assert exc_info.value.service == "weather"
    assert exc_info.value.retry_after_seconds == 23748
