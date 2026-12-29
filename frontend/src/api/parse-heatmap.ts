import type { HeatmapCell, HeatmapResult } from "../features/heatmap/heatmap-types";
import {
  asArray,
  asInteger,
  asRecord,
  asRiskScore,
  asString,
} from "./parse-shared";
import { parseGridSpec } from "./parse-corridor";

export function parseHeatmapResult(value: unknown): HeatmapResult {
  const root = asRecord(value, "response");
  const grid = parseGridSpec(root.grid, "grid");
  const hours = asArray(root.hours, "hours").map((hour, index) =>
    asString(hour, `hours[${index}]`),
  );
  const cells = asArray(root.cells, "cells").map((item, index) =>
    parseHeatmapCell(item, `cells[${index}]`),
  );

  return { grid, hours, cells };
}

function parseHeatmapCell(value: unknown, field: string): HeatmapCell {
  const record = asRecord(value, field);
  const risk = asArray(record.risk, `${field}.risk`).map((score, index) =>
    asRiskScore(score, `${field}.risk[${index}]`),
  );

  return {
    row: asInteger(record.row, `${field}.row`),
    col: asInteger(record.col, `${field}.col`),
    risk,
  };
}
