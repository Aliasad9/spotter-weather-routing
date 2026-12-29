from __future__ import annotations

from collections.abc import Sequence
from datetime import date
from typing import Any, Protocol

from django.core.cache import cache as default_cache

from planner.domain.route_types import Coordinate, RoutePath
from planner.domain.weather import WeatherSeries
from planner.providers.errors import ProviderResponseError
from planner.providers.ors import GeocodeCandidate
from planner.providers.protocols import RoutingProvider, WeatherProvider


class CacheBackend(Protocol):
    def get(self, key: str) -> Any: ...

    def set(self, key: str, value: Any, ttl: int) -> None: ...


class CachedWeatherProvider:
    def __init__(
        self,
        inner: WeatherProvider,
        *,
        ttl_seconds: int,
        cache: CacheBackend = default_cache,
    ) -> None:
        self._inner = inner
        self._ttl = ttl_seconds
        self._cache = cache

    def hourly_forecast(
        self,
        points: Sequence[Coordinate],
        *,
        start_date: date,
        end_date: date,
    ) -> list[WeatherSeries]:
        if not points:
            return []
        keys = [
            f"weather:v1:{point.lat:.4f}:{point.lon:.4f}:"
            f"{start_date.isoformat()}:{end_date.isoformat()}"
            for point in points
        ]
        cached: list[WeatherSeries | None] = [self._cache.get(key) for key in keys]
        missing = [index for index, series in enumerate(cached) if series is None]
        if missing:
            missing_points = [points[index] for index in missing]
            fresh = self._inner.hourly_forecast(
                missing_points, start_date=start_date, end_date=end_date
            )
            if len(fresh) != len(missing_points):
                raise ProviderResponseError(
                    "Weather service returned the wrong number of locations."
                )
            for index, series in zip(missing, fresh, strict=True):
                self._cache.set(keys[index], series, self._ttl)
                cached[index] = series
        result: list[WeatherSeries] = []
        for series in cached:
            if series is None:
                raise ProviderResponseError("Weather cache failed to populate a series.")
            result.append(series)
        return result


class CachedRoutingProvider:
    def __init__(
        self,
        inner: RoutingProvider,
        *,
        ttl_seconds: int,
        cache: CacheBackend = default_cache,
    ) -> None:
        self._inner = inner
        self._ttl = ttl_seconds
        self._cache = cache

    def geocode(self, query: str, *, limit: int = 5) -> list[GeocodeCandidate]:
        text = query.strip()
        if not text:
            return []
        key = f"routing:v1:geocode:{limit}:{text.casefold()}"
        cached = self._cache.get(key)
        if cached is not None:
            return list(cached)
        results = self._inner.geocode(text, limit=limit)
        self._cache.set(key, tuple(results), self._ttl)
        return results

    def directions(self, origin: Coordinate, destination: Coordinate) -> list[RoutePath]:
        key = (
            f"routing:v1:directions:{origin.lat:.4f},{origin.lon:.4f}:"
            f"{destination.lat:.4f},{destination.lon:.4f}"
        )
        cached = self._cache.get(key)
        if cached is not None:
            return list(cached)
        routes = self._inner.directions(origin, destination)
        self._cache.set(key, tuple(routes), self._ttl)
        return routes
