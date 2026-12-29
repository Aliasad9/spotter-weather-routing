import type { CanvasSource, Map as MapLibreMap } from "maplibre-gl";
import type { HeatmapRaster } from "./heatmap-raster";
import {
  HEATMAP_LAYER,
  HEATMAP_SOURCE,
  ROUTES_CASING_LAYER,
} from "./map-constants";
import { initializeVectorLayers } from "./map-vector-layers";

export {
  CHECKPOINTS_HIT_LAYER,
  CHECKPOINTS_SOURCE,
  ENDPOINTS_SOURCE,
  ROUTES_SOURCE,
} from "./map-constants";
export { setSourceData, updateSelectionState } from "./map-vector-layers";

export function initializeMapLayers(map: MapLibreMap): void {
  initializeVectorLayers(map);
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
