import maplibregl, { type Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { HeatmapResult } from "../heatmap/heatmap-types";
import type { TripPlan } from "../planner/planner-types";
import {
  buildCheckpointsData,
  buildHeatmapData,
  buildRoutesData,
  emptyFeatureCollection,
} from "./map-data";
import { bindCheckpointPopups } from "./map-interactions";
import {
  CHECKPOINTS_SOURCE,
  HEATMAP_SOURCE,
  ROUTES_SOURCE,
  initializeMapLayers,
  setSourceData,
} from "./map-layers";

const MAP_STYLE = "https://tiles.openfreemap.org/styles/positron";
const INITIAL_CENTER: [number, number] = [-98.35, 39.5];

interface TripMapProps {
  plan: TripPlan | null;
  selectedRouteId: string | null;
  heatmap: HeatmapResult | null;
  selectedHour: number;
}

export function TripMap({
  plan,
  selectedRouteId,
  heatmap,
  selectedHour,
}: TripMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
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
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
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
    if (!ready || !map || !plan) {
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
        padding: { top: 64, bottom: 156, left: 48, right: 48 },
        maxZoom: 11,
        duration: 850,
      });
    }
  }, [plan, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) {
      return;
    }
    if (plan) {
      setSourceData(map, ROUTES_SOURCE, buildRoutesData(plan, selectedRouteId));
      setSourceData(
        map,
        CHECKPOINTS_SOURCE,
        buildCheckpointsData(plan, selectedRouteId),
      );
    } else {
      setSourceData(map, ROUTES_SOURCE, emptyFeatureCollection());
      setSourceData(map, CHECKPOINTS_SOURCE, emptyFeatureCollection());
    }
  }, [plan, ready, selectedRouteId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) {
      return;
    }
    setSourceData(map, HEATMAP_SOURCE, buildHeatmapData(heatmap, selectedHour));
  }, [heatmap, ready, selectedHour]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !plan) {
      return;
    }
    return bindCheckpointPopups(map, plan);
  }, [plan, ready, selectedRouteId]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 h-full w-full"
      aria-label="Map of route options, weather checkpoints, and corridor risk"
      role="region"
    />
  );
}
