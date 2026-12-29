import { formatLocalDateLimit, localDateTimeValue } from "./format";

export const MAX_DEPARTURE_AHEAD_DAYS = 13;
const DAY_MS = 86_400_000;

export interface DepartureWindow {
  minLocal: string;
  maxLocal: string;
  maxDateLabel: string;
}

export function departureWindow(now: Date, timeZone: string): DepartureWindow {
  const max = new Date(now.getTime() + MAX_DEPARTURE_AHEAD_DAYS * DAY_MS);
  return {
    minLocal: localDateTimeValue(now, timeZone),
    maxLocal: localDateTimeValue(max, timeZone),
    maxDateLabel: formatLocalDateLimit(max, timeZone),
  };
}

export function splitDepartureLocal(value: string): {
  date: string;
  time: string;
} {
  const [datePart = "", timePart = ""] = value.split("T");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : "";
  const time = /^\d{2}:\d{2}$/.test(timePart) ? timePart : "";
  return { date, time };
}

export function combineDepartureLocal(date: string, time: string): string {
  if (!date && !time) {
    return "";
  }
  return `${date}T${time}`;
}

export function validateDepartureLocal(
  departureLocal: string,
  timeZone: string,
  now: Date,
): string | null {
  const trimmed = departureLocal.trim();
  if (!trimmed) {
    return null;
  }
  const hasDate = /^\d{4}-\d{2}-\d{2}/.test(trimmed);
  const hasTime = /T\d{2}:\d{2}/.test(trimmed);
  if (hasDate !== hasTime) {
    return "Choose both a date and a time, or leave both blank.";
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(trimmed);
  if (!match) {
    return "Enter a valid departure date and time.";
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const asUtc = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const isRealDate =
    asUtc.getUTCFullYear() === year &&
    asUtc.getUTCMonth() === month - 1 &&
    asUtc.getUTCDate() === day &&
    asUtc.getUTCHours() === hour &&
    asUtc.getUTCMinutes() === minute;
  if (!isRealDate) {
    return "Enter a valid departure date and time.";
  }

  const value = trimmed.slice(0, 16);
  const window = departureWindow(now, timeZone);
  if (value < window.minLocal) {
    return "Departure must be in the future.";
  }
  if (value > window.maxLocal) {
    return `Departure must fit the 16-day forecast window with the trip and 48-hour heatmap (latest ${window.maxDateLabel}, origin time).`;
  }
  return null;
}
