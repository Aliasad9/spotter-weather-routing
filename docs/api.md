# API reference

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
- `429 rate_limited`: per-IP API throttle exceeded (plan 30/min, heatmap
  40/min, geocode 120/min).
- `503 provider_not_configured` / `provider_rate_limited`: upstream provider
  auth or rate-limit failures; rate-limit errors include `service` and
  `retry_after_seconds` when known. See
  [Rate limits and weather providers](rate-limits-and-providers.md).

