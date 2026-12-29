import { RiskBadge } from "../../components/risk-badge";
import { formatArrival, formatMiles, formatWeatherValue } from "../../domain/format";
import { RISK_META } from "../../domain/risk";
import type { RoutePlan } from "./planner-types";

interface CheckpointEvidenceProps {
  route: RoutePlan;
  timeZone: string;
}

export function CheckpointEvidence({ route, timeZone }: CheckpointEvidenceProps) {
  return (
    <details className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600">
        <span>Checkpoint evidence for Option {route.rank}</span>
        <span className="text-xs font-medium text-slate-600">
          {route.checkpoints.length} checkpoints
        </span>
      </summary>
      <ol className="max-h-72 space-y-2 overflow-y-auto border-t border-slate-100 p-3">
        {route.checkpoints.map((checkpoint) => {
          const risk = checkpoint.risk;
          const windLabel = RISK_META[risk.wind_adjusted].label;
          const windNote =
            risk.wind_adjusted !== risk.wind
              ? ` (load-adjusted; base ${RISK_META[risk.wind].label})`
              : "";
          return (
            <li
              key={checkpoint.index}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-slate-900">
                  {checkpoint.index === 0
                    ? "Origin departure"
                    : `Checkpoint ${checkpoint.index} · Mile ${formatMiles(checkpoint.distance_mi)}`}
                </p>
                <RiskBadge level={risk.overall} />
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                ETA {formatArrival(checkpoint.eta_utc, timeZone)}
                {checkpoint.segment_miles > 0
                  ? ` · covers previous ${formatMiles(checkpoint.segment_miles)}`
                  : " · starting checkpoint"}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-700">
                Wind {formatWeatherValue(checkpoint.weather.wind_mph, 1)} mph —{" "}
                {windLabel}
                {windNote} · Rain {formatWeatherValue(checkpoint.weather.rain_in_hr, 2)}{" "}
                in/hr — {RISK_META[risk.rain].label} · Snowfall{" "}
                {formatWeatherValue(checkpoint.weather.snow_in_hr, 2)} in/hr —{" "}
                {RISK_META[risk.snow].label}
              </p>
              {risk.load_rule ? (
                <p className="mt-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs leading-5 text-amber-950">
                  Load rule applied: {risk.load_rule}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </details>
  );
}
