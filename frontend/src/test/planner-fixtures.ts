import type { HeatmapResult } from "../features/heatmap/heatmap-types";
import type {
  Checkpoint,
  RoutePlan,
  RouteSummary,
  TripPlan,
} from "../features/planner/planner-types";

export const SAMPLE_SUMMARY: RouteSummary = {
  distance_mi: 100,
  duration_min: 120,
  arrival_utc: "2026-12-29T19:00:00Z",
  no_travel_miles: 0,
  severe_miles: 0,
  high_miles: 25,
  moderate_miles: 25,
  low_miles: 50,
  avg_risk: 0.75,
};

export const SAMPLE_CHECKPOINTS: Checkpoint[] = [
  {
    index: 0,
    lat: 39.7392,
    lon: -104.9903,
    distance_mi: 0,
    segment_miles: 0,
    eta_utc: "2026-12-29T17:00:00Z",
    weather: { wind_mph: 10, rain_in_hr: 0, snow_in_hr: 0 },
    risk: {
      wind: "low",
      wind_adjusted: "low",
      rain: "low",
      snow: "low",
      overall: "low",
      load_rule: null,
    },
  },
  {
    index: 1,
    lat: 39.4,
    lon: -100,
    distance_mi: 25,
    segment_miles: 25,
    eta_utc: "2026-12-29T17:30:00Z",
    weather: { wind_mph: 36, rain_in_hr: 0, snow_in_hr: 0 },
    risk: {
      wind: "high",
      wind_adjusted: "severe",
      rain: "low",
      snow: "low",
      overall: "severe",
      load_rule: "Wind 35–44 mph with load > 40,000 lb → Severe",
    },
  },
];

export function makeRoutePlan(overrides: Partial<RoutePlan> = {}): RoutePlan {
  return {
    id: "route-1",
    rank: 1,
    recommended: true,
    geometry: {
      type: "LineString",
      coordinates: [
        [-104.9903, 39.7392],
        [-100, 39.4],
        [-94.5786, 39.0997],
      ],
    },
    checkpoints: SAMPLE_CHECKPOINTS,
    summary: SAMPLE_SUMMARY,
    ...overrides,
  };
}

export function makeTripPlan(): TripPlan {
  return {
    origin: { label: "Denver, CO", lat: 39.7392, lon: -104.9903 },
    destination: { label: "Kansas City, MO", lat: 39.0997, lon: -94.5786 },
    departure: {
      local: "2026-12-29T10:00",
      utc: "2026-12-29T17:00:00Z",
      timezone: "America/Denver",
    },
    load_lb: 42_000,
    interval_mi: 25,
    routes: [
      makeRoutePlan(),
      makeRoutePlan({
        id: "route-2",
        rank: 2,
        recommended: false,
        summary: {
          ...SAMPLE_SUMMARY,
          duration_min: 140,
          avg_risk: 1.25,
        },
      }),
    ],
    recommendation: {
      route_id: "route-1",
      reasons: ["Zero No-Travel miles", "Zero Severe miles"],
      warning: null,
    },
    corridor: {
      grid: {
        west: -105,
        east: -95,
        south: 38.5,
        north: 40.5,
        rows: 2,
        cols: 2,
        buffer_miles: 25,
      },
      cells: [
        { row: 0, col: 0, lat: 39, lon: -104.5 },
        { row: 0, col: 1, lat: 39, lon: -95.5 },
        { row: 1, col: 0, lat: 40, lon: -104.5 },
        { row: 1, col: 1, lat: 40, lon: -95.5 },
      ],
    },
  };
}

export function makeHeatmapResult(): HeatmapResult {
  return {
    grid: makeTripPlan().corridor.grid,
    hours: [
      "2026-12-29T17:00:00Z",
      "2026-12-29T18:00:00Z",
      "2026-12-29T19:00:00Z",
    ],
    cells: [
      { row: 0, col: 0, risk: [0, 1, 4] },
      { row: 0, col: 1, risk: [2, 2, 2] },
      { row: 1, col: 0, risk: [0, 0, 3] },
      { row: 1, col: 1, risk: [1, 2, 2] },
    ],
  };
}
