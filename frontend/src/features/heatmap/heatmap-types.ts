import type { RiskScore } from "../../domain/risk";
import type { CoordinatePoint } from "../planner/planner-types";

export interface HeatmapPoint {
  lat: number;
  lon: number;
  risk: RiskScore[];
}

export interface HeatmapResult {
  hours: string[];
  points: HeatmapPoint[];
}

export interface HeatmapRequestPayload {
  points: CoordinatePoint[];
  departure_utc: string;
  load_lb: number;
}
