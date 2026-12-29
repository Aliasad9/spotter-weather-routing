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
  return `${loadLb.toLocaleString("en-US", { maximumFractionDigits: 0 })} lb`;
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
  });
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

export function formatWeatherValue(value: number, fractionDigits: number): string {
  return value.toFixed(fractionDigits);
}
