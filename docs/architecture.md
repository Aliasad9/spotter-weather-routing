# Architecture and API

## High-level flow

```
Browser (Vercel service: frontend/)
  form + map + heatmap slider
        │  same-origin /api/* requests
        ▼
Django API (Vercel service: backend/)
  api/views.py ──► services/planner.py ──► domain/ (risk, sampling, ranking, corridor)
        │                    │
        │                    ├──► providers/ors.py          OpenRouteService
        │                    └──► providers/open_meteo.py   Open-Meteo
        └──► services/heatmap.py ──► domain/ + open_meteo.py
```

Two Vercel Services share one project and public domain. Top-level rewrites in
`vercel.json` send `/api/(.*)` to the Django service and everything else to the
Vite frontend, so the browser only makes same-origin requests (no CORS).

## Backend layout

- `planner/domain/` — dependency-free rules and algorithms; no Django or HTTP.
  - `risk.py` — thresholds, load overrides, `RiskAssessment`; risk levels carry
    labels, color-vision-aware colors, and short letter codes (L/M/H/S/X).
  - `weather.py` — normalized reading type and hourly interpolation.
  - `sampling.py` — haversine distances, checkpoint placement, ETAs.
  - `recommendation.py` — summaries, lexicographic ranking, reasons, warning.
  - `corridor.py` — regular corridor grid over the union of routes, clipped
    to a 25-mile buffer and capped at 250 cells.
  - `assessment_types.py`, `route_types.py`, `errors.py` — typed contracts.
- `planner/providers/` — isolated HTTP clients and error taxonomy.
  - `ors.py` — HeiGIT API: `/pelias/v1/autocomplete`,
    `/openrouteservice/v2/directions/driving-hgv/geojson`, and
    `/openrouteservice/v2/snap/driving-hgv`.
  - `ors_routes.py` — parallel candidate-route generation and distinctness
    filtering for up to three options.
  - `open_meteo.py` — batched POST `/v1/forecast` in mph and inches, UTC.
  - `demo_weather.py` — deterministic local forecasts when `WEATHER_PROVIDER=demo`.
  - `caching.py` — per-coordinate weather cache and route/geocode cache.
  - `http.py` — timeout/status mapping, bounded retry for transient errors,
    and rate-limit metadata (`Retry-After`, service, reason).
- `planner/services/` — orchestration.
  - `departure.py` — origin timezone lookup, departure validation, forecast
    date window checks.
  - `planner.py` — geocode input is already resolved; routes, samples, batches
    weather, assesses checkpoints, ranks, builds the corridor grid.
  - `heatmap.py` — 49 hourly risk layers for every corridor grid cell.
  - `geocoding.py` — search results with timezone labels.
- `planner/api/` — DRF views, input serializers, response builders, consistent
  error envelope, client factories.
- `planner/tests/` — boundary-heavy unit tests, provider contract tests using
  `httpx.MockTransport`, service tests with fakes, and API tests via Django's
  test client.

Production has no database, sessions, admin, static-files app, or migrations.
`DATABASES = {}`; `DJANGO_SECRET_KEY` is required when `DJANGO_DEBUG` is not
`1`. Django is served as a WSGI function via `config.wsgi:application`.

## API endpoints

All responses are JSON. Errors share one envelope:

```json
{ "error": { "code": "route_not_found", "message": "…", "fields": { "q": ["…"] } } }
```

### `GET /api/health`

`200 {"status":"ok"}`.

### `GET /api/geocode?q=<text>`

Returns up to five candidates from ORS with `label`, `lat`, `lon`, `layer`,
and `timezone`. Blank or overlong queries return `400 validation_error`.

### `POST /api/plan`

Request:

```json
{
  "origin": { "label": "Denver, CO", "lat": 39.7392, "lon": -104.9903 },
  "destination": { "label": "Kansas City, MO", "lat": 39.0997, "lon": -94.5786 },
  "departure_local": null,
  "load_lb": 42000,
  "interval_mi": 25
}
```

- `departure_local` is optional naive origin-local ISO time (`YYYY-MM-DDTHH:MM`).
  Blank/null means the next whole hour in the origin timezone.
- `interval_mi` must be 10, 25, or 50.

Response includes:

- resolved `origin`, `destination`, `departure` (`local`, `utc`, `timezone`),
  `load_lb`, `interval_mi`;
- `routes[]` sorted by rank with `id`, `rank`, `recommended`, GeoJSON
  `geometry` (`LineString`, `[lon, lat]`), `checkpoints[]` and `summary`;
- per checkpoint: `index`, `lat`, `lon`, `distance_mi`, `segment_miles`,
  `eta_utc`, `weather` (`wind_mph`, `rain_in_hr`, `snow_in_hr`), and `risk`
  (`wind`, `wind_adjusted`, `rain`, `snow`, `overall`, `load_rule`);
- `summary`: distance, duration, arrival, miles per risk level, `avg_risk`;
- `recommendation`: `route_id`, `reasons[]`, nullable `warning`;
- `corridor`: `{ grid, cells[] }` describing the regular corridor grid
  (`west`, `east`, `south`, `north`, `rows`, `cols`, `buffer_miles`) and its
  in-corridor cells (`row`, `col`, `lat`, `lon`).

### `POST /api/heatmap`

Request:

```json
{
  "corridor": {
    "grid": {
      "west": -118.9, "east": -111.4, "south": 32.9, "north": 35.4,
      "rows": 10, "cols": 24, "buffer_miles": 25
    },
    "cells": [{ "row": 0, "col": 0, "lat": 33.0, "lon": -118.5 }]
  },
  "departure_utc": "2026-12-29T17:00:00Z",
  "load_lb": 42000
}
```

Accepts 1–250 unique cells inside the grid bounds. Returns the same `grid`,
`hours[]` (49 aware UTC timestamps, departure hour 0 through hour 48) and
`cells[]` with `row`, `col`, and `risk` as 49 integers 0–4.

### Error statuses

- `400`: validation errors, invalid trip input, departure window violations.
- `422 route_not_found`: ORS found no truck route.
- `502`: upstream unavailable, unexpected provider response, or weather
  forecast does not cover a requested instant.
- `503 provider_not_configured` / `provider_rate_limited`.

## Frontend layout

- `src/api/` — typed fetch wrapper, per-endpoint functions, and runtime
  response parsers. Malformed upstream payloads become `ApiError` instead of
  leaking `unknown` values into components.
- `src/features/planner/` — collapsible trip form, persisted draft, place
  autocomplete (valid listbox, auto-highlight, Enter selection), field-level
  validation with origin-timezone departure bounds, aligned route comparison
  table, selected-route detail/delta panel, expandable checkpoint evidence
  list, persistent ranking explainer, planner API hook with cancel/clear and
  stale-input detection.
- `src/features/map/` — MapLibre map instance, GeoJSON data builders, layer
  definitions (selected-route ink line, risk-coded markers with letter codes),
  accessible checkpoint popup dialog (focus + Escape), raster heatmap pipeline,
  heatmap slider/playback controls (risk summary, speed, stop-at-end, collapse).
- `src/domain/` — risk metadata, formatting helpers (origin timezone labels,
  arrival zones), departure window validation, reduced-motion hook.

## Map and heatmap performance

- MapLibre WebGL renders route lines and checkpoint circles in dedicated
  GeoJSON sources; changing the selected route updates feature properties
  rather than rebuilding the map.
- The heatmap is a transparent Web Mercator raster canvas attached as a
  MapLibre canvas source (rendered with linear resampling under the routes).
  Cells are bilinearly interpolated across the corridor grid, with a
  continuous color ramp through the five risk colors, diagonal hatching for
  high/severe/no-travel values, and a feathered alpha mask built from the
  buffered route union. No blurred point discs are used.
- Checkpoints are selected-route-only interactive targets; risk markers carry
  L/M/H/S/X letter codes on the selected route, duplicated in the legend,
  badges, and evidence list so risk is never conveyed by color alone.
- All 49 hours arrive in one `/api/heatmap` response. The slider redraws the
  raster pixels client-side from precomputed grid values; no network requests
  happen while scrubbing or playing.
- Raster geometry, nearest-cell fill, pixel-to-grid lookup, color LUT, and
  mask sizing are small pure modules under `features/map/` with unit tests.
- Viewport fitting, resize observation, popups, and interactions are isolated
  in small modules; popups are built with DOM APIs (`textContent`) rather than
  HTML injection.
- Requests are abortable; starting a new plan cancels any in-flight plan and
  heatmap request.

## Reliability and security

- API keys stay server-side (`ORS_API_KEY` read from env). The frontend never
  sees provider credentials.
- Provider timeouts, connect errors, 401/403, 429, 5xx, and 400/404 are mapped
  to explicit user-safe errors; unexpected failures are not disguised as
  success.
- Inputs are validated at both boundaries: DRF serializers and domain checks
  server-side; runtime response parsers and form validation client-side.
- No persistence of user data beyond browser `localStorage` for form inputs.
