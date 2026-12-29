from __future__ import annotations

from typing import Any

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

from planner.domain.errors import DomainError, RouteNotFound, WeatherDataUnavailable
from planner.providers.errors import (
    ProviderNotConfigured,
    ProviderRateLimited,
    ProviderResponseError,
    ProviderUnavailable,
)


def api_exception_handler(exc: Exception, context: dict[str, Any]) -> Response | None:
    if isinstance(exc, DomainError):
        return _domain_error_response(exc)
    if isinstance(exc, ProviderNotConfigured):
        return _error_response(
            "provider_not_configured",
            "Routing service is not configured or rejected its API key.",
            status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    if isinstance(exc, ProviderRateLimited):
        details: dict[str, Any] = {}
        if exc.service:
            details["service"] = exc.service
        if exc.retry_after_seconds is not None:
            details["retry_after_seconds"] = exc.retry_after_seconds
        return _error_response(
            "provider_rate_limited",
            _rate_limit_message(exc),
            status.HTTP_503_SERVICE_UNAVAILABLE,
            details=details,
        )
    if isinstance(exc, ProviderUnavailable):
        return _error_response(
            "provider_unavailable",
            "A routing or weather service is temporarily unavailable. Try again.",
            status.HTTP_502_BAD_GATEWAY,
        )
    if isinstance(exc, ProviderResponseError):
        return _error_response(
            "provider_response_error",
            "A routing or weather service returned an unexpected response.",
            status.HTTP_502_BAD_GATEWAY,
        )

    response = exception_handler(exc, context)
    if response is None:
        return None

    return _normalize_drf_response(response)


def _domain_error_response(exc: DomainError) -> Response:
    if isinstance(exc, RouteNotFound):
        return _error_response(exc.code, str(exc), status.HTTP_422_UNPROCESSABLE_ENTITY)
    if isinstance(exc, WeatherDataUnavailable):
        return _error_response(exc.code, str(exc), status.HTTP_502_BAD_GATEWAY)

    return _error_response(exc.code, str(exc), status.HTTP_400_BAD_REQUEST)


def _rate_limit_message(exc: ProviderRateLimited) -> str:
    if exc.service == "weather":
        reason = (exc.reason or "").lower()
        if "daily" in reason and "limit" in reason:
            wait = _format_wait(exc.retry_after_seconds)
            return f"Weather service daily limit reached. Try again {wait}."
        return "Weather service is rate-limited. Try again shortly."
    if exc.service == "routing":
        return "Routing service is rate-limited. Try again shortly."
    return "A routing or weather service is rate-limited. Try again shortly."


def _format_wait(seconds: int | None) -> str:
    if seconds is None or seconds <= 0:
        return "shortly"
    if seconds < 60:
        return f"in {seconds} seconds"
    if seconds < 3600:
        minutes = round(seconds / 60)
        return f"in about {minutes} minute{'s' if minutes != 1 else ''}"
    hours = round(seconds / 3600)
    return f"in about {hours} hour{'s' if hours != 1 else ''}"


def _error_response(
    code: str,
    message: str,
    status_code: int,
    *,
    details: dict[str, Any] | None = None,
) -> Response:
    error: dict[str, Any] = {"code": code, "message": message}
    if details:
        error.update(details)
    return Response({"error": error}, status=status_code)


def _normalize_drf_response(response: Response) -> Response:
    data = response.data
    fields: dict[str, Any] | None = None
    message = "The request could not be completed."

    if response.status_code == status.HTTP_400_BAD_REQUEST:
        if isinstance(data, dict) and set(data.keys()) == {"detail"}:
            message = str(data["detail"])
        elif isinstance(data, dict):
            message = "Please correct the highlighted fields."
            fields = _clean_errors(data)
        elif isinstance(data, list):
            message = "Please correct the request."
            fields = {"non_field_errors": _clean_errors(data)}
    elif isinstance(data, dict) and "detail" in data:
        message = str(data["detail"])

    code = "request_error"
    if response.status_code == status.HTTP_400_BAD_REQUEST:
        code = "validation_error"
    elif response.status_code == status.HTTP_429_TOO_MANY_REQUESTS:
        code = "rate_limited"

    payload: dict[str, Any] = {"error": {"code": code, "message": message}}
    if fields is not None:
        payload["error"]["fields"] = fields
    response.data = payload

    return response


def _clean_errors(value: Any) -> Any:
    if isinstance(value, dict):
        return {str(key): _clean_errors(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_clean_errors(item) for item in value]

    return str(value)
