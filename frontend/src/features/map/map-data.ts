import type { FeatureCollection, LineString, Point } from "geojson";
import { formatDuration, formatMiles } from "../../domain/format";
import { RISK_META, type RiskLevel } from "../../domain/risk";
import type { TripPlan } from "../planner/planner-types";

interface RouteFeatureProps {
  routeId: string;
  recommended: boolean;
  label: string;
}

interface CheckpointFeatureProps {
  routeId: string;
  checkpointIndex: number;
  risk: RiskLevel;
  riskCode: string;
}

interface EndpointFeatureProps {
  role: "origin" | "destination";
  label: string;
}

export function checkpointFeatureId(
  routeIndex: number,
  checkpointIndex: number,
): number {
  return routeIndex * 1_000_000 + checkpointIndex;
}

export function buildRoutesData(
  plan: TripPlan,
): FeatureCollection<LineString, RouteFeatureProps> {
  return {
    type: "FeatureCollection",
    features: plan.routes.map((route, routeIndex) => ({
      type: "Feature",
      id: routeIndex,
      properties: {
        routeId: route.id,
        recommended: route.recommended,
        label: `Option ${route.rank} · ${formatDuration(route.summary.duration_min)} · ${formatMiles(route.summary.distance_mi)}`,
      },
      geometry: route.geometry,
    })),
  };
}

export function buildCheckpointsData(
  plan: TripPlan,
): FeatureCollection<Point, CheckpointFeatureProps> {
  const features: FeatureCollection<Point, CheckpointFeatureProps>["features"] = [];

  for (const [routeIndex, route] of plan.routes.entries()) {
    for (const checkpoint of route.checkpoints) {
      features.push({
        type: "Feature",
        id: checkpointFeatureId(routeIndex, checkpoint.index),
        properties: {
          routeId: route.id,
          checkpointIndex: checkpoint.index,
          risk: checkpoint.risk.overall,
          riskCode: RISK_META[checkpoint.risk.overall].code,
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

export function buildEndpointsData(
  plan: TripPlan,
): FeatureCollection<Point, EndpointFeatureProps> {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { role: "origin", label: "Origin" },
        geometry: {
          type: "Point",
          coordinates: [plan.origin.lon, plan.origin.lat],
        },
      },
      {
        type: "Feature",
        properties: { role: "destination", label: "Destination" },
        geometry: {
          type: "Point",
          coordinates: [plan.destination.lon, plan.destination.lat],
        },
      },
    ],
  };
}

export function emptyFeatureCollection(): FeatureCollection {
  return { type: "FeatureCollection", features: [] };
}
