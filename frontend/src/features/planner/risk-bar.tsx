import { formatMiles } from "../../domain/format";
import { RISK_LEVELS, RISK_META, type RiskLevel } from "../../domain/risk";
import type { RouteSummary } from "./planner-types";

type RiskMilesKey =
  | "low_miles"
  | "moderate_miles"
  | "high_miles"
  | "severe_miles"
  | "no_travel_miles";

const MILES_KEYS: Record<RiskLevel, RiskMilesKey> = {
  low: "low_miles",
  moderate: "moderate_miles",
  high: "high_miles",
  severe: "severe_miles",
  no_travel: "no_travel_miles",
};

interface RiskBarProps {
  summary: RouteSummary;
}

export function RiskBar({ summary }: RiskBarProps) {
  const segments = RISK_LEVELS.map((level) => ({
    level,
    meta: RISK_META[level],
    miles: summary[MILES_KEYS[level]],
  }));
  const totalMiles = segments.reduce((total, segment) => total + segment.miles, 0);
  const description = segments
    .filter((segment) => segment.miles > 0.05)
    .map((segment) => `${segment.meta.label}: ${formatMiles(segment.miles)}`)
    .join(", ");

  if (totalMiles <= 0) {
    return <div className="h-2 rounded-full bg-slate-100" aria-hidden="true" />;
  }

  return (
    <div
      className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100"
      role="img"
      aria-label={`Risk breakdown along route — ${description}`}
    >
      {segments.map((segment, index) =>
        segment.miles > 0 ? (
          <div
            key={segment.level}
            title={`${segment.meta.code} · ${segment.meta.label}: ${formatMiles(segment.miles)}`}
            style={{
              width: `${(segment.miles / totalMiles) * 100}%`,
              backgroundColor: segment.meta.hex,
              borderLeft: index > 0 ? "1px solid rgba(255,255,255,0.75)" : undefined,
            }}
          />
        ) : null,
      )}
    </div>
  );
}
