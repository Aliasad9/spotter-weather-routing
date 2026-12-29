# Loom Walkthrough Script (5–10 minutes)

Target length: 7–8 minutes. Record at 1440×900 or 1440×960 in Chrome with the
live hosted URL open in a fresh window.

## 0:00–0:45 — Problem and stack

- "Spotter Route is a React + Django app that helps a truck driver compare
  three truck routes by weather risk, load weight, and travel time."
- Mention the repo is a pnpm monorepo deployed on Vercel Services (Vite
  frontend, Django WSGI backend on the same domain).
- Show the form: origin/destination, optional departure, load weight, and
  10/25/50-mile checkpoint spacing.

## 0:45–2:30 — Demo: plan a trip

- Click **Try example** (or enter the LA → Phoenix trip with departure
  10:00 AM local and 42,000 lb load if showing a riskier corridor).
- Point out: three route options ranked; recommended badge and generated
  reasons; per-route summary (duration, distance, arrival, No-Travel, Severe,
  High miles, distance-weighted average risk).
- Show selecting route cards highlights a route on the map; selected route is
  teal, recommended alternative is light teal, other is gray.
- Click a checkpoint marker: popup shows ETA in origin timezone, wind/rain/snow
  values, condition risks, load-adjusted wind risk and rule text, and the miles
  that checkpoint's risk covers.

## 2:30–4:00 — Risk, load, sampling, and ranking logic

- Show `docs/rules-and-algorithms.md` or code briefly:
  - thresholds and how overlapping bands were resolved (lower-inclusive);
  - load rules: strict `> 30,000 lb` at 45–54 mph → No Travel, strict
    `> 40,000 lb` at 35–44 mph → Severe (demonstrate with a high-wind route or
    the popup load-rule note);
  - checkpoint spacing at 10/25/50 mi with ETA proration by ORS truck duration
    and destination covering the final partial segment;
  - linear interpolation of hourly weather for fractional ETAs;
  - lexicographic ranking with No-Travel first, then Severe, High, avg risk,
    duration; warning if every route has No Travel.
- Mention boundary-heavy pytest suite for thresholds and load combinations.

## 4:00–5:30 — Corridor heatmap and performance

- Drag the **Corridor weather heatmap** slider 0–48h; press play/pause.
- State: "49 hourly layers are precomputed by one `/api/heatmap` call; the
  slider only swaps discrete point risk scores client-side, so scrubbing makes
  zero network requests."
- Show the legend (Low/Moderate/High/Severe/No Travel) and note the raster
  bilinearly interpolates numeric risk grid values through a continuous
  teal→amber→orange→red→purple ramp, with a feathered mask around the route
  union.
- Show corridor grid generation in `domain/corridor.py`: regular grid over
  the 25-mile buffered union of routes, adaptive spacing, 250-cell cap, plus
  the client raster pipeline (`heatmap-raster.ts`, `heatmap-lookup.ts`).

## 5:30–6:45 — Architecture and code quality

- Backend layers: `domain/` pure functions, `providers/` ORS and Open-Meteo
  (batching, unit checks, error taxonomy), `services/` orchestration,
  `api/` DRF validation and consistent error envelope.
- Frontend: typed runtime response parsers, abortable requests, MapLibre
  layers/data builders, DOM-built popups, persisted form draft.
- Tests: 134 backend tests plus 35 frontend tests; show CI workflow and
  `ruff`/`oxlint`/`tsc` briefly.
- Mention Vercel Services config: one domain, `/api/*` → Django, rest → Vite.

## 6:45–7:45 — Verification and trade-offs

- Run or show CI green output; mention live smoke tests in Chrome desktop +
  mobile viewport with no console errors.
- Trade-offs / limitations: no shared serverless cache, ORS alternative routes
  can return fewer than three, linear ETA proration (no live traffic),
  stateless/no accounts, out-of-scope items.
- Close with: repo URL, hosted URL, docs links. Thank you.

## Pre-record checklist

- [ ] Hosted URL loads in incognito.
- [ ] Example or chosen trip returns routes + heatmap with no console errors.
- [ ] Slider/playback and checkpoint popup demonstrated.
- [ ] Repo pushed publicly with README, docs, CI green.
- [ ] Loom link added to README and submission upload.
