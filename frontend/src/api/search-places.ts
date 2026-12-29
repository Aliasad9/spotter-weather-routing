import type { GeocodeResult } from "../features/planner/planner-types";
import { fetchJson, parseApiResponse } from "./http";
import { parseGeocodeResults } from "./parse-place";

export async function searchPlaces(
  query: string,
  signal?: AbortSignal,
): Promise<GeocodeResult[]> {
  const payload = await fetchJson(`/api/geocode?q=${encodeURIComponent(query)}`, {
    method: "GET",
    signal,
  });
  return parseApiResponse(payload, parseGeocodeResults);
}
