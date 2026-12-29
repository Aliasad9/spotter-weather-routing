import { describe, expect, it } from "vitest";
import {
  buildHourGrid,
  buildNearestCellMap,
  type RiskCellLike,
} from "./heatmap-grid";

describe("heatmap grid helpers", () => {
  it("maps every grid position to its nearest valid cell", () => {
    const cells = [
      { row: 0, col: 0 },
      { row: 2, col: 2 },
    ];

    const nearest = buildNearestCellMap(3, 3, cells);

    expect(Array.from(nearest)).toEqual([0, 0, 0, 0, 0, 1, 0, 1, 1]);
  });

  it("fills invalid cells with nearest valid risk values per hour", () => {
    const cells: RiskCellLike[] = [
      { row: 0, col: 0, risk: [0, 1, 4] },
      { row: 2, col: 2, risk: [2, 2, 2] },
    ];
    const nearest = buildNearestCellMap(3, 3, cells);

    const hourOne = buildHourGrid(3, 3, nearest, cells, 1);
    const hourTwo = buildHourGrid(3, 3, nearest, cells, 2);

    expect(Array.from(hourOne)).toEqual([1, 1, 1, 1, 1, 2, 1, 2, 2]);
    expect(Array.from(hourTwo)).toEqual([4, 4, 4, 4, 4, 2, 4, 2, 2]);
  });

  it("clamps out-of-range hours and tolerates an empty cell list", () => {
    const cells: RiskCellLike[] = [{ row: 0, col: 0, risk: [1, 3] }];
    const nearest = buildNearestCellMap(1, 1, cells);

    expect(buildHourGrid(1, 1, nearest, cells, 99)[0]).toBe(3);
    expect(Array.from(buildNearestCellMap(2, 2, []))).toEqual([0, 0, 0, 0]);
  });
});
