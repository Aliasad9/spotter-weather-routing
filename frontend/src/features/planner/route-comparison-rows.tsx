import type { ReactNode } from "react";
import {
  formatArrivalCompact,
  formatDuration,
  formatMiles,
  formatTimeZoneShort,
} from "../../domain/format";
import { RISK_META, type RiskLevel } from "../../domain/risk";
import type { RoutePlan, TripPlan } from "./planner-types";

export interface MetricRow {
  label: string;
  value: (route: RoutePlan, plan: TripPlan) => ReactNode;
  note?: (plan: TripPlan) => string;
  tone?: (route: RoutePlan) => string;
}

export const BASE_CELL =
  "border-t border-slate-100 px-0.5 py-2 text-center text-xs leading-4 tabular-nums";

function arrivalZoneLabel(plan: TripPlan): string {
  const zones = new Set(
    plan.routes
      .map((route) =>
        formatTimeZoneShort(
          plan.departure.timezone,
          new Date(route.summary.arrival_utc),
        ),
      )
      .filter((zone) => zone.length > 0),
  );
  if (zones.size === 1) {
    return [...zones][0];
  }
  return "origin time";
}

function nonzeroTone(level: RiskLevel, getValue: (route: RoutePlan) => number) {
  return (route: RoutePlan) =>
    getValue(route) > 0.05
      ? `font-semibold ${RISK_META[level].textClass}`
      : "text-slate-700";
}

export const METRIC_ROWS: MetricRow[] = [
  {
    label: "No Travel",
    value: (route) => formatMiles(route.summary.no_travel_miles),
    tone: nonzeroTone("no_travel", (route) => route.summary.no_travel_miles),
  },
  {
    label: "Severe",
    value: (route) => formatMiles(route.summary.severe_miles),
    tone: nonzeroTone("severe", (route) => route.summary.severe_miles),
  },
  {
    label: "High",
    value: (route) => formatMiles(route.summary.high_miles),
    tone: nonzeroTone("high", (route) => route.summary.high_miles),
  },
  {
    label: "Avg risk",
    value: (route) => route.summary.avg_risk.toFixed(2),
  },
  {
    label: "Travel time",
    value: (route) => formatDuration(route.summary.duration_min),
  },
  {
    label: "Distance",
    value: (route) => formatMiles(route.summary.distance_mi),
  },
  {
    label: "Arrives",
    note: arrivalZoneLabel,
    value: (route, plan) => (
      <span className="whitespace-nowrap text-[11px] leading-4">
        {formatArrivalCompact(route.summary.arrival_utc, plan.departure.timezone)}
      </span>
    ),
  },
];
