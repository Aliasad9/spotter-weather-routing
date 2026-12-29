import type { GridSpec } from "../planner/planner-types";
import { mercatorX, mercatorY } from "./mercator";

export type LonLat = readonly [number, number];
export type RouteCoordinates = readonly LonLat[];

const MAX_RASTER_SIDE = 1280;
const MIN_RASTER_SIDE = 48;
const MAX_RASTER_PIXELS = 1_200_000;
const MILES_PER_LAT_DEGREE = 69.172;

export interface RasterSize {
  width: number;
  height: number;
}

export function chooseRasterSize(grid: GridSpec): RasterSize {
  const xSpan = Math.max(1e-9, mercatorX(grid.east) - mercatorX(grid.west));
  const ySpan = Math.max(1e-9, mercatorY(grid.south) - mercatorY(grid.north));
  const aspect = xSpan / ySpan;
  let width = Math.sqrt(MAX_RASTER_PIXELS * aspect);
  let height = width / aspect;
  const longest = Math.max(width, height);
  if (longest > MAX_RASTER_SIDE) {
    const scale = MAX_RASTER_SIDE / longest;
    width *= scale;
    height *= scale;
  }
  if (height < MIN_RASTER_SIDE) {
    height = MIN_RASTER_SIDE;
    width = Math.min(MAX_RASTER_SIDE, Math.max(MIN_RASTER_SIDE, height * aspect));
  }
  if (width < MIN_RASTER_SIDE) {
    width = MIN_RASTER_SIDE;
    height = Math.min(MAX_RASTER_SIDE, Math.max(MIN_RASTER_SIDE, width / aspect));
  }
  return {
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
  };
}

export function lonLatToCanvas(
  lon: number,
  lat: number,
  grid: GridSpec,
  width: number,
  height: number,
): readonly [number, number] {
  const xMin = mercatorX(grid.west);
  const xMax = mercatorX(grid.east);
  const yMin = mercatorY(grid.north);
  const yMax = mercatorY(grid.south);
  const x = ((mercatorX(lon) - xMin) / (xMax - xMin)) * width;
  const y = ((mercatorY(lat) - yMin) / (yMax - yMin)) * height;
  return [x, y];
}

export function buildCorridorMaskAlpha(
  routes: readonly RouteCoordinates[],
  grid: GridSpec,
  width: number,
  height: number,
): Uint8ClampedArray {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const alpha = new Uint8ClampedArray(width * height);
  if (!context) {
    return alpha;
  }

  const midLat = (grid.south + grid.north) / 2;
  const cosLat = Math.max(0.1, Math.cos((midLat * Math.PI) / 180));
  const pixelsPerLonDegree = width / Math.max(1e-6, grid.east - grid.west);
  const pixelsPerMile = pixelsPerLonDegree / (MILES_PER_LAT_DEGREE * cosLat);
  const corridorWidth = Math.max(4, 2 * grid.buffer_miles * pixelsPerMile);
  const feather = Math.min(20, Math.max(1.5, corridorWidth * 0.1));

  context.filter = `blur(${feather}px)`;
  context.strokeStyle = "#ffffff";
  context.lineWidth = corridorWidth;
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const route of routes) {
    if (route.length < 2) {
      continue;
    }
    context.beginPath();
    route.forEach(([lon, lat], index) => {
      const [x, y] = lonLatToCanvas(lon, lat, grid, width, height);
      if (index === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    });
    context.stroke();
  }

  const pixels = context.getImageData(0, 0, width, height).data;
  for (let index = 0; index < alpha.length; index += 1) {
    alpha[index] = pixels[index * 4 + 3] ?? 0;
  }
  return alpha;
}
