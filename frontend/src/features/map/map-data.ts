import type { FeatureCollection, LineString, Point } from "geojson";
import { RISK_META, type RiskLevel } from "../../domain/risk";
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
  riskCode: string;
  selected: boolean;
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
          riskCode: RISK_META[checkpoint.risk.overall].code,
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

export function emptyFeatureCollection(): FeatureCollection {
  return { type: "FeatureCollection", features: [] };
}
