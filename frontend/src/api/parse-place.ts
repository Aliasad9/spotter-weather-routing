import type { GeocodeResult } from "../features/planner/planner-types";
import {
  asArray,
  asNullableString,
  asNumber,
  asRecord,
  asString,
} from "./parse-shared";

export function parseGeocodeResults(value: unknown): GeocodeResult[] {
  const root = asRecord(value, "response");
  const results = asArray(root.results, "results");

  return results.map((item, index) => {
    const field = `results[${index}]`;
    const record = asRecord(item, field);
    return {
      label: asString(record.label, `${field}.label`),
      lat: asNumber(record.lat, `${field}.lat`),
      lon: asNumber(record.lon, `${field}.lon`),
      layer: asString(record.layer, `${field}.layer`),
      timezone: asNullableString(record.timezone, `${field}.timezone`),
    };
  });
}
