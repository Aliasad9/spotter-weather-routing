from __future__ import annotations

import time
from typing import Any

import httpx

from planner.providers.errors import (
    ProviderNotConfigured,
    ProviderRateLimited,
    ProviderResponseError,
    ProviderUnavailable,
)

MAX_ATTEMPTS = 2
RETRY_DELAY_SECONDS = 0.25
MAX_RETRY_AFTER_SECONDS = 2.0


def request_json(
    client: httpx.Client,
    method: str,
    url: str,
    *,
    params: dict[str, str] | None = None,
    json_body: dict[str, Any] | None = None,
    data: dict[str, str] | None = None,
    service: str | None = None,
) -> Any:
    for attempt in range(1, MAX_ATTEMPTS + 1):
        can_retry = attempt < MAX_ATTEMPTS
        try:
            response = client.request(method, url, params=params, json=json_body, data=data)
        except httpx.TimeoutException as exc:
            if can_retry:
                time.sleep(RETRY_DELAY_SECONDS)
                continue
            raise ProviderUnavailable("Upstream request timed out.", service=service) from exc
        except httpx.HTTPError as exc:
            if can_retry:
                time.sleep(RETRY_DELAY_SECONDS)
                continue
            raise ProviderUnavailable("Upstream request failed.", service=service) from exc

        status = response.status_code
        if status == 429:
            retry_after = _parse_retry_after(response)
            if can_retry and (retry_after is None or retry_after <= MAX_RETRY_AFTER_SECONDS):
                time.sleep(float(retry_after) if retry_after is not None else RETRY_DELAY_SECONDS)
                continue
            raise ProviderRateLimited(
                "Upstream rate limit reached.",
                service=service,
                retry_after_seconds=retry_after,
                reason=_response_reason(response),
            )
        if status >= 500:
            if can_retry:
                time.sleep(RETRY_DELAY_SECONDS)
                continue
            raise ProviderUnavailable(f"Upstream server error ({status}).", service=service)
        if status in (401, 403):
            raise ProviderNotConfigured("Upstream rejected credentials.")
        if status >= 400:
            raise ProviderResponseError(f"Upstream returned HTTP {status}.", status_code=status)

        try:
            return response.json()
        except ValueError as exc:
            raise ProviderResponseError("Upstream returned invalid JSON.") from exc

    raise ProviderUnavailable("Upstream request failed.", service=service)


def _parse_retry_after(response: httpx.Response) -> int | None:
    raw = response.headers.get("Retry-After")
    if raw is None:
        return None
    try:
        return max(0, int(float(raw)))
    except ValueError:
        return None


def _response_reason(response: httpx.Response) -> str | None:
    try:
        payload = response.json()
    except ValueError:
        return None
    if not isinstance(payload, dict):
        return None
    reason = payload.get("reason")
    if isinstance(reason, str):
        return reason
    error = payload.get("error")
    if isinstance(error, str):
        return error
    return None
