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
  - `risk.py` — thresholds, load overrides, `RiskAssessment`; `RiskLevel`
    slugs are shared with the frontend, which owns labels, colors, and letter
    codes (L/M/H/S/X).
  - `weather.py` — normalized reading type and hourly interpolation.
  - `sampling.py` — haversine distances, checkpoint placement, ETAs.
  - `recommendation.py` — summaries, lexicographic ranking (Severe, High,
    average risk, duration), truthful reasons, and No-Travel warnings.
  - `corridor.py` — regular corridor grid over the union of routes, clipped
    to a 25-mile buffer and capped at 250 cells.
  - `assessment_types.py`, `route_types.py`, `errors.py` — typed contracts.
- `planner/providers/` — isolated HTTP clients and error taxonomy.
  - `ors.py` — HeiGIT API: `/pelias/v1/autocomplete`,
    `/openrouteservice/v2/directions/driving-hgv/geojson`, and
    `/openrouteservice/v2/snap/driving-hgv`.
  - `ors_routes.py` — parallel natural candidate-route generation, geometric
    distinctness (`ors_route_distinct.py`), and bounded detour fallback.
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
  error envelope, scoped throttles (`throttles.py`), client factories.
  `make_weather_client()` selects `live` (Open-Meteo, cached) or `demo`
  (deterministic local forecasts) from `WEATHER_PROVIDER`.
- `planner/tests/` — boundary-heavy unit tests, provider contract tests using
  `httpx.MockTransport`, service tests with fakes, and API tests via Django's
  test client.

Production has no database, sessions, admin, static-files app, or migrations.
`DATABASES = {}`; `DJANGO_SECRET_KEY` is required when `DJANGO_DEBUG` is not
`1`. Django is served as a WSGI function via `config.wsgi:application`.

## API

See [API reference](api.md) for endpoints, payloads, and error statuses.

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
  GeoJSON sources; changing the selected route updates MapLibre feature state
  instead of re-uploading the route/checkpoint GeoJSON. Origin/destination
  pins and hover/click popups cover all routes; on-map route summary chips
  mirror the sidebar summaries.
- The heatmap is a transparent Web Mercator raster canvas attached as a
  MapLibre canvas source (rendered with linear resampling under the routes).
  Cells are bilinearly interpolated across the corridor grid, with a
  continuous color ramp through the five risk colors, diagonal hatching for
  high/severe/no-travel values, and a feathered alpha mask built from the
  buffered route union. No blurred point discs are used.
- Every route's checkpoint is clickable and hoverable; selected-route markers
  carry L/M/H/S/X letter codes, duplicated in the legend, badges, and evidence
  key so risk is not conveyed by color alone.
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
  to explicit user-safe errors. Expected 400/404 “no route” responses skip an
  optional candidate; provider failures on any candidate propagate instead of
  returning partial success. See [Rate limits and weather providers](rate-limits-and-providers.md).
- Live weather and route results are cached in LocMem with TTLs; per-IP API
  throttles protect the public endpoints.
- Production startup fails if `DJANGO_DEBUG=1` under `VERCEL_ENV=production`.
  `CsrfViewMiddleware` and `XFrameOptionsMiddleware` are enabled, and
  `CSRF_COOKIE_SECURE` is on when debug is off. HTTPS/HSTS are provided by
  Vercel.
- Inputs are validated at both boundaries: DRF serializers and domain checks
  server-side; runtime response parsers and form validation client-side.
- No persistence of user data beyond browser `localStorage` for form inputs.
