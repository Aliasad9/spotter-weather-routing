import type { FeatureCollection } from "geojson";
import type {
  CanvasSource,
  GeoJSONSource,
  Map as MapLibreMap,
} from "maplibre-gl";
import type { HeatmapRaster } from "./heatmap-raster";
import { emptyFeatureCollection } from "./map-data";

const HEATMAP_SOURCE = "corridor-heatmap";
export const ROUTES_SOURCE = "routes";
export const CHECKPOINTS_SOURCE = "checkpoints";

const HEATMAP_LAYER = "corridor-heatmap-layer";
const ROUTES_CASING_LAYER = "routes-casing";
const ROUTES_LINE_LAYER = "routes-line";
export const CHECKPOINTS_HIT_LAYER = "checkpoints-hit";
const CHECKPOINTS_LAYER = "checkpoints-circles";

export function setSourceData(
  map: MapLibreMap,
  sourceId: string,
  data: FeatureCollection,
): void {
  const source = map.getSource(sourceId);
  if (source && "setData" in source) {
    (source as GeoJSONSource).setData(data);
  }
}

export function initializeMapLayers(map: MapLibreMap): void {
  map.addSource(ROUTES_SOURCE, {
    type: "geojson",
    data: emptyFeatureCollection(),
  });
  map.addSource(CHECKPOINTS_SOURCE, {
    type: "geojson",
    data: emptyFeatureCollection(),
  });

  map.addLayer({
    id: ROUTES_CASING_LAYER,
    type: "line",
    source: ROUTES_SOURCE,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": "#ffffff",
      "line-width": ["case", ["get", "selected"], 9.5, 6],
      "line-opacity": 0.9,
    },
  });

  map.addLayer({
    id: ROUTES_LINE_LAYER,
    type: "line",
    source: ROUTES_SOURCE,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": [
        "case",
        ["get", "selected"],
        "#0f766e",
        ["get", "recommended"],
        "#14b8a6",
        "#94a3b8",
      ],
      "line-width": ["case", ["get", "selected"], 5, 2.8],
      "line-opacity": ["case", ["get", "selected"], 1, 0.85],
    },
  });

  map.addLayer({
    id: CHECKPOINTS_HIT_LAYER,
    type: "circle",
    source: CHECKPOINTS_SOURCE,
    paint: {
      "circle-radius": 16,
      "circle-opacity": 0,
      "circle-color": "#000000",
    },
  });

  map.addLayer({
    id: CHECKPOINTS_LAYER,
    type: "circle",
    source: CHECKPOINTS_SOURCE,
    paint: {
      "circle-radius": ["case", ["get", "selected"], 6.5, 4.5],
      "circle-color": [
        "match",
        ["get", "risk"],
        "low",
        "#0f766e",
        "moderate",
        "#d97706",
        "high",
        "#ea580c",
        "severe",
        "#dc2626",
        "no_travel",
        "#581c87",
        "#64748b",
      ],
      "circle-stroke-color": "#ffffff",
      "circle-stroke-width": ["case", ["get", "selected"], 2.2, 1.3],
      "circle-opacity": ["case", ["get", "selected"], 1, 0.7],
    },
  });
}

export function removeHeatmapRaster(map: MapLibreMap): void {
  if (map.getLayer(HEATMAP_LAYER)) {
    map.removeLayer(HEATMAP_LAYER);
  }
  if (map.getSource(HEATMAP_SOURCE)) {
    map.removeSource(HEATMAP_SOURCE);
  }
}

export function attachHeatmapRaster(
  map: MapLibreMap,
  raster: HeatmapRaster,
): void {
  removeHeatmapRaster(map);
  map.addSource(HEATMAP_SOURCE, {
    type: "canvas",
    canvas: raster.canvas,
    animate: false,
    coordinates: raster.coordinates,
  });
  map.addLayer(
    {
      id: HEATMAP_LAYER,
      type: "raster",
      source: HEATMAP_SOURCE,
      paint: {
        "raster-opacity": 1,
        "raster-fade-duration": 0,
        "raster-resampling": "linear",
      },
    },
    map.getLayer(ROUTES_CASING_LAYER) ? ROUTES_CASING_LAYER : undefined,
  );
  refreshHeatmapRaster(map);
}

export function refreshHeatmapRaster(map: MapLibreMap): void {
  const source = map.getSource(HEATMAP_SOURCE);
  if (source && "play" in source && "pause" in source) {
    const canvasSource = source as CanvasSource;
    canvasSource.play();
    canvasSource.pause();
  }
}
