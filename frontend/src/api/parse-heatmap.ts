import type { HeatmapPoint, HeatmapResult } from "../features/heatmap/heatmap-types";
import {
  asArray,
  asNumber,
  asRecord,
  asRiskScore,
  asString,
} from "./parse-shared";

export function parseHeatmapResult(value: unknown): HeatmapResult {
  const root = asRecord(value, "response");
  const hours = asArray(root.hours, "hours").map((hour, index) =>
    asString(hour, `hours[${index}]`),
  );
  const rawPoints = asArray(root.points, "points");
  const points = rawPoints.map((item, index) =>
    parseHeatmapPoint(item, `points[${index}]`),
  );

  return { hours, points };
}

function parseHeatmapPoint(value: unknown, field: string): HeatmapPoint {
  const record = asRecord(value, field);
  const risk = asArray(record.risk, `${field}.risk`).map((score, index) =>
    asRiskScore(score, `${field}.risk[${index}]`),
  );

  return {
    lat: asNumber(record.lat, `${field}.lat`),
    lon: asNumber(record.lon, `${field}.lon`),
    risk,
  };
}
