from __future__ import annotations

from datetime import datetime, timezone

from django.conf import settings

from planner.providers.open_meteo import OpenMeteoClient
from planner.providers.ors import OrsClient


def make_ors_client() -> OrsClient:
    return OrsClient(
        api_key=settings.ORS_API_KEY,
        base_url=settings.ORS_BASE_URL,
        timeout_seconds=settings.ORS_TIMEOUT_SECONDS,
    )


def make_weather_client() -> OpenMeteoClient:
    return OpenMeteoClient(
        base_url=settings.OPEN_METEO_BASE_URL,
        timeout_seconds=settings.OPEN_METEO_TIMEOUT_SECONDS,
    )


def utc_now() -> datetime:
    return datetime.now(timezone.utc)
