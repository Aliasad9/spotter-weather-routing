import type { HeatmapResult } from "../heatmap/heatmap-types";
import { COLOR_LUT, lutIndexForScore } from "./heatmap-colors";
import { buildHourGrid, buildNearestCellMap } from "./heatmap-grid";
import { buildGridLookup } from "./heatmap-lookup";
import {
  buildCorridorMaskAlpha,
  chooseRasterSize,
  type RouteCoordinates,
} from "./heatmap-mask";

export type HeatmapCoordinates = [
  [number, number],
  [number, number],
  [number, number],
  [number, number],
];

export interface HeatmapRaster {
  canvas: HTMLCanvasElement;
  coordinates: HeatmapCoordinates;
  renderHour: (hour: number) => void;
}

const RASTER_ALPHA = 0.65;

export function createHeatmapRaster(
  routes: readonly RouteCoordinates[],
  heatmap: HeatmapResult,
): HeatmapRaster | null {
  const { grid, cells, hours } = heatmap;
  if (cells.length === 0 || hours.length === 0 || grid.rows < 1 || grid.cols < 1) {
    return null;
  }

  const { width, height } = chooseRasterSize(grid);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }
  const canvasContext: CanvasRenderingContext2D = context;

  const mask = buildCorridorMaskAlpha(routes, grid, width, height);
  const lookup = buildGridLookup(grid, width, height);
  const nearest = buildNearestCellMap(grid.rows, grid.cols, cells);
  const image = canvasContext.createImageData(width, height);
  const pixelCount = width * height;

  function renderHour(hour: number) {
    const safeHour = Math.max(0, Math.min(hour, hours.length - 1));
    const values = buildHourGrid(grid.rows, grid.cols, nearest, cells, safeHour);
    const data = image.data;

    for (let pixel = 0; pixel < pixelCount; pixel += 1) {
      const alpha = mask[pixel] ?? 0;
      if (alpha === 0) {
        continue;
      }
      const offset = pixel * 4;
      const score =
        (values[lookup.indices[offset] ?? 0] ?? 0) * (lookup.weights[offset] ?? 0) +
        (values[lookup.indices[offset + 1] ?? 0] ?? 0) *
          (lookup.weights[offset + 1] ?? 0) +
        (values[lookup.indices[offset + 2] ?? 0] ?? 0) *
          (lookup.weights[offset + 2] ?? 0) +
        (values[lookup.indices[offset + 3] ?? 0] ?? 0) *
          (lookup.weights[offset + 3] ?? 0);
      const lutOffset = lutIndexForScore(score) * 3;
      let red = COLOR_LUT[lutOffset] ?? 0;
      let green = COLOR_LUT[lutOffset + 1] ?? 0;
      let blue = COLOR_LUT[lutOffset + 2] ?? 0;
      if (score >= 1.75) {
        const row = Math.floor(pixel / width);
        const col = pixel - row * width;
        const spacing = score >= 2.75 ? 4 : 7;
        if ((col + row) % spacing === 0) {
          red = Math.min(255, red + 55);
          green = Math.min(255, green + 55);
          blue = Math.min(255, blue + 55);
        }
      }
      data[offset] = red;
      data[offset + 1] = green;
      data[offset + 2] = blue;
      data[offset + 3] = Math.round(alpha * RASTER_ALPHA);
    }
    canvasContext.putImageData(image, 0, 0);
  }

  renderHour(0);

  return {
    canvas,
    coordinates: [
      [grid.west, grid.north],
      [grid.east, grid.north],
      [grid.east, grid.south],
      [grid.west, grid.south],
    ],
    renderHour,
  };
}
