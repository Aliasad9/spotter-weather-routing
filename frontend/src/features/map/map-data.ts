import type { FeatureCollection, LineString, Point } from "geojson";
import type { RiskLevel, RiskScore } from "../../domain/risk";
import type { HeatmapResult } from "../heatmap/heatmap-types";
import type { TripPlan } from "../planner/planner-types";

interface RouteFeatureProps {
  routeId: string;
  selected: boolean;
  recommended: boolean;
}

interface CheckpointFeatureProps {
  routeId: string;
  checkpointIndex: number;
  risk: RiskLevel;
  selected: boolean;
}

interface HeatmapFeatureProps {
  score: RiskScore;
}

export function buildRoutesData(
  plan: TripPlan,
  selectedRouteId: string | null,
): FeatureCollection<LineString, RouteFeatureProps> {
  return {
    type: "FeatureCollection",
    features: plan.routes.map((route) => ({
      type: "Feature",
      properties: {
        routeId: route.id,
        selected: route.id === selectedRouteId,
        recommended: route.recommended,
      },
      geometry: route.geometry,
    })),
  };
}

export function buildCheckpointsData(
  plan: TripPlan,
  selectedRouteId: string | null,
): FeatureCollection<Point, CheckpointFeatureProps> {
  const features: FeatureCollection<Point, CheckpointFeatureProps>["features"] = [];

  for (const route of plan.routes) {
    for (const checkpoint of route.checkpoints) {
      features.push({
        type: "Feature",
        properties: {
          routeId: route.id,
          checkpointIndex: checkpoint.index,
          risk: checkpoint.risk.overall,
          selected: route.id === selectedRouteId,
        },
        geometry: {
          type: "Point",
          coordinates: [checkpoint.lon, checkpoint.lat],
        },
      });
    }
  }

  return { type: "FeatureCollection", features };
}

export function buildHeatmapData(
  heatmap: HeatmapResult | null,
  hour: number,
): FeatureCollection<Point, HeatmapFeatureProps> {
  if (!heatmap || heatmap.points.length === 0) {
    return { type: "FeatureCollection", features: [] };
  }
  const safeHour = Math.max(0, Math.min(hour, heatmap.hours.length - 1));

  return {
    type: "FeatureCollection",
    features: heatmap.points.map((point) => ({
      type: "Feature",
      properties: { score: point.risk[safeHour] ?? 0 },
      geometry: { type: "Point", coordinates: [point.lon, point.lat] },
    })),
  };
}

export function emptyFeatureCollection(): FeatureCollection {
  return { type: "FeatureCollection", features: [] };
}
