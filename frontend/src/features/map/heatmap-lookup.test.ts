import { describe, expect, it } from "vitest";
import type { GridSpec } from "../planner/planner-types";
import { buildGridLookup } from "./heatmap-lookup";
import {
  inverseMercatorY,
  mercatorX,
  mercatorY,
} from "./mercator";

const GRID: GridSpec = {
  west: -105,
  east: -95,
  south: 38,
  north: 41,
  rows: 2,
  cols: 3,
  buffer_miles: 25,
};

describe("mercator helpers", () => {
  it("projects the equator to the middle and round-trips latitude", () => {
    expect(mercatorY(0)).toBeCloseTo(0.5, 6);
    expect(inverseMercatorY(mercatorY(39.74))).toBeCloseTo(39.74, 5);
    expect(mercatorX(-105)).toBeCloseTo(75 / 360, 6);
    expect(mercatorY(50)).toBeLessThan(mercatorY(40));
  });
});

describe("buildGridLookup", () => {
  it("produces four normalized bilinear weights per pixel", () => {
    const lookup = buildGridLookup(GRID, 24, 12);

    expect(lookup.indices).toHaveLength(24 * 12 * 4);
    for (let pixel = 0; pixel < 24 * 12; pixel += 1) {
      const offset = pixel * 4;
      const sum =
        (lookup.weights[offset] ?? 0) +
        (lookup.weights[offset + 1] ?? 0) +
        (lookup.weights[offset + 2] ?? 0) +
        (lookup.weights[offset + 3] ?? 0);
      expect(sum).toBeCloseTo(1, 5);
      for (let neighbor = 0; neighbor < 4; neighbor += 1) {
        const index = lookup.indices[offset + neighbor] ?? -1;
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(GRID.rows * GRID.cols);
      }
    }
  });

  it("clamps corner pixels to the corner grid cells", () => {
    const lookup = buildGridLookup(GRID, 10, 6);
    const topLeft = 0;
    const bottomRight = (6 * 10 - 1) * 4;

    expect(lookup.indices[topLeft]).toBe((GRID.rows - 1) * GRID.cols);
    expect(lookup.weights[topLeft]).toBeCloseTo(1, 5);
    expect(lookup.indices[bottomRight]).toBe(GRID.cols - 1);
    expect(lookup.weights[bottomRight]).toBeCloseTo(1, 5);
  });
});
