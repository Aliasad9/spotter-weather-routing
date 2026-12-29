import { describe, expect, it } from "vitest";
import { makeTripPlan } from "../../test/planner-fixtures";
import type { HeatmapResult } from "../heatmap/heatmap-types";
import {
  buildCheckpointsData,
  buildHeatmapData,
  buildRoutesData,
} from "./map-data";

describe("map data builders", () => {
  it("marks the selected route feature", () => {
    const plan = makeTripPlan();

    const data = buildRoutesData(plan, "route-2");

    expect(data.features).toHaveLength(2);
    expect(data.features[0]?.properties?.selected).toBe(false);
    expect(data.features[0]?.properties?.recommended).toBe(true);
    expect(data.features[1]?.properties?.selected).toBe(true);
  });

  it("emits checkpoint points with route, risk, and selection", () => {
    const plan = makeTripPlan();

    const data = buildCheckpointsData(plan, "route-1");

    expect(data.features).toHaveLength(4);
    expect(data.features[0]?.geometry.coordinates).toEqual([-104.9903, 39.7392]);
    expect(data.features[0]?.properties).toMatchObject({
      routeId: "route-1",
      checkpointIndex: 0,
      risk: "low",
      selected: true,
    });
    expect(data.features[1]?.properties?.risk).toBe("severe");
  });

  it("selects the requested forecast hour for heatmap points", () => {
    const heatmap: HeatmapResult = {
      hours: [
        "2026-12-29T17:00:00Z",
        "2026-12-29T18:00:00Z",
        "2026-12-29T19:00:00Z",
      ],
      points: [
        { lat: 39.7, lon: -104.9, risk: [0, 1, 4] },
        { lat: 39.4, lon: -100, risk: [2, 2, 2] },
      ],
    };

    const data = buildHeatmapData(heatmap, 1);

    expect(data.features[0]?.properties?.score).toBe(1);
    expect(data.features[1]?.properties?.score).toBe(2);
    expect(data.features[1]?.geometry.coordinates).toEqual([-100, 39.4]);
  });

  it("clamps out-of-range hours and handles missing heatmap", () => {
    const heatmap: HeatmapResult = {
      hours: ["a", "b"],
      points: [{ lat: 39.7, lon: -104.9, risk: [1, 3] }],
    };

    expect(buildHeatmapData(heatmap, 99).features[0]?.properties?.score).toBe(3);
    expect(buildHeatmapData(null, 0).features).toEqual([]);
  });
});
