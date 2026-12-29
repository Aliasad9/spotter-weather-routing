import type {
  Checkpoint,
  CheckpointRisk,
  CoordinatePoint,
  DepartureInfo,
  GeoJsonLineString,
  IntervalMiles,
  Place,
  Recommendation,
  RoutePlan,
  RouteSummary,
  TripPlan,
  WeatherValues,
} from "../features/planner/planner-types";
import {
  ResponseShapeError,
  asArray,
  asBoolean,
  asNullableString,
  asNumber,
  asRecord,
  asRiskLevel,
  asString,
} from "./parse-shared";

export function parseTripPlan(value: unknown): TripPlan {
  const root = asRecord(value, "response");
  const departure = asRecord(root.departure, "departure");
  const recommendation = asRecord(root.recommendation, "recommendation");
  const routes = asArray(root.routes, "routes").map((item, index) =>
    parseRoute(item, `routes[${index}]`),
  );
  const corridorPoints = asArray(root.corridor_points, "corridor_points").map(
    (item, index) => parseCoordinatePoint(item, `corridor_points[${index}]`),
  );

  return {
    origin: parsePlace(root.origin, "origin"),
    destination: parsePlace(root.destination, "destination"),
    departure: parseDeparture(departure),
    load_lb: asNumber(root.load_lb, "load_lb"),
    interval_mi: parseInterval(root.interval_mi),
    routes,
    recommendation: parseRecommendation(recommendation),
    corridor_points: corridorPoints,
  };
}

function parsePlace(value: unknown, field: string): Place {
  const record = asRecord(value, field);
  return {
    label: asString(record.label, `${field}.label`),
    lat: asNumber(record.lat, `${field}.lat`),
    lon: asNumber(record.lon, `${field}.lon`),
  };
}

function parseCoordinatePoint(value: unknown, field: string): CoordinatePoint {
  const record = asRecord(value, field);
  return {
    lat: asNumber(record.lat, `${field}.lat`),
    lon: asNumber(record.lon, `${field}.lon`),
  };
}

function parseDeparture(record: Record<string, unknown>): DepartureInfo {
  return {
    local: asString(record.local, "departure.local"),
    utc: asString(record.utc, "departure.utc"),
    timezone: asString(record.timezone, "departure.timezone"),
  };
}

function parseInterval(value: unknown): IntervalMiles {
  const interval = asNumber(value, "interval_mi");
  if (interval !== 10 && interval !== 25 && interval !== 50) {
    throw new ResponseShapeError("interval_mi must be 10, 25, or 50.");
  }
  return interval;
}

function parseRecommendation(record: Record<string, unknown>): Recommendation {
  return {
    route_id: asString(record.route_id, "recommendation.route_id"),
    reasons: asArray(record.reasons, "recommendation.reasons").map((reason, index) =>
      asString(reason, `recommendation.reasons[${index}]`),
    ),
    warning: asNullableString(record.warning, "recommendation.warning"),
  };
}

function parseRoute(value: unknown, field: string): RoutePlan {
  const record = asRecord(value, field);
  const geometry = asRecord(record.geometry, `${field}.geometry`);
  if (geometry.type !== "LineString") {
    throw new ResponseShapeError(`${field}.geometry must be a LineString.`);
  }

  return {
    id: asString(record.id, `${field}.id`),
    rank: asNumber(record.rank, `${field}.rank`),
    recommended: asBoolean(record.recommended, `${field}.recommended`),
    geometry: parseGeometry(geometry, `${field}.geometry`),
    checkpoints: asArray(record.checkpoints, `${field}.checkpoints`).map(
      (item, index) => parseCheckpoint(item, `${field}.checkpoints[${index}]`),
    ),
    summary: parseSummary(asRecord(record.summary, `${field}.summary`), field),
  };
}

function parseGeometry(
  record: Record<string, unknown>,
  field: string,
): GeoJsonLineString {
  const coordinates = asArray(record.coordinates, `${field}.coordinates`).map(
    (point, index) => {
      const pair = asArray(point, `${field}.coordinates[${index}]`);
      if (pair.length < 2) {
        throw new ResponseShapeError(
          `${field}.coordinates[${index}] must hold [lon, lat].`,
        );
      }
      return [
        asNumber(pair[0], `${field}.coordinates[${index}][0]`),
        asNumber(pair[1], `${field}.coordinates[${index}][1]`),
      ] as [number, number];
    },
  );

  return { type: "LineString", coordinates };
}

function parseCheckpoint(value: unknown, field: string): Checkpoint {
  const record = asRecord(value, field);
  const weather = asRecord(record.weather, `${field}.weather`);
  const risk = asRecord(record.risk, `${field}.risk`);

  return {
    index: asNumber(record.index, `${field}.index`),
    lat: asNumber(record.lat, `${field}.lat`),
    lon: asNumber(record.lon, `${field}.lon`),
    distance_mi: asNumber(record.distance_mi, `${field}.distance_mi`),
    segment_miles: asNumber(record.segment_miles, `${field}.segment_miles`),
    eta_utc: asString(record.eta_utc, `${field}.eta_utc`),
    weather: parseWeather(weather, field),
    risk: parseRisk(risk, field),
  };
}

function parseWeather(
  record: Record<string, unknown>,
  field: string,
): WeatherValues {
  return {
    wind_mph: asNumber(record.wind_mph, `${field}.weather.wind_mph`),
    rain_in_hr: asNumber(record.rain_in_hr, `${field}.weather.rain_in_hr`),
    snow_in_hr: asNumber(record.snow_in_hr, `${field}.weather.snow_in_hr`),
  };
}

function parseRisk(
  record: Record<string, unknown>,
  field: string,
): CheckpointRisk {
  const risk: CheckpointRisk = {
    wind: asRiskLevel(record.wind, `${field}.risk.wind`),
    wind_adjusted: asRiskLevel(record.wind_adjusted, `${field}.risk.wind_adjusted`),
    rain: asRiskLevel(record.rain, `${field}.risk.rain`),
    snow: asRiskLevel(record.snow, `${field}.risk.snow`),
    overall: asRiskLevel(record.overall, `${field}.risk.overall`),
    load_rule: asNullableString(record.load_rule, `${field}.risk.load_rule`),
  };
  return risk;
}

function parseSummary(record: Record<string, unknown>, field: string): RouteSummary {
  return {
    distance_mi: asNumber(record.distance_mi, `${field}.summary.distance_mi`),
    duration_min: asNumber(record.duration_min, `${field}.summary.duration_min`),
    arrival_utc: asString(record.arrival_utc, `${field}.summary.arrival_utc`),
    no_travel_miles: asNumber(record.no_travel_miles, `${field}.summary.no_travel_miles`),
    severe_miles: asNumber(record.severe_miles, `${field}.summary.severe_miles`),
    high_miles: asNumber(record.high_miles, `${field}.summary.high_miles`),
    moderate_miles: asNumber(record.moderate_miles, `${field}.summary.moderate_miles`),
    low_miles: asNumber(record.low_miles, `${field}.summary.low_miles`),
    avg_risk: asNumber(record.avg_risk, `${field}.summary.avg_risk`),
  };
}
