import { describe, expect, it } from "vitest";
import { makeHeatmapResult } from "../../test/planner-fixtures";
import {
  summarizeHeatmap,
  summarizeHeatmapHour,
} from "./heatmap-summary";

describe("heatmap risk summaries", () => {
  it("summarizes risk levels as percentages for an hour", () => {
    const heatmap = makeHeatmapResult();

    expect(summarizeHeatmapHour(heatmap.cells, 0)).toBe(
      "50% Low · 25% Moderate · 25% High",
    );
    expect(summarizeHeatmapHour(heatmap.cells, 1)).toBe(
      "25% Low · 25% Moderate · 50% High",
    );
  });

  it("builds one summary per forecast hour and handles empty input", () => {
    const heatmap = makeHeatmapResult();

    expect(summarizeHeatmap(heatmap)).toHaveLength(3);
    expect(summarizeHeatmapHour([], 0)).toBe("No corridor cells.");
  });
});
