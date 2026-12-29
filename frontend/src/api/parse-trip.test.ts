import { describe, expect, it } from "vitest";
import { makeHeatmapResult, makeTripPlan } from "../test/planner-fixtures";
import { parseHeatmapResult } from "./parse-heatmap";
import { ResponseShapeError } from "./parse-shared";
import { parseTripPlan } from "./parse-trip";

describe("API response parsers", () => {
  it("parses a valid trip plan payload with corridor grid", () => {
    const plan = makeTripPlan();

    const parsed = parseTripPlan(plan);

    expect(parsed.routes).toHaveLength(2);
    expect(parsed.recommendation.route_id).toBe("route-1");
    expect(parsed.departure.timezone).toBe("America/Denver");
    expect(parsed.routes[0]?.geometry.coordinates[0]).toEqual([
      -104.9903, 39.7392,
    ]);
    expect(parsed.routes[0]?.checkpoints[1]?.risk.overall).toBe("severe");
    expect(parsed.corridor.grid).toMatchObject({ rows: 2, cols: 2 });
    expect(parsed.corridor.cells).toHaveLength(4);
    expect(parsed.corridor.cells[0]).toEqual({
      row: 0,
      col: 0,
      lat: 39,
      lon: -104.5,
    });
  });

  it("rejects malformed trip payloads", () => {
    const plan = makeTripPlan();
    const broken = {
      ...plan,
      routes: [{ ...plan.routes[0], geometry: { type: "Point" } }],
    };

    expect(() => parseTripPlan(broken)).toThrow(ResponseShapeError);
    expect(() => parseTripPlan({})).toThrow(ResponseShapeError);
  });

  it("rejects invalid risk levels in checkpoints", () => {
    const plan = makeTripPlan();
    const route = plan.routes[0];
    const first = route.checkpoints[0];
    const broken = {
      ...plan,
      routes: [
        {
          ...route,
          checkpoints: [
            { ...first, risk: { ...first.risk, overall: "extreme" } },
            ...route.checkpoints.slice(1),
          ],
        },
      ],
    };

    expect(() => parseTripPlan(broken)).toThrow(ResponseShapeError);
  });

  it("parses grid-based heatmap results and rejects invalid scores", () => {
    const parsed = parseHeatmapResult(makeHeatmapResult());

    expect(parsed.grid.rows).toBe(2);
    expect(parsed.hours).toHaveLength(3);
    expect(parsed.cells[0]).toEqual({ row: 0, col: 0, risk: [0, 1, 4] });
    expect(() =>
      parseHeatmapResult({
        grid: makeHeatmapResult().grid,
        hours: ["a"],
        cells: [{ row: 0, col: 0, risk: [5] }],
      }),
    ).toThrow(ResponseShapeError);
  });
});
