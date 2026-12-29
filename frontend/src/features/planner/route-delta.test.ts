import { describe, expect, it } from "vitest";
import { makeRoutePlan, SAMPLE_SUMMARY } from "../../test/planner-fixtures";
import { routeDelta } from "./route-delta";

describe("routeDelta", () => {
  it("returns no delta for the recommended route", () => {
    const route = makeRoutePlan();

    expect(routeDelta(route, route)).toEqual([]);
  });

  it("describes risk and time differences versus the recommendation", () => {
    const recommended = makeRoutePlan();
    const other = makeRoutePlan({
      id: "route-2",
      rank: 2,
      recommended: false,
      summary: {
        ...SAMPLE_SUMMARY,
        high_miles: 50,
        avg_risk: 0.91,
        duration_min: 95,
      },
    });

    expect(routeDelta(other, recommended)).toEqual([
      "+25 mi High-risk",
      "+0.16 average risk",
      "25m faster",
    ]);
  });
});
