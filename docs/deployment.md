# Deployment on Vercel

The repository is a pnpm monorepo deployed as one Vercel project using
[Vercel Services](https://vercel.com/docs/services) (beta, available on all
plans). Each service builds independently on a shared domain.

## Configuration

`vercel.json`:

```json
{
  "services": {
    "frontend": { "root": "frontend/", "framework": "vite" },
    "backend": {
      "root": "backend/",
      "entrypoint": "config.wsgi:application",
      "functions": {
        "**/*.py": {
          "maxDuration": 60,
          "excludeFiles": "{planner/tests/**,**/__pycache__/**,**/*.pyc}"
        }
      }
    }
  },
  "rewrites": [
    { "source": "/api/(.*)", "destination": { "service": "backend" } },
    { "source": "/(.*)", "destination": { "service": "frontend" } }
  ]
}
```

- `frontend/` is detected as Vite: install via the root pnpm workspace,
  build `pnpm run build`, serve `dist/`.
- `backend/` contains `manage.py`, `requirements.txt`, and `.python-version`
  (`3.12`). Vercel's Python runtime loads `config.wsgi:application` as a
  single Fluid compute function. `maxDuration` is 60 seconds; typical API
  requests take 1.5–6 seconds including provider calls.
- Top-level rewrites are ordered; `/api/*` reaches Django with the original
  path (`/api/plan` stays `/api/plan`), and all other paths reach Vite.
- Production has no database, so no storage integration is required.

## Required environment variables (Production + Preview)

Set these in the Vercel project (or with `vercel env add`):

| Variable | Value |
|---|---|
| `ORS_API_KEY` | OpenRouteService API key (server-side only) |
| `DJANGO_SECRET_KEY` | Long random string; required when debug is off |
| `ORS_BASE_URL` | Optional; defaults to `https://api.heigit.org` (the current ORS host) |
| `DJANGO_DEBUG` | `0` or omit; startup fails if `1` with `VERCEL_ENV=production` |
| `DJANGO_ALLOWED_HOSTS` | Set explicitly to the production host (e.g. `spotter-route-green.vercel.app`); defaults to `localhost,127.0.0.1,.vercel.app` |
| `WEATHER_PROVIDER` | `live` (default, Open-Meteo) or `demo` (synthetic local forecasts; use only for local/preview fallback, not production). |

Open-Meteo needs no key. Do not set `VITE_*` secrets; none are needed because
the frontend calls relative `/api/*` paths. See
[Rate limits and weather providers](rate-limits-and-providers.md) for upstream
quotas, cache/retry behaviour, and API throttle limits.

Preview builds run Django's `manage.py` settings detection without
`DJANGO_DEBUG`, so `DJANGO_SECRET_KEY` (and `ORS_API_KEY` for preview runtime)
must also be present in the **Preview** environment; otherwise preview
deployments fail with `DJANGO_SECRET_KEY must be set in production`. Assign
the variables to Production, Preview, and Development (or use separate
preview credentials).

The GitHub repository's default branch and Vercel's Production Branch are both
`main`; pushes to `main` trigger production deployments and other branches
create preview deployments. `DJANGO_DEBUG=1` in `.env.example` is for local
development only — never copy it into production env.

## Security settings

- Production startup fails if `DJANGO_DEBUG=1` under `VERCEL_ENV=production`.
- `CsrfViewMiddleware` and `XFrameOptionsMiddleware` are enabled; API responses
  include `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and
  `Referrer-Policy: same-origin`. `CSRF_COOKIE_SECURE=True` when debug is off.
- Scoped DRF throttles limit `plan` to 30/min, `heatmap` to 40/min, and
  `geocode` to 120/min per client IP (`DJANGO_NUM_PROXIES`, default 1, matches
  Vercel's `X-Forwarded-For` chain). The LocMem cache is per serverless
  instance, so this is burst protection; add Vercel WAF or a shared cache for
  strict limits.
- Vercel terminates TLS and sends HTTPS redirects plus HSTS, so Django leaves
  `SECURE_SSL_REDIRECT` and `SECURE_HSTS_SECONDS` unset. `manage.py check
  --deploy` intentionally reports only `security.W004` and `security.W008`.

## Deploying

### Option A — Vercel CLI

```bash
npx vercel@latest login
npx vercel@latest link          # project root = repo root
npx vercel@latest env add ORS_API_KEY production
npx vercel@latest env add DJANGO_SECRET_KEY production
npx vercel@latest --prod
```

### Option B — Git integration

Push the repository to GitHub (`main` branch), connect the repository in the
Vercel dashboard, keep the project root at the repository root, set the
environment variables above, and deploy. Vercel's Git integration automatically
builds production on pushes to `main` and previews for other branches.

### Local Vercel check

```bash
npx vercel@latest dev --local
```

This runs both Services locally without requiring cloud authentication and is
useful for validating `vercel.json` routing. Continue using the separate
Django + Vite dev servers for day-to-day development.

## Post-deploy verification

1. `GET https://<domain>/api/health` → `{"status":"ok"}`.
2. Open the app, click **Try example**, confirm three routes (or available
   count), the aligned comparison table, route selection, checkpoint evidence,
   map layers, and accessible checkpoint popovers.
3. Confirm the weather risk heatmap card appears and the slider/text/risk
   summary update across 0h–48h with no requests in the browser network panel.
4. Test an arbitrary origin/destination via autocomplete and an explicit
   origin-local departure time.
5. Confirm errors are readable: invalid load, past departure, and missing
   ORS key (locally) show structured JSON/error banners rather than crashes.
6. Open the URL logged out/incognito and on a mobile viewport.

## Troubleshooting

- **404 on `/api/health`**: verify top-level `rewrites` exist and `/api/*`
  precedes the catch-all. Services are private without rewrites.
- **503 `provider_not_configured`**: `ORS_API_KEY` missing or rejected on the
  backend service; update env and redeploy. The old
  `api.openrouteservice.org` host was retired in November 2026; the default
  `ORS_BASE_URL` now points at `https://api.heigit.org`.
- **Routing takes 3–6 seconds**: long-trip alternatives use parallel ORS
  candidate calls (direct plus avoid-highways/shortest/toll variants, with
  bounded snap detours only as fallback); the backend function allows up to
  60 seconds.
- **Frontend build cannot find pnpm workspace**: Vercel Services install from
  the service root; keep `pnpm-lock.yaml`, `pnpm-workspace.yaml`, and root
  `package.json` committed. If install resolution fails, set the frontend
  service `installCommand` to install from the repo root.
- **Python dependency errors**: keep `requirements.txt` and
  `.python-version` inside `backend/`; Vercel installs dependencies relative
  to the service root. Bundle excludes tests and caches to stay under the
  500 MB uncompressed function limit.
- **Cold starts**: first request after idle may be slower while the Python
  function starts; subsequent requests reuse the Fluid instance. MapLibre and
  assets are served statically from the Vercel CDN.

## Operational notes

- Server-side caching and DRF throttles use LocMem and are not shared across
  function instances; the heatmap corridor cap (250 grid cells) and batched
  Open-Meteo requests keep quota use bounded. Add Vercel WAF or a shared cache
  for global limits.
- `timezonefinder` ships offline timezone polygons; no network lookup is
  needed for origin timezone resolution.
- Rotate `ORS_API_KEY` if exposed, and set a Vercel spending limit.
