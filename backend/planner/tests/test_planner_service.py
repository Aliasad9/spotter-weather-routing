from datetime import date, datetime, timezone

import pytest
from planner.domain.errors import (
    DepartureOutOfRange,
    InvalidTripInput,
    RouteNotFound,
    WeatherDataUnavailable,
)
from planner.domain.weather import WeatherReading
from planner.services.planner import PlanRequest, plan_trip
from service_fakes import DESTINATION, NOW, ORIGIN, FakeRouting, FakeWeather, make_path

CALM = WeatherReading(wind_mph=5.0, rain_in_hr=0.0, snow_in_hr=0.0)


def test_plan_trip_orchestrates_routes_weather_ranking_and_corridor() -> None:
    ors = FakeRouting([make_path("raw-1", 600.0, 620.0), make_path("raw-2", 620.0, 650.0)])
    weather = FakeWeather(WeatherReading(wind_mph=36.0, rain_in_hr=0.05, snow_in_hr=0.0))
    request = PlanRequest(
        origin=ORIGIN,
        destination=DESTINATION,
        departure_local=None,
        load_lb=42_000.0,
        interval_mi=50,
    )

    trip = plan_trip(request, ors=ors, weather=weather, now_utc=NOW)

    assert ors.calls == 1
    assert [route.route_id for route in trip.routes] == ["route-1", "route-2"]
    assert trip.routes[0].recommended is True
    assert trip.routes[0].rank == 1
    assert trip.recommendation.route_id == "route-1"
    assert trip.departure.local_naive == datetime(2026, 12, 29, 10, 0)
    assert all(route.summary.severe_miles > 0 for route in trip.routes)
    assert all(route.summary.no_travel_miles == 0 for route in trip.routes)
    assert weather.calls[0]["count"] == sum(len(route.checkpoints) for route in trip.routes)
    assert 0 < len(trip.corridor.cells) <= 250
    assert trip.corridor.rows > 0
    assert trip.corridor.cols > 0


def test_plan_trip_requests_forecast_through_heatmap_window() -> None:
    ors = FakeRouting([make_path("raw-1", 50.0, 60.0)])
    weather = FakeWeather(CALM)
    request = PlanRequest(ORIGIN, DESTINATION, None, 1_000.0, 25)

    plan_trip(request, ors=ors, weather=weather, now_utc=NOW)

    call = weather.calls[0]
    assert call["start_date"] == date(2026, 12, 29)
    assert call["end_date"] == date(2026, 12, 31)


def test_plan_trip_handles_fewer_than_three_routes() -> None:
    ors = FakeRouting([make_path("raw-1", 50.0, 60.0)])
    weather = FakeWeather(CALM)
    request = PlanRequest(ORIGIN, DESTINATION, None, 1_000.0, 25)

    trip = plan_trip(request, ors=ors, weather=weather, now_utc=NOW)

    assert len(trip.routes) == 1
    assert trip.routes[0].recommended is True


def test_plan_trip_rejects_same_origin_and_destination() -> None:
    ors = FakeRouting([make_path("raw-1", 50.0, 60.0)])
    weather = FakeWeather(CALM)
    request = PlanRequest(ORIGIN, ORIGIN, None, 1_000.0, 25)

    with pytest.raises(InvalidTripInput):
        plan_trip(request, ors=ors, weather=weather, now_utc=NOW)


def test_plan_trip_raises_route_not_found_when_router_returns_none() -> None:
    ors = FakeRouting([])
    weather = FakeWeather(CALM)
    request = PlanRequest(ORIGIN, DESTINATION, None, 1_000.0, 25)

    with pytest.raises(RouteNotFound):
        plan_trip(request, ors=ors, weather=weather, now_utc=NOW)


def test_plan_trip_rejects_mismatched_weather_series_count() -> None:
    ors = FakeRouting([make_path("raw-1", 50.0, 60.0)])
    weather = FakeWeather(CALM, short_result=True)
    request = PlanRequest(ORIGIN, DESTINATION, None, 1_000.0, 25)

    with pytest.raises(WeatherDataUnavailable):
        plan_trip(request, ors=ors, weather=weather, now_utc=NOW)


def test_plan_trip_rejects_departure_whose_heatmap_exceeds_forecast() -> None:
    late_now = datetime(2026, 12, 18, 12, 0, tzinfo=timezone.utc)
    ors = FakeRouting([make_path("raw-1", 50.0, 60.0)])
    weather = FakeWeather(CALM)
    request = PlanRequest(
        ORIGIN,
        DESTINATION,
        departure_local="2026-12-29T10:00",
        load_lb=1_000.0,
        interval_mi=25,
    )

    with pytest.raises(DepartureOutOfRange):
        plan_trip(request, ors=ors, weather=weather, now_utc=late_now)
