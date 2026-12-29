import { describe, expect, it } from "vitest";
import { makeTripPlan } from "../../test/planner-fixtures";
import { buildCheckpointsData, buildRoutesData } from "./map-data";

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
    expect(data.features[0]?.geometry.coordinates).toEqual([
      -104.9903, 39.7392,
    ]);
    expect(data.features[0]?.properties).toMatchObject({
      routeId: "route-1",
      checkpointIndex: 0,
      risk: "low",
      riskCode: "L",
      selected: true,
    });
    expect(data.features[1]?.properties?.risk).toBe("severe");
    expect(data.features[1]?.properties?.riskCode).toBe("S");
  });
});
