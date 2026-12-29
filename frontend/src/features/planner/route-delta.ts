import { formatDuration, formatMiles } from "../../domain/format";
import type { RoutePlan } from "./planner-types";

export function routeDelta(route: RoutePlan, recommended: RoutePlan): string[] {
  if (route.id === recommended.id) {
    return [];
  }
  const items: string[] = [];
  const a = route.summary;
  const b = recommended.summary;

  const noTravel = a.no_travel_miles - b.no_travel_miles;
  if (Math.abs(noTravel) >= 0.05) {
    items.push(`${noTravel > 0 ? "+" : ""}${formatMiles(noTravel)} No-Travel`);
  }
  const severe = a.severe_miles - b.severe_miles;
  if (Math.abs(severe) >= 0.05) {
    items.push(`${severe > 0 ? "+" : ""}${formatMiles(severe)} Severe`);
  }
  const high = a.high_miles - b.high_miles;
  if (Math.abs(high) >= 0.05) {
    items.push(`${high > 0 ? "+" : ""}${formatMiles(high)} High-risk`);
  }
  const avg = a.avg_risk - b.avg_risk;
  if (Math.abs(avg) >= 0.005) {
    items.push(`${avg > 0 ? "+" : ""}${avg.toFixed(2)} average risk`);
  }
  const duration = a.duration_min - b.duration_min;
  if (Math.abs(duration) >= 0.5) {
    items.push(
      `${formatDuration(Math.abs(duration))} ${duration < 0 ? "faster" : "slower"}`,
    );
  }

  return items.length > 0
    ? items
    : ["Same risk and travel time as the recommended route."];
}
