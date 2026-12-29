# Rate limits, caching, and weather providers

This app depends on two external providers and also exposes its own public
API. This document explains the quotas, how the backend reacts, and how to
switch between live and demo weather.

## Weather provider switch: `WEATHER_PROVIDER`

Set in `.env` (loaded by `backend/manage.py` locally) or in the Vercel project
environment for deployments. Default: `live`.

| Value | Source | Use when |
|---|---|---|
| `live` | Open-Meteo `/v1/forecast` | Normal operation / production |
| `demo` | `planner/providers/demo_weather.py` | Local development when Open-Meteo is rate-limited or offline |

`demo` generates deterministic hourly wind/rain/snowfall from a smooth
function of latitude, longitude, and UTC time for any requested date range.
It never makes network calls and never reaches the base No-Travel thresholds
(wind max ~46 mph, rain max 0.55 in/hr, snow max 2.4 in/hr); No Travel can
only occur through the load rule at 45–46 mph with load > 30,000 lb. Routing
still uses OpenRouteService in demo mode.

**Current production note:** Vercel Production is temporarily configured with
`WEATHER_PROVIDER=demo` while the shared Open-Meteo daily quota resets. Set it
back to `live` (or remove the variable, since live is the default) in the
Vercel dashboard to serve real forecasts. No UI badge currently distinguishes
demo from live weather, so remember this when testing or demoing.

## Upstream provider limits

### Open-Meteo (weather, no API key)

- Free tier: **10,000 API calls per IP per day**; multi-location requests count
  per coordinate. `/api/plan` requests all checkpoint coordinates and
  `/api/heatmap` requests up to 250 corridor cells, so one plan + heatmap can
  consume ~150–300 units.
- On exhaustion Open-Meteo returns HTTP `429` with headers such as
  `X-RateLimit-Limit: 10000`, `X-RateLimit-Remaining: 0`,
  `X-RateLimit-Reset: <epoch>`, `Retry-After: <seconds>`, and body
  `{"error":true,"reason":"Daily API request limit exceeded. Please try again tomorrow."}`.
- Reset is at 00:00 UTC. A production API key is required for a paid higher
  limit (`customer-api.open-meteo.com`); the client currently uses the public
  endpoint.

### OpenRouteService / HeiGIT (routing + geocoding, `ORS_API_KEY`)

- Requests go to `https://api.heigit.org` (`/pelias/v1/autocomplete`,
  `/openrouteservice/v2/directions/driving-hgv/geojson`,
  `/openrouteservice/v2/snap/driving-hgv`).
- The public API has per-minute and daily limits per key; 429 responses are
  mapped to `provider_rate_limited` with `retry_after_seconds` when present.
- One plan can issue several ORS calls in parallel: direct route,
  avoid-highways route, two midpoint snaps, up to two via-routes, and up to
  three fallbacks (avoid tolls, avoid highways+tolls, shortest).
- Geocoding is called from the autocomplete field; `/api/geocode` responses
  are cached.

## Backend protection and error handling

- **Caching** (`planner/providers/caching.py`, Django LocMem cache):
  - Weather series cached per rounded coordinate (4 decimals) and exact
    `start_date`/`end_date`, TTL `WEATHER_CACHE_SECONDS` (default 1800 s).
  - Geocode results cached per query/limit and full route-direction sets per
    rounded origin/destination, TTL `ROUTING_CACHE_SECONDS` (default 21600 s).
  - Failures are never cached; demo weather bypasses the cache.
  - LocMem is per process/instance, so caches are local to a warm serverless
    instance and clear on cold starts.
- **Retries** (`planner/providers/http.py`): timeouts, connection errors, 5xx,
  and 429 are retried once with a 0.25 s delay. A 429 with `Retry-After` is
  retried only when the wait is ≤ 2 s; longer waits fail immediately rather
  than blocking the request. 401/403 become `provider_not_configured`.
- **Provider error responses** (HTTP 503 or 502) use the shared envelope:
  ```json
  {
    "error": {
      "code": "provider_rate_limited",
      "message": "Weather service daily limit reached. Try again in about 7 hours.",
      "service": "weather",
      "retry_after_seconds": 23748
    }
  }
  ```
  `service` is `weather` or `routing`; `retry_after_seconds` is included when
  known. Weather daily-limit messages include the wait; routing limits say the
  routing service is rate-limited.

## Our own API throttles

Configured in `backend/config/settings.py` (`DEFAULT_THROTTLE_RATES`) and
`backend/planner/api/throttles.py`, applied per client IP with
`AnonRateThrottle`:

| Endpoint | Scope | Limit |
|---|---|---|
| `POST /api/plan` | `plan` | 10/min |
| `POST /api/heatmap` | `heatmap` | 20/min |
| `GET /api/geocode` | `geocode` | 60/min |
| `GET /api/health` | — | not throttled |

Exceeding a limit returns HTTP 429 with the shared envelope:

```json
{
  "error": {
    "code": "rate_limited",
    "message": "Request was throttled. Expected available in 60 seconds."
  }
}
```

Because the throttle cache is LocMem, limits are enforced per warm serverless
instance, not globally across Vercel's fleet. For strict enforcement add Vercel
WAF/rate limits or a shared Redis/KV cache, and set `NUM_PROXIES` if client IP
behind Vercel's proxy needs `X-Forwarded-For` handling.

## Local testing tips

- Check Open-Meteo directly: `curl -I "https://api.open-meteo.com/v1/forecast?latitude=39.74&longitude=-104.99&hourly=temperature_2m&forecast_days=1"`; a 429 with `Retry-After` means the daily cap is exhausted.
- While rate-limited locally, set `WEATHER_PROVIDER=demo` in `.env` and restart
  `manage.py runserver`. Routing still uses ORS, so keep a valid `ORS_API_KEY`.
- To restore live weather, set `WEATHER_PROVIDER=live` (or remove the line) and
  restart.
- To avoid hitting our own 10/min plan throttle while testing load thresholds,
  wait a minute or restart the local server (LocMem resets).
