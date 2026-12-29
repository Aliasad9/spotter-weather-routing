from __future__ import annotations

from datetime import datetime, timezone

from django.conf import settings

from planner.providers.caching import CachedRoutingProvider, CachedWeatherProvider
from planner.providers.demo_weather import DemoWeatherClient
from planner.providers.open_meteo import OpenMeteoClient
from planner.providers.ors import OrsClient
from planner.providers.protocols import RoutingProvider, WeatherProvider


def make_ors_client() -> RoutingProvider:
    client = OrsClient(
        api_key=settings.ORS_API_KEY,
        base_url=settings.ORS_BASE_URL,
        timeout_seconds=settings.ORS_TIMEOUT_SECONDS,
    )
    return CachedRoutingProvider(client, ttl_seconds=settings.ROUTING_CACHE_SECONDS)


def make_weather_client() -> WeatherProvider:
    if settings.WEATHER_PROVIDER == "demo":
        return DemoWeatherClient()
    client = OpenMeteoClient(
        base_url=settings.OPEN_METEO_BASE_URL,
        timeout_seconds=settings.OPEN_METEO_TIMEOUT_SECONDS,
    )
    return CachedWeatherProvider(client, ttl_seconds=settings.WEATHER_CACHE_SECONDS)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)
