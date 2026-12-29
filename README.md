# Spotter Route — Weather-Aware Truck Routing

A React + Django application that compares three truck route alternatives by
weather risk, load weight, and travel time, then recommends the safest option.

[![Screenshot of Spotter Route](docs/screenshot.png)](docs/screenshot.png)

- **Live app:** https://spotter-route-green.vercel.app/
- **Loom walkthrough:** _added after recording_
- **Built with:** React 19, TypeScript, Vite, MapLibre GL JS, Django 5, DRF,
  OpenRouteService (`driving-hgv`), Open-Meteo, pnpm monorepo, Vercel Services.

## What it does

- Enter origin, destination, optional origin-local departure time, load weight
  (lb), and checkpoint spacing (10 / 25 / 50 mi; default 25).
- Generates up to three HGV route alternatives through OpenRouteService.
- Samples weather at each checkpoint using the truck's estimated arrival time,
  linearly interpolating hourly forecasts for fractional ETAs.
- Classifies wind, rain, and snowfall risk with the assessment thresholds and
  load-dependent wind overrides.
- Ranks routes lexicographically: No-Travel miles, Severe miles, High-risk
  miles, distance-weighted average risk, then travel time.
- Shows an aligned comparison table for all routes, risk-coded checkpoints on
  the map, an expandable checkpoint evidence list, and checkpoint popovers with
  the exact weather values and rules applied.
- Renders a smooth interpolated risk heatmap along the union of all route
  corridors with a 0–48 hour forecast slider (departure-relative) and
  play/pause animation. All 49 hourly layers are precomputed server-side;
  scrubbing makes zero network requests.

## Quick start

Prerequisites: Node 24+, pnpm 11+, Python 3.12 (or `uv`), and a free
[OpenRouteService API key](https://openrouteservice.org/dev/#/signup).

```bash
cd spotter
cp .env.example .env          # set ORS_API_KEY, DJANGO_SECRET_KEY, DJANGO_DEBUG=1

# Backend (terminal 1)
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r backend/requirements-dev.txt
DJANGO_DEBUG=1 .venv/bin/python backend/manage.py runserver 127.0.0.1:8000

# Frontend (terminal 2)
pnpm install
pnpm --filter @spotter/web dev
```

Open http://127.0.0.1:5173. Vite proxies `/api/*` to Django on port 8000.

**Demo weather mode:** if Open-Meteo is rate-limited or you are offline, set
`WEATHER_PROVIDER=demo` in `.env` and restart the backend. Demo mode generates
deterministic hourly wind, rain, and snowfall for any route and date locally;
routing still uses OpenRouteService. The default is `live` (Open-Meteo). Live
weather and routing responses are briefly cached in memory, and transient
provider errors are retried once with short backoff; rate-limit errors report
which service and how long to wait.

## Checks

```bash
# Backend
.venv/bin/ruff check .
.venv/bin/ruff format --check .
.venv/bin/python -m pytest

# Frontend
pnpm --filter @spotter/web typecheck
pnpm --filter @spotter/web lint
pnpm --filter @spotter/web test
pnpm --filter @spotter/web build
```

CI runs the same checks in `.github/workflows/ci.yml`.

## Project structure

```
spotter/
├── backend/                  Django + DRF API
│   ├── config/               settings, urls, wsgi
│   ├── planner/
│   │   ├── domain/           pure risk, sampling, ranking, corridor logic
│   │   ├── providers/        OpenRouteService and Open-Meteo clients
│   │   ├── services/         trip planner, heatmap, departure/timezone
│   │   ├── api/              views, serializers, responses, errors
│   │   └── tests/            unit, provider, service, API tests
│   └── requirements*.txt
├── frontend/                 Vite + React + TypeScript + Tailwind
│   └── src/
│       ├── api/              fetch client, response parsers, endpoints
│       ├── domain/           risk metadata and formatting
│       ├── features/planner  form, autocomplete, comparison, evidence, state
│       ├── features/map      MapLibre layers, raster heatmap, popups, controls
│       └── features/heatmap  heatmap contract types
├── vercel.json               Vercel Services: frontend + backend, /api rewrite
└── docs/                     architecture, rules, deployment, Loom script
```

## Docs

- [Architecture and API](docs/architecture.md)
- [Risk rules, sampling, ranking, and heatmap](docs/rules-and-algorithms.md)
- [Deployment on Vercel](docs/deployment.md)
- [Loom walkthrough script](docs/loom-script.md)

## Key decisions and assumptions

- **MapLibre GL JS + OpenFreeMap** instead of Mapbox: no token/billing risk,
  same WebGL layer API, free vector basemap. Routing stays on ORS `driving-hgv`.
- **OpenRouteService** (HeiGIT API at `api.heigit.org`) supplies geocoding
  and `driving-hgv` routing. Because the public API caps the native
  alternatives algorithm at ~100 km, longer trips build three options from a
  direct route plus snapped midpoint detours and avoid-highway/toll variants;
  only distinct valid routes are kept and duplicates are never fabricated.
- **Open-Meteo** supplies hourly forecasts (sustained 10 m wind, liquid rain,
  snowfall) without an API key, using batched multi-location requests.
- **Time:** departure is interpreted in the origin's timezone (resolved from
  coordinates); all calculations use UTC; displays use origin local time.
  Blank departure defaults to the next whole hour at the origin. Departures
  are limited to the future and up to 11 days ahead so the trip and 48-hour
  forecast stay inside Open-Meteo's 16-day forecast window.
- **Load:** input is validated up to 80,000 lb (standard US truck load);
  fractional pounds are preserved in calculation and displayed faithfully.
- **ETA model:** checkpoint ETA prorates the ORS truck duration linearly by
  distance along each route; live traffic is out of scope.
- **Stateless:** no accounts, database, or saved trips. Provider responses are
  not persisted; form inputs are remembered in `localStorage`.
- **Out of scope:** turn-by-turn directions, live traffic, truck dimensions or
  hazmat restrictions, kg units, and a raw-weather heatmap toggle.

## Trade-offs and possible next steps

- Server-side cache is not shared across serverless instances; repeated plans
  re-fetch Open-Meteo. A small Redis/KV cache would reduce quota use.
- ORS alternative-route generation can be slow on very long routes; provider
  timeouts and retries surface a clear user error instead of partial results.
- The heatmap raster interpolates numeric risk scores between corridor grid
  cells for a continuous visual gradient; rule evaluation and ranking still
  use the exact discrete checkpoint values.
- Time-dependent routing/traffic could refine checkpoint ETAs in a future
  version.
