import type { RiskLevel } from "../../domain/risk";

export interface CoordinatePoint {
  lat: number;
  lon: number;
}

export interface Place extends CoordinatePoint {
  label: string;
  timezone?: string | null;
}

export interface GeocodeResult extends Place {
  layer: string;
  timezone: string | null;
}

export type IntervalMiles = 10 | 25 | 50;

export interface PlanRequestPayload {
  origin: Place;
  destination: Place;
  departure_local: string | null;
  load_lb: number;
  interval_mi: IntervalMiles;
}

export interface DepartureInfo {
  local: string;
  utc: string;
  timezone: string;
}

export interface WeatherValues {
  wind_mph: number;
  rain_in_hr: number;
  snow_in_hr: number;
}

export interface CheckpointRisk {
  wind: RiskLevel;
  wind_adjusted: RiskLevel;
  rain: RiskLevel;
  snow: RiskLevel;
  overall: RiskLevel;
  load_rule: string | null;
}

export interface Checkpoint {
  index: number;
  lat: number;
  lon: number;
  distance_mi: number;
  segment_miles: number;
  eta_utc: string;
  weather: WeatherValues;
  risk: CheckpointRisk;
}

export interface RouteSummary {
  distance_mi: number;
  duration_min: number;
  arrival_utc: string;
  no_travel_miles: number;
  severe_miles: number;
  high_miles: number;
  moderate_miles: number;
  low_miles: number;
  avg_risk: number;
}

export interface GeoJsonLineString {
  type: "LineString";
  coordinates: [number, number][];
}

export interface RoutePlan {
  id: string;
  rank: number;
  recommended: boolean;
  geometry: GeoJsonLineString;
  checkpoints: Checkpoint[];
  summary: RouteSummary;
}

export interface Recommendation {
  route_id: string;
  reasons: string[];
  warning: string | null;
}

export interface GridSpec {
  west: number;
  east: number;
  south: number;
  north: number;
  rows: number;
  cols: number;
  buffer_miles: number;
}

export interface CorridorCell {
  row: number;
  col: number;
  lat: number;
  lon: number;
}

export interface Corridor {
  grid: GridSpec;
  cells: CorridorCell[];
}

export interface TripPlan {
  origin: Place;
  destination: Place;
  departure: DepartureInfo;
  load_lb: number;
  interval_mi: IntervalMiles;
  routes: RoutePlan[];
  recommendation: Recommendation;
  corridor: Corridor;
}
