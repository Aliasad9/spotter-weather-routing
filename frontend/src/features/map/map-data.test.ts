import { describe, expect, it } from "vitest";
import { makeTripPlan } from "../../test/planner-fixtures";
import {
  buildCheckpointsData,
  buildEndpointsData,
  buildRoutesData,
} from "./map-data";

describe("map data builders", () => {
  it("builds route features with ids and summary labels", () => {
    const plan = makeTripPlan();

    const data = buildRoutesData(plan);

    expect(data.features).toHaveLength(2);
    expect(data.features[0]?.id).toBe("route-1");
    expect(data.features[0]?.properties?.recommended).toBe(true);
    expect(data.features[0]?.properties?.label).toContain("Option 1");
  });

  it("emits checkpoint points for every route with risk codes", () => {
    const plan = makeTripPlan();

    const data = buildCheckpointsData(plan);

    expect(data.features).toHaveLength(4);
    expect(data.features[0]?.geometry.coordinates).toEqual([
      -104.9903, 39.7392,
    ]);
    expect(data.features[0]?.id).toBe("route-1:0");
    expect(data.features[0]?.properties).toMatchObject({
      routeId: "route-1",
      checkpointIndex: 0,
      risk: "low",
      riskCode: "L",
    });
    expect(data.features[1]?.properties?.risk).toBe("severe");
    expect(data.features[1]?.properties?.riskCode).toBe("S");
  });

  it("builds origin and destination endpoint points", () => {
    const data = buildEndpointsData(makeTripPlan());

    expect(data.features.map((feature) => feature.properties?.role)).toEqual([
      "origin",
      "destination",
    ]);
  });
});
