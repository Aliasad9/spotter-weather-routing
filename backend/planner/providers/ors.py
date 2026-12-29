from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, replace
from typing import Any

import httpx

from planner.domain.errors import RouteNotFound
from planner.domain.route_types import Coordinate, RoutePath
from planner.providers.errors import ProviderNotConfigured, ProviderResponseError
from planner.providers.http import request_json
from planner.providers.ors_routes import (
    build_route_options,
    parse_route_response,
    parse_snap_location,
)

GEOCODE_PATH = "/pelias/v1/autocomplete"
DIRECTIONS_PATH = "/openrouteservice/v2/directions/driving-hgv/geojson"
SNAP_PATH = "/openrouteservice/v2/snap/driving-hgv"
SNAP_RADIUS_METERS = 50_000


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
                GEOCODE_PATH,
                params={"text": text, "size": str(limit)},
                service="routing",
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

    def route(
        self,
        waypoints: Sequence[Coordinate],
        *,
        options: dict[str, object] | None = None,
        preference: str | None = None,
    ) -> RoutePath:
        if len(waypoints) < 2:
            raise ValueError("A route requires at least two waypoints.")
        body: dict[str, Any] = {
            "coordinates": [[point.lon, point.lat] for point in waypoints],
            "instructions": False,
        }
        if options is not None:
            body["options"] = options
        if preference is not None:
            body["preference"] = preference

        with self._client() as client:
            try:
                response = request_json(
                    client,
                    "POST",
                    DIRECTIONS_PATH,
                    json_body=body,
                    service="routing",
                )
            except ProviderResponseError as exc:
                if exc.status_code in (400, 404):
                    raise RouteNotFound("No truck route found between these locations.") from exc
                raise

        return parse_route_response(response, index=1)

    def snap(self, coordinate: Coordinate) -> Coordinate | None:
        body = {
            "locations": [[coordinate.lon, coordinate.lat]],
            "radius": SNAP_RADIUS_METERS,
        }
        with self._client() as client:
            try:
                payload = request_json(
                    client,
                    "POST",
                    SNAP_PATH,
                    json_body=body,
                    service="routing",
                )
            except ProviderResponseError as exc:
                if exc.status_code in (400, 404):
                    return None
                raise

        return parse_snap_location(payload)

    def directions(self, origin: Coordinate, destination: Coordinate) -> list[RoutePath]:
        options = build_route_options(
            origin,
            destination,
            route=self.route,
            snap=self.snap,
        )
        return [
            replace(route, route_id=f"route-{index}")
            for index, route in enumerate(options, start=1)
        ]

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
