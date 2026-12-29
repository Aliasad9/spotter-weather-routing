import type { RiskScore } from "../../domain/risk";
import type { Corridor, GridSpec } from "../planner/planner-types";

export interface HeatmapCell {
  row: number;
  col: number;
  risk: RiskScore[];
}

export interface HeatmapResult {
  grid: GridSpec;
  hours: string[];
  cells: HeatmapCell[];
}

export interface HeatmapRequestPayload {
  corridor: Corridor;
  departure_utc: string;
  load_lb: number;
}
