from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from timezonefinder import TimezoneFinder

from planner.domain.assessment_types import ResolvedDeparture
from planner.domain.errors import DepartureOutOfRange, InvalidTripInput
from planner.domain.route_types import Coordinate

MAX_DEPARTURE_AHEAD_DAYS = 11
FORECAST_WINDOW_DAYS = 16
TIMEZONE_FINDER = TimezoneFinder()


def find_timezone_name(coordinate: Coordinate) -> str | None:
    return TIMEZONE_FINDER.timezone_at(lat=coordinate.lat, lng=coordinate.lon)


def resolve_departure(
    departure_local: str | None,
    origin: Coordinate,
    now_utc: datetime,
) -> ResolvedDeparture:
    if now_utc.tzinfo is None:
        raise ValueError("now_utc must be timezone-aware.")

    timezone_name = find_timezone_name(origin)
    if timezone_name is None:
        raise InvalidTripInput("Could not resolve a timezone for the origin.")
    origin_zone = ZoneInfo(timezone_name)

    if departure_local is None or not departure_local.strip():
        local_aware = _next_whole_hour(now_utc, origin_zone)
        local_naive = local_aware.replace(tzinfo=None)
    else:
        local_naive = _parse_local_departure(departure_local)
        local_aware = _attach_origin_timezone(local_naive, origin_zone)

    departure_utc = local_aware.astimezone(timezone.utc)
    _validate_departure_window(departure_utc, now_utc)

    return ResolvedDeparture(
        local_naive=local_naive,
        utc=departure_utc,
        timezone_name=timezone_name,
    )


def forecast_date_range(
    departure_utc: datetime, required_end_utc: datetime, now_utc: datetime
) -> tuple[date, date]:
    if departure_utc.tzinfo is None or required_end_utc.tzinfo is None:
        raise ValueError("Forecast range timestamps must be timezone-aware.")

    start_date = departure_utc.date()
    end_date = (required_end_utc + timedelta(hours=1)).date()
    latest_allowed = now_utc.date() + timedelta(days=FORECAST_WINDOW_DAYS - 1)

    if start_date < now_utc.date():
        raise DepartureOutOfRange("Departure is in the past.")
    if end_date > latest_allowed:
        raise DepartureOutOfRange(
            "This trip and its 48-hour heatmap exceed the 16-day forecast window. "
            "Choose an earlier departure."
        )

    return start_date, end_date


def _next_whole_hour(now_utc: datetime, origin_zone: ZoneInfo) -> datetime:
    local_now = now_utc.astimezone(origin_zone)
    current_hour = local_now.replace(minute=0, second=0, microsecond=0)

    return current_hour + timedelta(hours=1)


def _parse_local_departure(raw: str) -> datetime:
    try:
        parsed = datetime.fromisoformat(raw.strip())
    except ValueError as exc:
        raise InvalidTripInput(
            "Departure must be a local date-time like 2026-12-29T09:00."
        ) from exc
    if parsed.tzinfo is not None:
        raise InvalidTripInput("Departure must be origin local time without a timezone offset.")

    return parsed


def _attach_origin_timezone(local_naive: datetime, origin_zone: ZoneInfo) -> datetime:
    local_aware = local_naive.replace(tzinfo=origin_zone)
    roundtrip = local_aware.astimezone(timezone.utc).astimezone(origin_zone)
    if roundtrip.replace(tzinfo=None) != local_naive:
        raise InvalidTripInput(
            "That departure time does not exist in the origin timezone "
            "because of a daylight-saving change."
        )

    return local_aware


def _validate_departure_window(departure_utc: datetime, now_utc: datetime) -> None:
    if departure_utc < now_utc:
        raise DepartureOutOfRange("Departure must be in the future.")
    latest = now_utc + timedelta(days=MAX_DEPARTURE_AHEAD_DAYS)
    if departure_utc > latest:
        raise DepartureOutOfRange(
            f"Departure must be within the next {MAX_DEPARTURE_AHEAD_DAYS} days "
            "so the trip and 48-hour forecast stay inside the 16-day forecast window."
        )
