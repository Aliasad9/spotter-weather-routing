import { validateDepartureLocal } from "../../domain/departure-window";
import type { FormDraft } from "./planner-form-storage";
import type { IntervalMiles, PlanRequestPayload, Place } from "./planner-types";

export const CHECKPOINT_INTERVALS: readonly IntervalMiles[] = [10, 25, 50];

export const FORM_INPUT_CLASS =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 shadow-xs outline-none transition placeholder:text-slate-500 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 sm:text-sm";

export type FormFieldKey =
  | "origin"
  | "destination"
  | "departureLocal"
  | "loadLb"
  | "intervalMiles";

export type FormFieldErrors = Partial<Record<FormFieldKey, string>>;

export interface ValidationResult {
  payload: PlanRequestPayload | null;
  errors: FormFieldErrors;
}

export interface ValidationOptions {
  now?: Date;
  originTimezone?: string | null;
}

function apiPlace(place: Place): Place {
  return { label: place.label, lat: place.lat, lon: place.lon };
}

function normalizedLoad(raw: string): string {
  return raw.replaceAll(",", "").trim();
}

export function sanitizeLoadInput(value: string): string {
  const cleaned = value.replaceAll(",", "").replace(/[^\d.]/g, "");
  const dot = cleaned.indexOf(".");
  if (dot === -1) {
    return cleaned;
  }
  return cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replaceAll(".", "");
}

export function validateLoadLb(raw: string): string | undefined {
  const value = normalizedLoad(raw);
  if (value === "") {
    return "Enter a load weight.";
  }
  const loadLb = Number(value);
  if (!Number.isFinite(loadLb) || loadLb < 0) {
    return "Enter a load weight of 0 lb or more.";
  }
  return undefined;
}

function fallbackTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

const EARTH_RADIUS_MILES = 3958.7613;
const MIN_TRIP_MILES = 0.1;

function haversineMiles(a: Place, b: Place): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.min(1, Math.sqrt(value)));
}

export function validateDraft(
  draft: FormDraft,
  options: ValidationOptions = {},
): ValidationResult {
  const errors: FormFieldErrors = {};
  if (!draft.origin) {
    errors.origin = "Choose an origin from the suggestions.";
  }
  if (!draft.destination) {
    errors.destination = "Choose a destination from the suggestions.";
  } else if (draft.origin && haversineMiles(draft.origin, draft.destination) < MIN_TRIP_MILES) {
    errors.destination = "Origin and destination must be different places.";
  }

  const loadLb = Number(normalizedLoad(draft.loadLb));
  const loadError = validateLoadLb(draft.loadLb);
  if (loadError) {
    errors.loadLb = loadError;
  }

  if (draft.departureLocal.trim()) {
    const timeZone =
      options.originTimezone ??
      draft.origin?.timezone ??
      fallbackTimeZone();
    const departureError = validateDepartureLocal(
      draft.departureLocal,
      timeZone,
      options.now ?? new Date(),
    );
    if (departureError) {
      errors.departureLocal = departureError;
    }
  }

  if (Object.keys(errors).length > 0 || !draft.origin || !draft.destination) {
    return { payload: null, errors };
  }

  return {
    payload: {
      origin: apiPlace(draft.origin),
      destination: apiPlace(draft.destination),
      departure_local: draft.departureLocal.trim() || null,
      load_lb: loadLb,
      interval_mi: draft.intervalMiles,
    },
    errors,
  };
}

export function hasDraftContent(draft: FormDraft): boolean {
  return Boolean(
    draft.origin ||
      draft.destination ||
      draft.departureLocal.trim() ||
      draft.loadLb !== "42000" ||
      draft.intervalMiles !== 25,
  );
}

export function isDraftStale(
  draft: FormDraft,
  submitted: PlanRequestPayload,
): boolean {
  if (!draft.origin || !draft.destination) {
    return true;
  }
  const loadLb = Number(normalizedLoad(draft.loadLb));
  if (
    draft.origin.lat !== submitted.origin.lat ||
    draft.origin.lon !== submitted.origin.lon ||
    draft.destination.lat !== submitted.destination.lat ||
    draft.destination.lon !== submitted.destination.lon ||
    draft.intervalMiles !== submitted.interval_mi ||
    loadLb !== submitted.load_lb ||
    (draft.departureLocal.trim() || null) !== submitted.departure_local
  ) {
    return true;
  }
  return false;
}
