from datetime import UTC, date, datetime, timedelta

import pytest
from planner.domain.errors import DepartureOutOfRange, InvalidTripInput
from planner.domain.route_types import Coordinate
from planner.services.departure import (
    find_timezone_name,
    forecast_date_range,
    resolve_departure,
)

DENVER = Coordinate(39.7392, -104.9903)
NOW = datetime(2026, 12, 29, 16, 0, tzinfo=UTC)


def test_finds_denver_timezone() -> None:
    assert find_timezone_name(DENVER) == "America/Denver"


def test_blank_departure_defaults_to_next_whole_local_hour() -> None:
    resolved = resolve_departure(None, DENVER, NOW)

    assert resolved.timezone_name == "America/Denver"
    assert resolved.local_naive == datetime(2026, 12, 29, 10, 0)
    assert resolved.utc == datetime(2026, 12, 29, 17, 0, tzinfo=UTC)


def test_local_departure_is_interpreted_in_origin_timezone() -> None:
    resolved = resolve_departure("2026-12-29T09:30", DENVER, NOW)

    assert resolved.local_naive == datetime(2026, 12, 29, 9, 30)
    assert resolved.utc == datetime(2026, 12, 29, 16, 30, tzinfo=UTC)


def test_past_departure_is_rejected() -> None:
    with pytest.raises(DepartureOutOfRange):
        resolve_departure("2026-12-29T08:00", DENVER, NOW)


def test_departure_within_forecast_window_is_accepted() -> None:
    later = (NOW + timedelta(days=12)).astimezone(UTC)
    local = later.astimezone(__import__("zoneinfo").ZoneInfo("America/Denver"))
    raw = local.strftime("%Y-%m-%dT%H:%M")

    resolved = resolve_departure(raw, DENVER, NOW)

    assert resolved.utc == later.replace(second=0, microsecond=0)


def test_forecast_range_still_rejects_trip_past_sixteen_days() -> None:
    departure = NOW + timedelta(days=15)
    with pytest.raises(DepartureOutOfRange):
        forecast_date_range(departure, departure + timedelta(hours=48), NOW)


def test_invalid_format_is_rejected() -> None:
    with pytest.raises(InvalidTripInput):
        resolve_departure("tomorrow morning", DENVER, NOW)


def test_offset_aware_input_is_rejected() -> None:
    with pytest.raises(InvalidTripInput):
        resolve_departure("2026-12-29T09:00-07:00", DENVER, NOW)


def test_nonexistent_dst_time_is_rejected() -> None:
    spring_forward_morning = datetime(2026, 3, 8, 12, 0, tzinfo=UTC)

    with pytest.raises(InvalidTripInput):
        resolve_departure("2026-03-08T02:30", DENVER, spring_forward_morning)


def test_forecast_range_covers_end_date_and_extra_hour() -> None:
    departure = datetime(2026, 12, 29, 16, 30, tzinfo=UTC)
    end = departure + timedelta(hours=48)

    start_date, end_date = forecast_date_range(departure, end, NOW)

    assert start_date == date(2026, 12, 29)
    assert end_date == date(2026, 12, 31)


def test_forecast_range_rejects_past_start_date() -> None:
    with pytest.raises(DepartureOutOfRange):
        forecast_date_range(
            datetime(2026, 12, 28, 23, 0, tzinfo=UTC),
            datetime(2026, 12, 29, 2, 0, tzinfo=UTC),
            NOW,
        )


def test_forecast_range_rejects_window_past_16_days() -> None:
    departure = NOW + timedelta(days=15)

    with pytest.raises(DepartureOutOfRange):
        forecast_date_range(departure, departure + timedelta(hours=10), NOW)
