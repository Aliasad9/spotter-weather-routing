import type { FeatureCollection } from "geojson";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { emptyFeatureCollection } from "./map-data";

export const HEATMAP_SOURCE = "corridor-heatmap";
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
  map.addSource(HEATMAP_SOURCE, { type: "geojson", data: emptyFeatureCollection() });
  map.addLayer({
    id: HEATMAP_LAYER,
    type: "circle",
    source: HEATMAP_SOURCE,
    paint: {
      "circle-color": [
        "match",
        ["get", "score"],
        0,
        "#0f766e",
        1,
        "#d97706",
        2,
        "#ea580c",
        3,
        "#dc2626",
        4,
        "#581c87",
        "#64748b",
      ],
      "circle-radius": [
        "interpolate",
        ["linear"],
        ["zoom"],
        3,
        22,
        5,
        36,
        8,
        62,
        11,
        90,
      ],
      "circle-blur": 0.85,
      "circle-opacity": 0.42,
    },
  });

  map.addSource(ROUTES_SOURCE, { type: "geojson", data: emptyFeatureCollection() });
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
