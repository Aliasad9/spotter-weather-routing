import { RISK_LEVELS, RISK_META } from "../../domain/risk";
import type { HeatmapResult } from "../heatmap/heatmap-types";

interface RiskCell {
  risk: readonly number[];
}

export function summarizeHeatmapHour(cells: readonly RiskCell[], hour: number): string {
  if (cells.length === 0) {
    return "No corridor cells.";
  }
  const counts = [0, 0, 0, 0, 0];
  for (const cell of cells) {
    const value = cell.risk[hour];
    if (typeof value === "number" && value >= 0 && value <= 4) {
      counts[value] = (counts[value] ?? 0) + 1;
    }
  }
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total === 0) {
    return "No corridor risk data for this hour.";
  }
  return counts
    .map((count, score) => ({ count, score }))
    .filter((item) => item.count > 0)
    .map(({ count, score }) => {
      const percent = Math.round((count / total) * 100);
      return `${percent}% ${RISK_META[RISK_LEVELS[score] ?? "low"].label}`;
    })
    .join(" · ");
}

export function summarizeHeatmap(heatmap: HeatmapResult): string[] {
  return heatmap.hours.map((_, hour) =>
    summarizeHeatmapHour(heatmap.cells, hour),
  );
}
