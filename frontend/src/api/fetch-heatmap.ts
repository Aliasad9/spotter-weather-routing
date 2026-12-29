import type {
  HeatmapRequestPayload,
  HeatmapResult,
} from "../features/heatmap/heatmap-types";
import { fetchJson, parseApiResponse } from "./http";
import { parseHeatmapResult } from "./parse-heatmap";

export async function fetchHeatmap(
  payload: HeatmapRequestPayload,
  signal?: AbortSignal,
): Promise<HeatmapResult> {
  const data = await fetchJson("/api/heatmap", {
    method: "POST",
    body: JSON.stringify(payload),
    signal,
  });
  return parseApiResponse(data, parseHeatmapResult);
}
