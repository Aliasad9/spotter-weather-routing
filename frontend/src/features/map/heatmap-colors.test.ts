import { describe, expect, it } from "vitest";
import { RISK_LEVELS, RISK_META } from "../../domain/risk";
import {
  COLOR_LUT,
  COLOR_LUT_SIZE,
  lutIndexForScore,
  scoreColor,
} from "./heatmap-colors";

describe("heatmap color ramp", () => {
  it("returns the exact legend color at every integer risk score", () => {
    for (let score = 0; score < RISK_LEVELS.length; score += 1) {
      const level = RISK_LEVELS[score];
      const hex = RISK_META[level].hex;
      const color = scoreColor(score);
      expect(color.r).toBe(parseInt(hex.slice(1, 3), 16));
      expect(color.g).toBe(parseInt(hex.slice(3, 5), 16));
      expect(color.b).toBe(parseInt(hex.slice(5, 7), 16));
    }
  });

  it("builds a smooth multi-stop lookup table", () => {
    expect(COLOR_LUT).toHaveLength(COLOR_LUT_SIZE * 3);
    const low = Array.from(COLOR_LUT.slice(0, 3));
    const moderate = Array.from(COLOR_LUT.slice(256 * 3, 256 * 3 + 3));
    const high = Array.from(COLOR_LUT.slice(512 * 3, 512 * 3 + 3));
    expect(low).toEqual([15, 118, 110]);
    expect(moderate).toEqual([217, 119, 6]);
    expect(high).toEqual([234, 88, 12]);
    expect(Array.from(COLOR_LUT.slice(256 * 3, 256 * 3 + 3))).not.toEqual(low);
  });

  it("clamps interpolation values and maps scores to LUT indices", () => {
    expect(scoreColor(-2)).toEqual(scoreColor(0));
    expect(scoreColor(9)).toEqual(scoreColor(4));
    expect(lutIndexForScore(-1)).toBe(0);
    expect(lutIndexForScore(4)).toBe(COLOR_LUT_SIZE - 1);
    expect(lutIndexForScore(1.5)).toBe(384);
  });
});
