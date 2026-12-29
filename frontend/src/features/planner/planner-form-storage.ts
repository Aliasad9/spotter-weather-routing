import type { IntervalMiles, Place } from "./planner-types";
import { EXAMPLE_DESTINATION, EXAMPLE_ORIGIN } from "./sample-trip";

export interface FormDraft {
  origin: Place | null;
  destination: Place | null;
  departureLocal: string;
  loadLb: string;
  intervalMiles: IntervalMiles;
}

const STORAGE_KEY = "spotter.planner.form.v1";

export const DEFAULT_FORM_DRAFT: FormDraft = {
  origin: null,
  destination: null,
  departureLocal: "",
  loadLb: "42000",
  intervalMiles: 25,
};

export function loadFormDraft(): FormDraft {
  if (typeof window === "undefined") {
    return DEFAULT_FORM_DRAFT;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_FORM_DRAFT;
    }
    return parseDraft(JSON.parse(raw) as unknown);
  } catch {
    return DEFAULT_FORM_DRAFT;
  }
}

export function saveFormDraft(draft: FormDraft): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    return;
  }
}

function parseDraft(value: unknown): FormDraft {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return DEFAULT_FORM_DRAFT;
  }
  const record = value as Record<string, unknown>;
  const departureLocal =
    typeof record.departureLocal === "string" ? record.departureLocal : "";
  const loadLb = typeof record.loadLb === "string" ? record.loadLb : "42000";
  const intervalMiles = parseInterval(record.intervalMiles);

  return {
    origin: backfillExampleTimeZone(parsePlace(record.origin)),
    destination: backfillExampleTimeZone(parsePlace(record.destination)),
    departureLocal,
    loadLb,
    intervalMiles,
  };
}

function backfillExampleTimeZone(place: Place | null): Place | null {
  if (!place || place.timezone) {
    return place;
  }
  const example = [EXAMPLE_ORIGIN, EXAMPLE_DESTINATION].find(
    (item) => item.lat === place.lat && item.lon === place.lon && item.timezone,
  );
  return example ? { ...place, timezone: example.timezone } : place;
}

function parsePlace(value: unknown): Place | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (
    typeof record.label !== "string" ||
    typeof record.lat !== "number" ||
    typeof record.lon !== "number" ||
    !Number.isFinite(record.lat) ||
    !Number.isFinite(record.lon)
  ) {
    return null;
  }
  const timezone =
    typeof record.timezone === "string" || record.timezone === null
      ? record.timezone
      : null;
  return { label: record.label, lat: record.lat, lon: record.lon, timezone };
}

function parseInterval(value: unknown): IntervalMiles {
  if (value === 10 || value === 25 || value === 50) {
    return value;
  }
  return 25;
}
