import type { FeatureCollection } from "geojson";
import type {
  ExpressionSpecification,
  GeoJSONSource,
  Map as MapLibreMap,
} from "maplibre-gl";
import {
  CHECKPOINTS_CODE_LAYER,
  CHECKPOINTS_HIT_LAYER,
  CHECKPOINTS_LAYER,
  CHECKPOINTS_SOURCE,
  ENDPOINTS_LABEL_LAYER,
  ENDPOINTS_LAYER,
  ENDPOINTS_SOURCE,
  ROUTES_CASING_LAYER,
  ROUTES_LINE_LAYER,
  ROUTES_SOURCE,
} from "./map-constants";
import { checkpointFeatureId, emptyFeatureCollection } from "./map-data";
import type { TripPlan } from "../planner/planner-types";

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

export function initializeVectorLayers(map: MapLibreMap): void {
  for (const sourceId of [ROUTES_SOURCE, CHECKPOINTS_SOURCE, ENDPOINTS_SOURCE]) {
    map.addSource(sourceId, { type: "geojson", data: emptyFeatureCollection() });
  }
  addRouteLayers(map);
  addCheckpointLayers(map);
  addEndpointLayers(map);
}

export function updateSelectionState(
  map: MapLibreMap,
  plan: TripPlan,
  selectedRouteId: string | null,
): void {
  map.removeFeatureState({ source: ROUTES_SOURCE });
  map.removeFeatureState({ source: CHECKPOINTS_SOURCE });
  for (const [routeIndex, route] of plan.routes.entries()) {
    const selected = route.id === selectedRouteId;
    map.setFeatureState(
      { source: ROUTES_SOURCE, id: routeIndex },
      { selected },
    );
    for (const checkpoint of route.checkpoints) {
      map.setFeatureState(
        {
          source: CHECKPOINTS_SOURCE,
          id: checkpointFeatureId(routeIndex, checkpoint.index),
        },
        { selected },
      );
    }
  }
}

const IS_SELECTED: ExpressionSpecification = [
  "==",
  ["feature-state", "selected"],
  true,
];

function addRouteLayers(map: MapLibreMap): void {
  map.addLayer({
    id: ROUTES_CASING_LAYER,
    type: "line",
    source: ROUTES_SOURCE,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": "#ffffff",
      "line-width": ["case", IS_SELECTED, 9.5, 6],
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
        IS_SELECTED,
        "#0f172a",
        ["get", "recommended"],
        "#0f766e",
        "#94a3b8",
      ],
      "line-width": ["case", IS_SELECTED, 5, 2.8],
      "line-opacity": ["case", IS_SELECTED, 1, 0.85],
    },
  });
}

function addCheckpointLayers(map: MapLibreMap): void {
  map.addLayer({
    id: CHECKPOINTS_HIT_LAYER,
    type: "circle",
    source: CHECKPOINTS_SOURCE,
    paint: { "circle-radius": 16, "circle-opacity": 0, "circle-color": "#000000" },
  });
  map.addLayer({
    id: CHECKPOINTS_LAYER,
    type: "circle",
    source: CHECKPOINTS_SOURCE,
    paint: {
      "circle-radius": ["case", IS_SELECTED, 7, 4],
      "circle-color": [
        "match",
        ["get", "risk"],
        "low",
        "#2563eb",
        "moderate",
        "#f59e0b",
        "high",
        "#c2410c",
        "severe",
        "#991b1b",
        "no_travel",
        "#3b0764",
        "#64748b",
      ],
      "circle-stroke-color": "#ffffff",
      "circle-stroke-width": ["case", IS_SELECTED, 2.2, 1.1],
      "circle-opacity": ["case", IS_SELECTED, 1, 0.8],
    },
  });
  map.addLayer({
    id: CHECKPOINTS_CODE_LAYER,
    type: "symbol",
    source: CHECKPOINTS_SOURCE,
    layout: {
      "text-field": ["get", "riskCode"],
      "text-font": ["Noto Sans Bold"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 4, 7, 10, 9],
      "text-allow-overlap": false,
      "text-ignore-placement": false,
      "text-anchor": "center",
    },
    paint: {
      "text-color": ["match", ["get", "risk"], "moderate", "#0f172a", "#ffffff"],
      "text-opacity": ["case", IS_SELECTED, 1, 0],
    },
  });
}

function addEndpointLayers(map: MapLibreMap): void {
  map.addLayer({
    id: ENDPOINTS_LAYER,
    type: "circle",
    source: ENDPOINTS_SOURCE,
    paint: {
      "circle-radius": 5.5,
      "circle-color": "#0f172a",
      "circle-stroke-color": "#ffffff",
      "circle-stroke-width": 2,
    },
  });
  map.addLayer({
    id: ENDPOINTS_LABEL_LAYER,
    type: "symbol",
    source: ENDPOINTS_SOURCE,
    layout: {
      "text-field": ["get", "label"],
      "text-font": ["Noto Sans Bold"],
      "text-size": 11,
      "text-offset": [0, 1.1],
      "text-anchor": "top",
      "text-allow-overlap": true,
    },
    paint: {
      "text-color": "#0f172a",
      "text-halo-color": "#ffffff",
      "text-halo-width": 2.5,
    },
  });
}
