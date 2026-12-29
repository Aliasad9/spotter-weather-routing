from api_fakes import plan_payload, post_json
from django.test import Client
from planner.domain.route_types import Coordinate
from planner.providers.errors import ProviderRateLimited


class RateLimitedWeather:
    def hourly_forecast(self, points, *, start_date, end_date):
        raise ProviderRateLimited(
            "Upstream rate limit reached.",
            service="weather",
            retry_after_seconds=7200,
            reason="Daily API request limit exceeded. Please try again tomorrow.",
        )


class RateLimitedRouting:
    def geocode(self, query, *, limit=5):
        return []

    def directions(self, origin: Coordinate, destination: Coordinate):
        raise ProviderRateLimited(
            "Upstream rate limit reached.",
            service="routing",
            retry_after_seconds=5,
        )


def test_weather_rate_limit_returns_specific_message_and_retry(
    client: Client, patched_providers
) -> None:
    patched_providers(weather=RateLimitedWeather())

    response = post_json(client, "/api/plan", plan_payload())

    assert response.status_code == 503
    error = response.json()["error"]
    assert error["code"] == "provider_rate_limited"
    assert error["message"] == ("Weather service daily limit reached. Try again in about 2 hours.")
    assert error["service"] == "weather"
    assert error["retry_after_seconds"] == 7200


def test_routing_rate_limit_returns_routing_message(client: Client, patched_providers) -> None:
    patched_providers(routing=RateLimitedRouting())

    response = post_json(client, "/api/plan", plan_payload())

    assert response.status_code == 503
    error = response.json()["error"]
    assert error["code"] == "provider_rate_limited"
    assert error["message"] == "Routing service is rate-limited. Try again shortly."
    assert error["service"] == "routing"
    assert error["retry_after_seconds"] == 5
