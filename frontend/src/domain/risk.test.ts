import { describe, expect, it } from "vitest";
import { RISK_LEVELS, isRiskLevel, isRiskScore, riskMeta } from "./risk";

describe("risk metadata", () => {
  it("keeps levels in severity order", () => {
    expect(RISK_LEVELS).toEqual([
      "low",
      "moderate",
      "high",
      "severe",
      "no_travel",
    ]);
    expect(riskMeta("severe").label).toBe("Severe");
    expect(riskMeta("no_travel").score).toBe(4);
  });

  it("validates risk levels and scores", () => {
    expect(isRiskLevel("high")).toBe(true);
    expect(isRiskLevel("extreme")).toBe(false);
    expect(isRiskScore(4)).toBe(true);
    expect(isRiskScore(5)).toBe(false);
    expect(isRiskScore(1.5)).toBe(false);
  });
});
