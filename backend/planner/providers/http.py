from __future__ import annotations

from typing import Any

import httpx

from planner.providers.errors import (
    ProviderNotConfigured,
    ProviderRateLimited,
    ProviderResponseError,
    ProviderUnavailable,
)


def request_json(
    client: httpx.Client,
    method: str,
    url: str,
    *,
    params: dict[str, str] | None = None,
    json_body: dict[str, Any] | None = None,
    data: dict[str, str] | None = None,
) -> Any:
    try:
        response = client.request(method, url, params=params, json=json_body, data=data)
    except httpx.TimeoutException as exc:
        raise ProviderUnavailable("Upstream request timed out.") from exc
    except httpx.HTTPError as exc:
        raise ProviderUnavailable("Upstream request failed.") from exc

    status = response.status_code
    if status == 429:
        raise ProviderRateLimited("Upstream rate limit reached.")
    if status in (401, 403):
        raise ProviderNotConfigured("Upstream rejected credentials.")
    if status >= 500:
        raise ProviderUnavailable(f"Upstream server error ({status}).")
    if status >= 400:
        raise ProviderResponseError(f"Upstream returned HTTP {status}.", status_code=status)

    try:
        return response.json()
    except ValueError as exc:
        raise ProviderResponseError("Upstream returned invalid JSON.") from exc
