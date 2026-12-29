import type {
  Corridor,
  CorridorCell,
  GridSpec,
} from "../features/planner/planner-types";
import {
  asArray,
  asInteger,
  asNumber,
  asRecord,
} from "./parse-shared";

export function parseGridSpec(value: unknown, field: string): GridSpec {
  const record = asRecord(value, field);
  return {
    west: asNumber(record.west, `${field}.west`),
    east: asNumber(record.east, `${field}.east`),
    south: asNumber(record.south, `${field}.south`),
    north: asNumber(record.north, `${field}.north`),
    rows: asInteger(record.rows, `${field}.rows`),
    cols: asInteger(record.cols, `${field}.cols`),
    buffer_miles: asNumber(record.buffer_miles, `${field}.buffer_miles`),
  };
}

export function parseCorridor(value: unknown, field: string): Corridor {
  const record = asRecord(value, field);
  const grid = parseGridSpec(record.grid, `${field}.grid`);
  const cells = asArray(record.cells, `${field}.cells`).map((item, index) =>
    parseCorridorCell(item, `${field}.cells[${index}]`),
  );
  return { grid, cells };
}

function parseCorridorCell(value: unknown, field: string): CorridorCell {
  const record = asRecord(value, field);
  return {
    row: asInteger(record.row, `${field}.row`),
    col: asInteger(record.col, `${field}.col`),
    lat: asNumber(record.lat, `${field}.lat`),
    lon: asNumber(record.lon, `${field}.lon`),
  };
}
