from datetime import date, datetime, timedelta, timezone

from planner.domain.route_types import Coordinate, Place, RoutePath
from planner.domain.weather import WeatherReading

NOW = datetime(2026, 12, 29, 16, 0, tzinfo=timezone.utc)
ORIGIN = Place(label="Denver, CO", lat=39.7392, lon=-104.9903)
DESTINATION = Place(label="Kansas City, MO", lat=39.0997, lon=-94.5786)


def make_path(route_id: str, distance: float, duration: float) -> RoutePath:
    return RoutePath(
        route_id=route_id,
        coordinates=(
            Coordinate(ORIGIN.lat, ORIGIN.lon),
            Coordinate(DESTINATION.lat, DESTINATION.lon),
        ),
        distance_mi=distance,
        duration_min=duration,
    )


class FakeRouting:
    def __init__(self, routes: list[RoutePath]) -> None:
        self.routes = routes
        self.calls = 0

    def geocode(self, query: str, *, limit: int = 5):
        return []

    def directions(self, origin: Coordinate, destination: Coordinate):
        self.calls += 1
        return list(self.routes)


class FakeWeather:
    def __init__(self, reading: WeatherReading, *, short_result: bool = False) -> None:
        self.reading = reading
        self.short_result = short_result
        self.calls: list[dict] = []

    def hourly_forecast(self, points, *, start_date: date, end_date: date):
        self.calls.append(
            {
                "count": len(points),
                "points": list(points),
                "start_date": start_date,
                "end_date": end_date,
            }
        )
        start = datetime(start_date.year, start_date.month, start_date.day, tzinfo=timezone.utc)
        end = datetime(
            end_date.year, end_date.month, end_date.day, tzinfo=timezone.utc
        ) + timedelta(days=1)
        series = []
        timestamp = start
        while timestamp < end:
            series.append((timestamp, self.reading))
            timestamp += timedelta(hours=1)
        result_count = max(0, len(points) - 1) if self.short_result else len(points)

        return [tuple(series) for _ in range(result_count)]
