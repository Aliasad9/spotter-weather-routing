import type {
  PlanRequestPayload,
  TripPlan,
} from "../features/planner/planner-types";
import { fetchJson, parseApiResponse } from "./http";
import { parseTripPlan } from "./parse-trip";

export async function planTrip(
  payload: PlanRequestPayload,
  signal?: AbortSignal,
): Promise<TripPlan> {
  const data = await fetchJson("/api/plan", {
    method: "POST",
    body: JSON.stringify(payload),
    signal,
  });
  return parseApiResponse(data, parseTripPlan);
}
