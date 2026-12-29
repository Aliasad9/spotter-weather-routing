import json
from datetime import date, datetime, timedelta, timezone

from planner.domain.route_types import Coordinate, RoutePath
from planner.domain.weather import WeatherReading
from planner.providers.ors import GeocodeCandidate

NOW = datetime(2026, 12, 29, 16, 0, tzinfo=timezone.utc)


class FakeRouting:
    def __init__(self, routes: list[RoutePath] | None = None) -> None:
        self.routes = (
            routes
            if routes is not None
            else [
                RoutePath(
                    route_id="raw-1",
                    coordinates=(
                        Coordinate(39.7392, -104.9903),
                        Coordinate(39.0997, -94.5786),
                    ),
                    distance_mi=600.0,
                    duration_min=600.0,
                ),
                RoutePath(
                    route_id="raw-2",
                    coordinates=(
                        Coordinate(39.7392, -104.9903),
                        Coordinate(39.3, -95.0),
                        Coordinate(39.0997, -94.5786),
                    ),
                    distance_mi=630.0,
                    duration_min=660.0,
                ),
            ]
        )

    def geocode(self, query: str, *, limit: int = 5):
        return [
            GeocodeCandidate(
                label="Denver, Colorado, USA",
                lat=39.7392,
                lon=-104.9903,
                layer="locality",
            )
        ][:limit]

    def directions(self, origin: Coordinate, destination: Coordinate):
        return list(self.routes)


class FakeWeather:
    def __init__(self, reading: WeatherReading | None = None) -> None:
        self.reading = reading or WeatherReading(wind_mph=20.0, rain_in_hr=0.0, snow_in_hr=0.0)

    def hourly_forecast(self, points, *, start_date: date, end_date: date):
        start = datetime(start_date.year, start_date.month, start_date.day, tzinfo=timezone.utc)
        end = datetime(
            end_date.year, end_date.month, end_date.day, tzinfo=timezone.utc
        ) + timedelta(days=1)
        series = []
        timestamp = start
        while timestamp < end:
            series.append((timestamp, self.reading))
            timestamp += timedelta(hours=1)

        return [tuple(series) for _ in points]


def post_json(client, path: str, payload: dict):
    return client.post(path, data=json.dumps(payload), content_type="application/json")


def plan_payload(**overrides) -> dict:
    payload = {
        "origin": {"label": "Denver, CO", "lat": 39.7392, "lon": -104.9903},
        "destination": {"label": "Kansas City, MO", "lat": 39.0997, "lon": -94.5786},
        "departure_local": None,
        "load_lb": 42_000,
        "interval_mi": 25,
    }
    payload.update(overrides)

    return payload
