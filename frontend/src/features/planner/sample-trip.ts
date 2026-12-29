import type { PlanRequestPayload, Place } from "./planner-types";

export const EXAMPLE_ORIGIN: Place = {
  label: "Denver, Colorado, United States",
  lat: 39.7392,
  lon: -104.9903,
  timezone: "America/Denver",
};

export const EXAMPLE_DESTINATION: Place = {
  label: "Kansas City, Missouri, United States",
  lat: 39.0997,
  lon: -94.5786,
  timezone: "America/Chicago",
};

export const EXAMPLE_PAYLOAD: PlanRequestPayload = {
  origin: EXAMPLE_ORIGIN,
  destination: EXAMPLE_DESTINATION,
  departure_local: null,
  load_lb: 42_000,
  interval_mi: 25,
};
