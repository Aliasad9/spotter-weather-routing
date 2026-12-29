from datetime import date, datetime, timezone
from typing import Any

import pytest
from planner.domain.route_types import Coordinate, RoutePath
from planner.domain.weather import WeatherReading, WeatherSeries
from planner.providers.caching import CachedRoutingProvider, CachedWeatherProvider
from planner.providers.errors import ProviderRateLimited
from planner.providers.ors import GeocodeCandidate

START = date(2026, 12, 29)
END = date(2026, 12, 30)


class MemoryCache:
    def __init__(self) -> None:
        self.values: dict[str, Any] = {}
        self.ttls: dict[str, int] = {}

    def get(self, key: str) -> Any:
        return self.values.get(key)

    def set(self, key: str, value: Any, ttl: int) -> None:
        self.values[key] = value
        self.ttls[key] = ttl


class CountingWeather:
    def __init__(self) -> None:
        self.calls: list[list[Coordinate]] = []
        self.fail_first = False

    def hourly_forecast(self, points, *, start_date: date, end_date: date) -> list[WeatherSeries]:
        self.calls.append(list(points))
        if self.fail_first:
            self.fail_first = False
            raise ProviderRateLimited("limit", service="weather")
        timestamp = datetime(start_date.year, start_date.month, start_date.day, tzinfo=timezone.utc)
        reading = WeatherReading(wind_mph=10.0, rain_in_hr=0.0, snow_in_hr=0.0)
        return [((timestamp, reading),) for _ in points]


class CountingRouting:
    def __init__(self) -> None:
        self.geocode_calls = 0
        self.direction_calls = 0

    def geocode(self, query: str, *, limit: int = 5) -> list[GeocodeCandidate]:
        self.geocode_calls += 1
        return [GeocodeCandidate(label="Denver", lat=39.74, lon=-104.99, layer="locality")][:limit]

    def directions(self, origin: Coordinate, destination: Coordinate) -> list[RoutePath]:
        self.direction_calls += 1
        return [
            RoutePath(
                route_id="route-1",
                coordinates=(origin, destination),
                distance_mi=10.0,
                duration_min=15.0,
            )
        ]


def test_weather_cache_serves_repeated_and_partial_requests() -> None:
    inner = CountingWeather()
    cache = MemoryCache()
    provider = CachedWeatherProvider(inner, ttl_seconds=120, cache=cache)
    a = Coordinate(39.7392, -104.9903)
    b = Coordinate(33.4484, -112.074)

    first = provider.hourly_forecast([a, b], start_date=START, end_date=END)
    second = provider.hourly_forecast(
        [Coordinate(39.73924, -104.99029), b], start_date=START, end_date=END
    )
    third = provider.hourly_forecast(
        [b, Coordinate(34.05, -118.24)], start_date=START, end_date=END
    )

    assert len(first) == len(second) == len(third) == 2
    assert first == second
    assert [len(call) for call in inner.calls] == [2, 1]
    assert set(cache.ttls.values()) == {120}


def test_weather_cache_does_not_cache_failures() -> None:
    inner = CountingWeather()
    inner.fail_first = True
    provider = CachedWeatherProvider(inner, ttl_seconds=120, cache=MemoryCache())
    point = Coordinate(39.7392, -104.9903)

    with pytest.raises(ProviderRateLimited):
        provider.hourly_forecast([point], start_date=START, end_date=END)
    series = provider.hourly_forecast([point], start_date=START, end_date=END)

    assert len(series) == 1
    assert len(inner.calls) == 2


def test_routing_cache_covers_geocode_and_directions() -> None:
    inner = CountingRouting()
    cache = MemoryCache()
    provider = CachedRoutingProvider(inner, ttl_seconds=600, cache=cache)
    origin = Coordinate(39.7392, -104.9903)
    destination = Coordinate(39.0997, -94.5786)

    assert len(provider.geocode("Denver")) == 1
    assert len(provider.geocode("  denver ")) == 1
    assert len(provider.directions(origin, destination)) == 1
    assert len(provider.directions(Coordinate(39.73924, -104.99029), destination)) == 1
    assert provider.geocode("   ") == []

    assert inner.geocode_calls == 1
    assert inner.direction_calls == 1
    assert set(cache.ttls.values()) == {600}
