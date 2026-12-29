import type { GridSpec } from "../planner/planner-types";
import { clamp, inverseMercatorY, mercatorX, mercatorY } from "./mercator";

export interface GridLookup {
  width: number;
  height: number;
  indices: Int32Array;
  weights: Float32Array;
}

export function buildGridLookup(
  grid: GridSpec,
  width: number,
  height: number,
): GridLookup {
  const pixelCount = width * height;
  const indices = new Int32Array(pixelCount * 4);
  const weights = new Float32Array(pixelCount * 4);
  const xMin = mercatorX(grid.west);
  const xMax = mercatorX(grid.east);
  const yMin = mercatorY(grid.north);
  const yMax = mercatorY(grid.south);
  const cellLon = (grid.east - grid.west) / grid.cols;
  const cellLat = (grid.north - grid.south) / grid.rows;

  for (let py = 0; py < height; py += 1) {
    const mercY = yMin + ((py + 0.5) / height) * (yMax - yMin);
    const lat = inverseMercatorY(mercY);
    const gy = clamp((lat - grid.south) / cellLat - 0.5, 0, grid.rows - 1);
    const row0 = Math.floor(gy);
    const row1 = Math.min(grid.rows - 1, row0 + 1);
    const fy = gy - row0;

    for (let px = 0; px < width; px += 1) {
      const mercX = xMin + ((px + 0.5) / width) * (xMax - xMin);
      const lon = mercX * 360 - 180;
      const gx = clamp((lon - grid.west) / cellLon - 0.5, 0, grid.cols - 1);
      const col0 = Math.floor(gx);
      const col1 = Math.min(grid.cols - 1, col0 + 1);
      const fx = gx - col0;
      const offset = (py * width + px) * 4;

      indices[offset] = row0 * grid.cols + col0;
      indices[offset + 1] = row0 * grid.cols + col1;
      indices[offset + 2] = row1 * grid.cols + col0;
      indices[offset + 3] = row1 * grid.cols + col1;
      weights[offset] = (1 - fx) * (1 - fy);
      weights[offset + 1] = fx * (1 - fy);
      weights[offset + 2] = (1 - fx) * fy;
      weights[offset + 3] = fx * fy;
    }
  }

  return { width, height, indices, weights };
}
