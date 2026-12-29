const LAYER_LABELS: Record<string, string> = {
  locality: "City",
  localadmin: "Local area",
  localadmin_area: "Local area",
  county: "County",
  region: "Region",
  macroregion: "Region",
  neighbourhood: "Neighborhood",
  neighborhood: "Neighborhood",
  address: "Address",
  street: "Street",
  venue: "Place",
  postalcode: "Postal code",
  borough: "Borough",
  country: "Country",
  continent: "Continent",
};

export function formatDuration(minutes: number): string {
  const totalMinutes = Math.max(1, Math.round(minutes));
  const hours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;
  if (hours === 0) {
    return `${remainingMinutes}m`;
  }
  return `${hours}h ${String(remainingMinutes).padStart(2, "0")}m`;
}

export function formatMiles(miles: number): string {
  if (Math.abs(miles - Math.round(miles)) < 0.05) {
    return `${Math.round(miles).toLocaleString("en-US")} mi`;
  }
  return `${miles.toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} mi`;
}

export function formatLoadPounds(loadLb: number): string {
  return `${loadLb.toLocaleString("en-US", { maximumFractionDigits: 1 })} lb`;
}

function formatPlaceLayer(layer: string): string {
  if (!layer.trim()) {
    return "";
  }
  return LAYER_LABELS[layer.toLowerCase()] ?? layer.replaceAll("_", " ");
}

export function formatPlaceSubtitle(layer: string, timezone: string | null): string {
  const layerLabel = formatPlaceLayer(layer);
  const zone = timezone ? formatTimeZoneShort(timezone) : "";
  return [layerLabel, zone].filter((item) => item.length > 0).join(" · ");
}

function formatZoned(
  iso: string,
  timeZone: string,
  options: Intl.DateTimeFormatOptions,
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  try {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", options).format(date);
  }
}

export function formatArrival(iso: string, timeZone: string): string {
  return formatZoned(iso, timeZone, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function formatArrivalParts(
  iso: string,
  timeZone: string,
): { date: string; time: string } {
  return {
    date: formatZoned(iso, timeZone, { month: "short", day: "numeric" }),
    time: formatZoned(iso, timeZone, {
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }),
  };
}

export function formatLoadInput(value: string): string {
  const normalized = value.replaceAll(",", "").trim();
  if (normalized === "") {
    return "";
  }
  const numeric = Number(normalized);
  if (!Number.isFinite(numeric)) {
    return value;
  }
  return numeric.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function formatHeatmapTimestamp(iso: string, timeZone: string): string {
  return formatZoned(iso, timeZone, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function formatDeparture(iso: string, timeZone: string): string {
  return formatZoned(iso, timeZone, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

function timeZonePart(
  timeZone: string,
  at: Date,
  style: "short" | "long",
): string {
  try {
    return (
      new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: style })
        .formatToParts(at)
        .find((part) => part.type === "timeZoneName")?.value ?? ""
    );
  } catch {
    return "";
  }
}

export function formatTimeZoneShort(timeZone: string, at: Date = new Date()): string {
  return timeZonePart(timeZone, at, "short");
}

export function formatTimeZoneLabel(timeZone: string, at: Date = new Date()): string {
  const long = timeZonePart(timeZone, at, "long");
  const short = timeZonePart(timeZone, at, "short");
  if (!long) {
    return timeZone;
  }
  if (!short || short === long) {
    return long;
  }
  return `${long} (${short})`;
}

export function localDateTimeValue(date: Date, timeZone: string): string {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    parts[part.type] = part.value;
  }
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function formatLocalDateLimit(date: Date, timeZone: string): string {
  return formatZoned(date.toISOString(), timeZone, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatWeatherValue(value: number, fractionDigits: number): string {
  return value.toFixed(fractionDigits);
}
