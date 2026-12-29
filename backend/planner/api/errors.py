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
        return _error_response(
            "provider_rate_limited",
            "A routing or weather service is rate-limited. Try again shortly.",
            status.HTTP_503_SERVICE_UNAVAILABLE,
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


def _error_response(code: str, message: str, status_code: int) -> Response:
    return Response(
        {"error": {"code": code, "message": message}},
        status=status_code,
    )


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

    payload: dict[str, Any] = {
        "error": {
            "code": (
                "validation_error"
                if response.status_code == status.HTTP_400_BAD_REQUEST
                else "request_error"
            ),
            "message": message,
        }
    }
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
