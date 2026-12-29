# Risk Rules, Sampling, Ranking, and Heatmap

This document records the exact interpretations used for ambiguous parts of
the assessment brief.

## Risk thresholds

The brief's rain/snow bands overlap at endpoints (for example `0.10–0.25` and
`0.25–0.50`). We resolve them to continuous lower-inclusive bands, with the top
severe bands inclusive of their upper endpoint as written:

| Risk | Wind (mph) | Rain (in/hr) | Snow (in/hr) |
|---|---|---|---|
| Low | `< 25` | `< 0.10` | `< 0.5` |
| Moderate | `25 <= x < 35` | `0.10 <= x < 0.25` | `0.5 <= x < 1.0` |
| High | `35 <= x < 45` | `0.25 <= x < 0.50` | `1.0 <= x < 2.0` |
| Severe | `45 <= x < 55` | `0.50 <= x <= 1.00` | `2.0 <= x <= 3.0` |
| No Travel | `>= 55` | `> 1.00` | `> 3.0` |

- Classification uses raw unrounded values; API/UI rounding is presentation
  only.
- Negative, NaN, or non-finite weather/load inputs are rejected.
- **Wind** is sustained 10 m wind (`wind_speed_10m`), not gusts.
- **Rain** is liquid rain (`rain`); **snow** is `snowfall`. Open-Meteo is
  requested in mph and inches; the provider validates returned units.

Load rules apply only to wind and are strict (`>`):

- `wind >= 55 mph` → No Travel for any load (base wind rule).
- `45 <= wind < 55` and `load_lb > 30,000` → No Travel.
- `35 <= wind < 45` and `load_lb > 40,000` → Severe.
- Otherwise wind keeps its base classification.

Overall checkpoint risk is the maximum of load-adjusted wind risk, rain risk,
and snow risk. `wind_adjusted` and the applied `load_rule` text are returned
alongside base `wind` risk so the UI can explain overrides.

## Checkpoint sampling and ETAs

- Each ORS HGV route geometry is converted to cumulative haversine distance
  and scaled so the final cumulative distance equals the ORS summary distance.
- Checkpoints are placed at `0, s, 2s, ...` miles, where `s` is the selected
  10, 25, or 50 miles, plus the destination if it is not already on an interval.
- ETA at distance `d` is `departure_utc + duration_min * (d / distance_mi)`
  using the ORS truck duration. No live traffic is modeled.
- Each checkpoint's risk covers a segment centered on its position using
  midpoint boundaries between adjacent checkpoints: origin owns the first half
  segment, interior checkpoints own their half on each side, and the
  destination owns the final half segment. Every checkpoint—including
  origin—contributes miles to risk summaries; segment miles still sum to route
  length.
- Hourly forecast values are linearly interpolated between bracketing hours
  for each checkpoint ETA (all variables independently). A forecast that does
  not cover the ETA raises an explicit weather error.

## Recommendation ranking

Routes are ranked lexicographically by the brief's four preferences:

1. `severe_miles` ascending
2. `high_miles` ascending
3. distance-weighted average risk score ascending, with
   Low = 0, Moderate = 1, High = 2, Severe = 3, No Travel = 4
4. route duration ascending
5. route id ascending (deterministic final tiebreak)

`severe_miles` excludes No-Travel miles; No-Travel miles are reported separately
in summaries and in `avg_risk`. If every route contains No-Travel miles, the
least-risky route is still recommended with the warning: "No route avoids No
Travel conditions. Showing the least risky option." If only the recommended
route has No-Travel miles, a note says so.

Recommendation reasons are only emitted when true versus every other route:
zero/fewest Severe miles, zero/fewest High-risk miles, lowest average risk, and
shortest travel time (within floating tolerance). Ranking comparisons round
miles to 6 decimals and average risk to 9 decimals to avoid floating-point
noise breaking ties.

## Heatmap

- Corridor scope: the **union of all returned routes** inside a 25-mile buffer.
  The backend builds a regular lat/lon grid over the buffered union bounds
  (with a 12-mile transparent raster margin). Grid spacing is chosen from the
  estimated corridor area (target ~200 cells, clamped 2–30 miles) and
  increased by 1.2x until at most 250 cells remain.
- A cell is included when its center lies within the 25-mile buffer of any
  route sample (route geometry sampled every 4 miles, with a 0.75-mile
  tolerance). Cells are stored with `row`/`col` on the grid; row 0 is the
  southern edge.
- The heatmap shows the same load-adjusted overall risk level as checkpoints
  at each cell. It is intentionally not a raw wind/rain/snow layer.
- 49 hours are computed: `departure_utc + 0..48h`. Hour 0 is the resolved
  departure time, not "now". Each hour interpolates the hourly forecast at
  that instant, so whole-hour departures use exact forecast hours while
  minute-level departures remain consistent with checkpoint interpolation.
- Frontend rendering: invalid/outside cells are first filled with the nearest
  valid cell's risk so interpolation has no holes. The raster canvas uses
  Web Mercator pixel coordinates, bilinear interpolation of the numeric risk
  score grid (0–4), and a continuous color LUT whose stops match the five
  legend colors (blue low → amber moderate → dark orange high → dark red
  severe → deep purple no-travel). Diagonal light hatching appears at high
  risk and denser hatching at severe/no-travel, so risk is not conveyed by
  hue alone. A feathered 25-mile corridor mask is painted from the route
  polylines and applied as alpha, so the field fades smoothly instead of
  showing discs, rows, or grid edges. Slider changes only redraw canvas pixels
  client-side; no network calls occur while scrubbing or playing. A per-hour
  percentage summary is shown as text and exposed in the slider's
  `aria-valuetext`.

## Time and forecast window

- Departure input is naive origin-local wall time. The origin's timezone is
  resolved with `timezonefinder`; nonexistent daylight-saving times are
  rejected. Ambiguous fall-back times use Python's default first occurrence.
- Blank departure resolves to the next whole hour in the origin timezone.
- Departures must be in the future; the combined trip duration and 48-hour
  heatmap window must end within Open-Meteo's 16-day forecast range (today +
  15 days inclusive, plus one hour of bracket margin). The UI date picker
  allows a conservative 13-day head start and explains that longer trips may
  need an earlier date; the backend enforces the exact trip-length limit.
  Violations return a clear 400 error. Heavy loads (including above 80,000 lb)
  are accepted; the risk rules have no upper load cap.
- All server math uses timezone-aware UTC timestamps; the UI formats ETAs,
  departures, and heatmap timestamps in the origin timezone.

## Route option generation

OpenRouteService public API rejects its native alternative-routes algorithm
for long trips (approximate route distance over 100 km), so options are built
from independent `driving-hgv` route calls through the same router:

1. **Direct** — fastest ORS truck route between origin and destination.
2. **Natural variants** — parallel calls for avoid highways, shortest
   (`preference = "shortest"`), avoid tollways, and avoid highways + tollways.
3. **Snapped midpoint detours (fallback only)** — if fewer than two distinct
   natural alternatives exist, two candidate points offset perpendicular to the
   origin→destination midpoint are snapped to the HGV network and tried as
   via-waypoints. A detour is accepted only if it is at most 15% longer and 25%
   slower than the direct route.

Candidates are sorted by duration and checked for **geometric distinctness**:
a route is distinct only when at least two of 17 evenly spaced sample points
are ≥3 miles from the sampled polyline of every already-selected route. This
keeps natural parallel roads of similar length/time instead of dropping them
on a small length/duration tolerance. Up to two distinct alternatives are
added to the direct route. If ORS has no distinct third option, fewer routes
are returned (never fabricated duplicates); provider errors on candidates are
propagated rather than silently producing partial routes.

"Shortest travel time" means ORS truck-profile duration; traffic-aware routing
and per-edge speed profiles are future work.
