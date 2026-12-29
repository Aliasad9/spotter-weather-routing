import maplibregl, { type Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "../../domain/use-prefers-reduced-motion";
import type { HeatmapResult } from "../heatmap/heatmap-types";
import type { TripPlan } from "../planner/planner-types";
import { createHeatmapRaster, type HeatmapRaster } from "./heatmap-raster";
import {
  buildCheckpointsData,
  buildEndpointsData,
  buildRoutesData,
  emptyFeatureCollection,
} from "./map-data";
import { bindCheckpointPopups } from "./map-interactions";
import {
  CHECKPOINTS_SOURCE,
  ENDPOINTS_SOURCE,
  ROUTES_SOURCE,
  attachHeatmapRaster,
  initializeMapLayers,
  refreshHeatmapRaster,
  removeHeatmapRaster,
  setSourceData,
  updateSelectionState,
} from "./map-layers";

const MAP_STYLE = "https://tiles.openfreemap.org/styles/positron";
const INITIAL_CENTER: [number, number] = [-98.35, 39.5];

interface TripMapProps {
  plan: TripPlan | null;
  selectedRouteId: string | null;
  heatmap: HeatmapResult | null;
  selectedHour: number;
  bottomPadding: number;
}

export function TripMap({
  plan,
  selectedRouteId,
  heatmap,
  selectedHour,
  bottomPadding,
}: TripMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const rasterRef = useRef<HeatmapRaster | null>(null);
  const selectedHourRef = useRef(selectedHour);
  selectedHourRef.current = selectedHour;
  const prefersReducedMotion = usePrefersReducedMotion();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const map = new maplibregl.Map({
      container,
      style: MAP_STYLE,
      center: INITIAL_CENTER,
      zoom: 3.6,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "top-left");
    map.on("load", () => {
      initializeMapLayers(map);
      setReady(true);
    });

    const observer = new ResizeObserver(() => map.resize());
    observer.observe(container);
    mapRef.current = map;

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) {
      return;
    }
    if (!plan) {
      map.easeTo({
        center: INITIAL_CENTER,
        zoom: 3.6,
        duration: prefersReducedMotion ? 0 : 600,
      });
      return;
    }
    const bounds = new maplibregl.LngLatBounds();
    let hasCoordinates = false;
    for (const route of plan.routes) {
      for (const coordinate of route.geometry.coordinates) {
        bounds.extend(coordinate);
        hasCoordinates = true;
      }
    }
    if (hasCoordinates) {
      map.fitBounds(bounds, {
        padding: { top: 56, bottom: bottomPadding, left: 48, right: 48 },
        maxZoom: 11,
        duration: prefersReducedMotion ? 0 : 450,
      });
    }
  }, [bottomPadding, plan, prefersReducedMotion, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) {
      return;
    }
    if (plan) {
      setSourceData(map, ROUTES_SOURCE, buildRoutesData(plan));
      setSourceData(map, CHECKPOINTS_SOURCE, buildCheckpointsData(plan));
      setSourceData(map, ENDPOINTS_SOURCE, buildEndpointsData(plan));
    } else {
      setSourceData(map, ROUTES_SOURCE, emptyFeatureCollection());
      setSourceData(map, CHECKPOINTS_SOURCE, emptyFeatureCollection());
      setSourceData(map, ENDPOINTS_SOURCE, emptyFeatureCollection());
    }
  }, [plan, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !plan) {
      return;
    }
    updateSelectionState(map, plan, selectedRouteId);
  }, [plan, ready, selectedRouteId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) {
      return;
    }
    if (!plan || !heatmap) {
      removeHeatmapRaster(map);
      rasterRef.current = null;
      return;
    }
    const raster = createHeatmapRaster(
      plan.routes.map((route) => route.geometry.coordinates),
      heatmap,
    );
    if (!raster) {
      removeHeatmapRaster(map);
      rasterRef.current = null;
      return;
    }
    raster.renderHour(selectedHourRef.current);
    rasterRef.current = raster;
    attachHeatmapRaster(map, raster);

    return () => {
      removeHeatmapRaster(map);
      if (rasterRef.current === raster) {
        rasterRef.current = null;
      }
    };
  }, [heatmap, plan, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !rasterRef.current) {
      return;
    }
    rasterRef.current.renderHour(selectedHour);
    refreshHeatmapRaster(map);
  }, [ready, selectedHour]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !plan) {
      return;
    }
    return bindCheckpointPopups(map, plan);
  }, [plan, ready]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 h-full w-full"
      aria-label="Map of route options, weather checkpoints, and corridor risk"
      role="region"
    />
  );
}
