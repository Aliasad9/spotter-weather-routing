import type { FormDraft } from "./planner-form-storage";
import type { IntervalMiles, PlanRequestPayload } from "./planner-types";

export const CHECKPOINT_INTERVALS: readonly IntervalMiles[] = [10, 25, 50];

export const FORM_INPUT_CLASS =
  "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15";

export type ValidationResult =
  | { payload: PlanRequestPayload; error: null }
  | { payload: null; error: string };

export function validateDraft(draft: FormDraft): ValidationResult {
  if (!draft.origin || !draft.destination) {
    return {
      payload: null,
      error: "Choose both an origin and destination from the suggestions.",
    };
  }
  const loadLb = Number(draft.loadLb);
  if (draft.loadLb.trim() === "" || !Number.isFinite(loadLb) || loadLb < 0) {
    return { payload: null, error: "Enter a load weight of 0 lb or more." };
  }
  if (loadLb > 1_000_000) {
    return { payload: null, error: "Load weight must be 1,000,000 lb or less." };
  }

  return {
    payload: {
      origin: draft.origin,
      destination: draft.destination,
      departure_local: draft.departureLocal.trim() || null,
      load_lb: loadLb,
      interval_mi: draft.intervalMiles,
    },
    error: null,
  };
}
