from __future__ import annotations

from collections.abc import Sequence
from datetime import date
from typing import Protocol

from planner.domain.route_types import Coordinate, RoutePath
from planner.domain.weather import WeatherSeries
from planner.providers.ors import GeocodeCandidate


class RoutingProvider(Protocol):
    def geocode(self, query: str, *, limit: int = 5) -> list[GeocodeCandidate]: ...

    def directions(self, origin: Coordinate, destination: Coordinate) -> list[RoutePath]: ...


class WeatherProvider(Protocol):
    def hourly_forecast(
        self,
        points: Sequence[Coordinate],
        *,
        start_date: date,
        end_date: date,
    ) -> list[WeatherSeries]: ...
