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
  - `risk.py` — thresholds, load overrides, `RiskAssessment`.
  - `weather.py` — normalized reading type and hourly interpolation.
  - `sampling.py` — haversine distances, checkpoint placement, ETAs.
  - `recommendation.py` — summaries, lexicographic ranking, reasons, warning.
  - `corridor.py` — buffered corridor sample points with dedupe/size cap.
  - `assessment_types.py`, `route_types.py`, `errors.py` — typed contracts.
- `planner/providers/` — isolated HTTP clients and error taxonomy.
  - `ors.py` — HeiGIT API: `/pelias/v1/autocomplete`,
    `/openrouteservice/v2/directions/driving-hgv/geojson`, and
    `/openrouteservice/v2/snap/driving-hgv`.
  - `ors_routes.py` — parallel candidate-route generation and distinctness
    filtering for up to three options.
  - `open_meteo.py` — batched POST `/v1/forecast` in mph and inches, UTC.
  - `http.py` — timeout/status mapping to expected provider errors.
- `planner/services/` — orchestration.
  - `departure.py` — origin timezone lookup, departure validation, forecast
    date window checks.
  - `planner.py` — geocode input is already resolved; routes, samples, batches
    weather, assesses checkpoints, ranks, builds corridor points.
  - `heatmap.py` — 49 hourly risk layers for corridor points.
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
- `corridor_points[]` for the heatmap request.

### `POST /api/heatmap`

Request:

```json
{
  "points": [{ "lat": 39.7, "lon": -104.9 }],
  "departure_utc": "2026-12-29T17:00:00Z",
  "load_lb": 42000
}
```

Accepts 1–250 points. Returns `hours[]` (49 aware UTC timestamps, departure
hour 0 through hour 48) and `points[]` with `lat`, `lon`, and `risk` as 49
integers 0–4.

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
- `src/features/planner/` — form state, persisted draft, place autocomplete
  with keyboard navigation, validation, ranking cards, risk bar, planner API
  hook with abortable requests.
- `src/features/map/` — MapLibre map instance, GeoJSON data builders, layer
  definitions, checkpoint popup DOM builder, heatmap slider/playback controls.
- `src/domain/` — risk labels/colors and formatting helpers (timezone-aware
  `Intl.DateTimeFormat`).

## Map and heatmap performance

- MapLibre WebGL renders route lines and checkpoint circles in dedicated
  GeoJSON sources; changing the selected route updates feature properties
  rather than rebuilding the map.
- The heatmap is a blurred circle layer colored directly by each point's
  discrete risk score (not density), avoiding misreading overlap as severity.
- All 49 hours arrive in one `/api/heatmap` response. The slider only updates
  the 222-ish point feature scores client-side; no network requests happen
  while scrubbing or playing.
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
