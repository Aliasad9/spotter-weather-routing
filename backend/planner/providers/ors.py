from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import httpx

from planner.domain.errors import RouteNotFound
from planner.domain.route_types import Coordinate, RoutePath
from planner.providers.errors import (
    ProviderNotConfigured,
    ProviderResponseError,
)
from planner.providers.http import request_json

METERS_PER_MILE = 1609.344
SECONDS_PER_MINUTE = 60.0
MAX_ALTERNATIVES = 3


@dataclass(frozen=True)
class GeocodeCandidate:
    label: str
    lat: float
    lon: float
    layer: str


class OrsClient:
    def __init__(
        self,
        *,
        api_key: str,
        base_url: str,
        timeout_seconds: float = 25.0,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        if not api_key.strip():
            raise ProviderNotConfigured("ORS_API_KEY is not configured.")
        self._api_key = api_key
        self._base_url = base_url.rstrip("/")
        self._timeout_seconds = timeout_seconds
        self._transport = transport

    def geocode(self, query: str, *, limit: int = 5) -> list[GeocodeCandidate]:
        text = query.strip()
        if not text:
            return []

        with self._client() as client:
            payload = request_json(
                client,
                "GET",
                "/geocode/autocomplete",
                params={"text": text, "size": str(limit)},
            )

        if not isinstance(payload, dict) or not isinstance(payload.get("features"), list):
            raise ProviderResponseError("Geocoder returned an unexpected response.")

        candidates: list[GeocodeCandidate] = []
        for feature in payload["features"]:
            candidate = _parse_geocode_feature(feature)
            if candidate is not None:
                candidates.append(candidate)
            if len(candidates) >= limit:
                break

        return candidates

    def directions(self, origin: Coordinate, destination: Coordinate) -> list[RoutePath]:
        payload = {
            "coordinates": [
                [origin.lon, origin.lat],
                [destination.lon, destination.lat],
            ],
            "alternative_routes": {
                "target_count": MAX_ALTERNATIVES,
                "share_factor": 0.6,
                "weight_factor": 1.4,
            },
            "instructions": False,
        }
        with self._client() as client:
            try:
                response = request_json(
                    client,
                    "POST",
                    "/v2/directions/driving-hgv/geojson",
                    json_body=payload,
                )
            except ProviderResponseError as exc:
                if exc.status_code in (400, 404):
                    raise RouteNotFound("No truck route found between these locations.") from exc
                raise

        if not isinstance(response, dict):
            raise ProviderResponseError("Router returned an unexpected response.")
        features = response.get("features")
        if not isinstance(features, list) or not features:
            raise RouteNotFound("No truck route found between these locations.")

        routes: list[RoutePath] = []
        for index, feature in enumerate(features[:MAX_ALTERNATIVES], start=1):
            routes.append(_parse_route_feature(feature, index))

        return routes

    def _client(self) -> httpx.Client:
        return httpx.Client(
            base_url=self._base_url,
            timeout=self._timeout_seconds,
            headers={
                "Authorization": self._api_key,
                "Accept": "application/json, application/geo+json",
                "User-Agent": "spotter-weather-routing/1.0",
            },
            transport=self._transport,
        )


def _parse_geocode_feature(feature: Any) -> GeocodeCandidate | None:
    if not isinstance(feature, dict):
        return None
    properties = feature.get("properties")
    geometry = feature.get("geometry")
    if not isinstance(properties, dict) or not isinstance(geometry, dict):
        return None
    coordinates = geometry.get("coordinates")
    if not isinstance(coordinates, list) or len(coordinates) < 2:
        return None
    label = properties.get("label") or properties.get("name")
    if not isinstance(label, str) or not label.strip():
        return None
    try:
        lon = float(coordinates[0])
        lat = float(coordinates[1])
    except (TypeError, ValueError):
        return None
    layer = properties.get("layer")

    return GeocodeCandidate(
        label=label.strip(),
        lat=lat,
        lon=lon,
        layer=str(layer) if layer is not None else "",
    )


def _parse_route_feature(feature: Any, index: int) -> RoutePath:
    if not isinstance(feature, dict):
        raise ProviderResponseError("Router feature is malformed.")
    properties = feature.get("properties")
    geometry = feature.get("geometry")
    if not isinstance(properties, dict) or not isinstance(geometry, dict):
        raise ProviderResponseError("Router route is missing summary or geometry.")
    summary = properties.get("summary")
    coordinates = geometry.get("coordinates")
    if not isinstance(summary, dict) or not isinstance(coordinates, list):
        raise ProviderResponseError("Router route shape is invalid.")
    try:
        distance_m = float(summary["distance"])
        duration_s = float(summary["duration"])
        parsed_coordinates = tuple(
            Coordinate(lat=float(point[1]), lon=float(point[0])) for point in coordinates
        )
    except (KeyError, TypeError, ValueError, IndexError) as exc:
        raise ProviderResponseError("Router route numbers are invalid.") from exc

    try:
        return RoutePath(
            route_id=f"route-{index}",
            coordinates=parsed_coordinates,
            distance_mi=distance_m / METERS_PER_MILE,
            duration_min=duration_s / SECONDS_PER_MINUTE,
        )
    except ValueError as exc:
        raise ProviderResponseError("Router route values are invalid.") from exc
