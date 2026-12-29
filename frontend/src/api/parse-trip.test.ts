import { describe, expect, it } from "vitest";
import { makeTripPlan } from "../test/planner-fixtures";
import { parseHeatmapResult } from "./parse-heatmap";
import { ResponseShapeError } from "./parse-shared";
import { parseTripPlan } from "./parse-trip";

describe("API response parsers", () => {
  it("parses a valid trip plan payload", () => {
    const plan = makeTripPlan();

    const parsed = parseTripPlan(plan);

    expect(parsed.routes).toHaveLength(2);
    expect(parsed.recommendation.route_id).toBe("route-1");
    expect(parsed.departure.timezone).toBe("America/Denver");
    expect(parsed.routes[0]?.geometry.coordinates[0]).toEqual([
      -104.9903, 39.7392,
    ]);
    expect(parsed.routes[0]?.checkpoints[1]?.risk.overall).toBe("severe");
  });

  it("rejects malformed trip payloads", () => {
    const plan = makeTripPlan();
    const broken = {
      ...plan,
      routes: [{ ...plan.routes[0], interval_mi: 25, geometry: { type: "Point" } }],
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

  it("parses heatmap results and rejects invalid scores", () => {
    const parsed = parseHeatmapResult({
      hours: ["2026-12-29T17:00:00Z"],
      points: [{ lat: 39.7, lon: -104.9, risk: [0, 1, 2, 3, 4] }],
    });

    expect(parsed.points[0]?.risk).toEqual([0, 1, 2, 3, 4]);
    expect(() =>
      parseHeatmapResult({
        hours: ["a"],
        points: [{ lat: 39.7, lon: -104.9, risk: [5] }],
      }),
    ).toThrow(ResponseShapeError);
  });
});
