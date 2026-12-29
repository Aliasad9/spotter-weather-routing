import { describe, expect, it } from "vitest";
import type { GridSpec } from "../planner/planner-types";
import { chooseRasterSize, lonLatToCanvas } from "./heatmap-mask";

const WIDE_GRID: GridSpec = {
  west: -120,
  east: -80,
  south: 35,
  north: 42,
  rows: 4,
  cols: 12,
  buffer_miles: 25,
};

describe("heatmap raster geometry helpers", () => {
  it("chooses bounded raster dimensions preserving corridor aspect", () => {
    const wide = chooseRasterSize(WIDE_GRID);
    const square = chooseRasterSize({
      ...WIDE_GRID,
      west: -100,
      east: -98,
      south: 39,
      north: 41,
    });

    expect(wide.width).toBeLessThanOrEqual(1280);
    expect(wide.height).toBeGreaterThanOrEqual(48);
    expect(wide.width).toBeGreaterThan(wide.height);
    expect(square.width).toBeGreaterThanOrEqual(48);
    expect(square.width).toBeLessThanOrEqual(1280);
    expect(square.height).toBeLessThanOrEqual(1280);
  });

  it("maps corridor corners to canvas corners", () => {
    const width = 200;
    const height = 80;

    const topLeft = lonLatToCanvas(-120, 42, WIDE_GRID, width, height);
    const bottomRight = lonLatToCanvas(-80, 35, WIDE_GRID, width, height);

    expect(topLeft[0]).toBeCloseTo(0, 6);
    expect(topLeft[1]).toBeCloseTo(0, 6);
    expect(bottomRight[0]).toBeCloseTo(width, 6);
    expect(bottomRight[1]).toBeCloseTo(height, 6);
  });
});
