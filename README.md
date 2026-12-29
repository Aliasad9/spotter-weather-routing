# Spotter Route — Weather-Aware Truck Routing

A React + Django application that compares truck route alternatives by weather
risk, load weight, and travel time, then recommends the safest option.

[![Screenshot of Spotter Route](docs/screenshot.png)](docs/screenshot.png)

- **Live app:** https://spotter-route-green.vercel.app/
- **GitHub repository:** https://github.com/Aliasad9/spotter-weather-routing (default branch: `main`)
- **Built with:** React 19, TypeScript, Vite, MapLibre GL JS, Django 5, DRF,
  OpenRouteService (`driving-hgv`), Open-Meteo, pnpm monorepo, Vercel Services.

## What it does

- Enter origin, destination, optional origin-local departure time, load weight
  (lb), and checkpoint spacing (10 / 25 / 50 mi; default 25).
- Generates up to three HGV route alternatives through OpenRouteService.
- Samples weather every 10 / 25 / 50 miles at each checkpoint's estimated
  arrival time, linearly interpolating hourly forecasts for fractional ETAs.
- Classifies wind, rain, and snowfall risk with the assessment thresholds and
  load-dependent wind overrides.
- Ranks routes lexicographically by the brief's criteria: fewest Severe miles,
  fewest High-risk miles, lowest distance-weighted average risk, then shortest
  travel time. No Travel miles are reported in summaries and warnings.
- Shows all routes, clickable/hoverable risk-coded checkpoints for every route,
  ETAs, origin/destination markers, on-map route summary chips, an aligned
  comparison table, a selected-route detail panel, and expandable checkpoint
  evidence with exact weather values and applied rules.
- Renders a smooth interpolated risk heatmap along the union of all route
  corridors with a 0–48 hour forecast slider, playback/speed controls, and a
  live risk summary. All 49 hourly layers are precomputed server-side;
  scrubbing makes zero network requests.

## Quick start

Prerequisites: Node 24+, pnpm 11+, Python 3.12, and a free
[OpenRouteService API key](https://openrouteservice.org/dev/#/signup).

```bash
git clone https://github.com/Aliasad9/spotter-weather-routing.git
cd spotter-weather-routing
cp .env.example .env          # set ORS_API_KEY, DJANGO_SECRET_KEY, DJANGO_DEBUG=1

# Backend (terminal 1) — option A with uv
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r backend/requirements-dev.txt
# or option B with stdlib venv + pip
python3.12 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements-dev.txt

.venv/bin/python backend/manage.py runserver 127.0.0.1:8000

# Frontend (terminal 2)
pnpm install
pnpm --filter @spotter/web dev
```

Open http://127.0.0.1:5173. Vite proxies `/api/*` to Django on port 8000.

## Weather provider: live vs demo

`WEATHER_PROVIDER` selects the weather source. The default is `live` (Open-Meteo).

| Value | Behaviour |
|---|---|
| `live` | Real hourly forecasts from Open-Meteo (requires internet; no API key) |
| `demo` | Deterministic synthetic hourly wind/rain/snow generated locally for any coordinate and date; routing still uses OpenRouteService |

Set `WEATHER_PROVIDER=demo` in `.env` and restart the backend if Open-Meteo is
rate-limited or you are offline. Production deployments should use `live` (or
omit the variable) so the map and checkpoints reflect real forecasts. See
[Rate limits and weather providers](docs/rate-limits-and-providers.md) for
upstream quotas, our caching/retry behaviour, API throttles, and the exact
`provider_rate_limited` vs `rate_limited` error responses.

## Checks

```bash
# Backend: 161 tests
.venv/bin/ruff check .
.venv/bin/ruff format --check .
.venv/bin/python -m pytest

# Frontend: 57 tests
pnpm --filter @spotter/web typecheck
pnpm --filter @spotter/web lint
pnpm --filter @spotter/web test
pnpm --filter @spotter/web build
```

## Project structure

```
spotter-weather-routing/
├── backend/                  Django + DRF API
│   ├── config/               settings, urls, wsgi
│   ├── planner/
│   │   ├── domain/           pure risk, sampling, ranking, corridor logic
│   │   ├── providers/        ORS, Open-Meteo, demo weather, caching, HTTP retry
│   │   ├── services/         trip planner, heatmap, departure/timezone
│   │   ├── api/              views, serializers, throttles, responses, errors
│   │   └── tests/            unit, provider, service, API tests
│   └── requirements*.txt
├── frontend/                 Vite + React + TypeScript + Tailwind
│   └── src/
│       ├── api/              fetch client, response parsers, endpoints
│       ├── components/       disclosure, risk legend/badge, spinner, icons
│       ├── domain/           risk metadata, formatting, departure window
│       ├── features/planner  form, autocomplete, comparison, evidence, state
│       ├── features/map      MapLibre layers, raster heatmap, popups, controls
│       └── features/heatmap  heatmap contract types
├── vercel.json               Vercel Services: frontend + backend, /api rewrite
└── docs/                     architecture, rules, deployment, rate limits
```

## Docs

- [Architecture](docs/architecture.md)
- [API reference](docs/api.md)
- [Risk rules, sampling, ranking, and heatmap](docs/rules-and-algorithms.md)
- [Rate limits and weather providers](docs/rate-limits-and-providers.md)
- [Deployment on Vercel](docs/deployment.md)

## Key decisions and assumptions

- **MapLibre GL JS + OpenFreeMap** instead of Mapbox: no token/billing risk,
  same WebGL layer API, free vector basemap. Routing stays on ORS `driving-hgv`.
- **OpenRouteService** (HeiGIT API at `api.heigit.org`) supplies geocoding
  and `driving-hgv` routing. Because the public API caps the native
  alternatives algorithm at ~100 km, options come from parallel natural
  variants (direct, avoid highways, shortest, avoid tolls, avoid highways+tolls)
  filtered by geometric distinctness. Weakly different routes are dropped;
  bounded midpoint snap detours (≤15% distance, ≤25% time) are used only if
  fewer than three distinct options exist.
- **Open-Meteo** supplies hourly forecasts (sustained 10 m wind, liquid rain,
  snowfall) without an API key, using batched multi-location requests.
- **Ranking:** routes are ordered by Severe miles, High-risk miles,
  distance-weighted average risk (Low 0 … No Travel 4), then duration, per
  the brief. `severe_miles` excludes No-Travel miles, which are shown
  separately; when every route has No-Travel miles a warning is shown.
- **Time:** departure is interpreted in the origin's timezone (resolved from
  coordinates); all calculations use UTC; displays use origin local time.
  Blank departure defaults to the next whole hour at the origin. Departures
  must be in the future and the trip plus 48-hour heatmap must fit Open-Meteo's
  16-day forecast window (the date picker allows up to 13 days ahead; the
  backend enforces the exact trip-length limit). There is no separate 80,000 lb
  load ceiling: heavy loads are allowed and the >30,000 / >40,000 lb wind rules
  still apply. Fractional pounds are preserved and displayed faithfully.
- **ETA model:** checkpoint ETA prorates the ORS truck duration linearly by
  distance along each route; live traffic is out of scope.
- **Stateless:** no accounts, database, or saved trips. Provider responses are
  cached in memory briefly; form inputs are remembered in `localStorage`.

## Trade-offs and possible next steps

- Server-side caches and throttles use per-instance LocMem; repeated plans on
  cold serverless instances may re-fetch Open-Meteo. A shared Redis/KV cache
  and edge rate limiting would make both global.
- ORS alternative-route candidates are generated in parallel. Expected
  “no route” responses (400/404) skip a candidate, so fewer than three options
  may exist; provider failures (429, timeouts, 5xx, auth) propagate as explicit
  errors rather than silently returning partial results.
- The heatmap raster interpolates numeric risk scores between corridor grid
  cells for a continuous visual gradient; rule evaluation and ranking still
  use the exact discrete checkpoint values.
- Time-dependent routing/traffic could refine checkpoint ETAs in a future
  version.
