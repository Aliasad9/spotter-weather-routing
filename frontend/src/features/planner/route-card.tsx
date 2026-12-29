import {
  formatArrival,
  formatDuration,
  formatMiles,
} from "../../domain/format";
import type { RoutePlan } from "./planner-types";
import { RiskBar } from "./risk-bar";

interface RouteCardProps {
  route: RoutePlan;
  selected: boolean;
  timeZone: string;
  reasons: string[];
  onSelect: () => void;
}

interface MetricProps {
  label: string;
  value: string;
  tone: "neutral" | "warning" | "danger" | "critical";
}

function Metric({ label, value, tone }: MetricProps) {
  const valueClass =
    tone === "critical"
      ? "text-purple-900"
      : tone === "danger"
        ? "text-red-700"
        : tone === "warning"
          ? "text-orange-700"
          : "text-slate-700";

  return (
    <div className="rounded-lg bg-slate-50 px-2 py-1.5">
      <dt className="text-[10px] font-medium uppercase tracking-[0.08em] text-slate-400">
        {label}
      </dt>
      <dd className={`mt-0.5 text-xs font-semibold tabular-nums ${valueClass}`}>
        {value}
      </dd>
    </div>
  );
}

export function RouteCard({
  route,
  selected,
  timeZone,
  reasons,
  onSelect,
}: RouteCardProps) {
  const summary = route.summary;
  const summaryClass = selected
    ? "border-teal-500 bg-white ring-2 ring-teal-600/15"
    : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-md";

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`block w-full rounded-2xl border p-4 text-left shadow-xs transition ${summaryClass}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">
            {route.rank}
          </span>
          <span className="text-sm font-semibold text-slate-900">
            Option {route.rank}
          </span>
          {selected ? (
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-teal-700">
              On map
            </span>
          ) : null}
        </div>
        {route.recommended ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-teal-700 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-white">
            <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden="true">
              <path d="m12 2.8 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6L3.2 9.2l6.1-.9L12 2.8Z" />
            </svg>
            Recommended
          </span>
        ) : null}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-xl font-semibold tabular-nums tracking-tight text-slate-900">
            {formatDuration(summary.duration_min)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {formatMiles(summary.distance_mi)} · Arrives{" "}
            {formatArrival(summary.arrival_utc, timeZone)}
          </p>
        </div>
      </div>

      <div className="mt-3">
        <RiskBar summary={summary} />
      </div>

      <dl className="mt-3 grid grid-cols-4 gap-1.5">
        <Metric
          label="No Travel"
          value={formatMiles(summary.no_travel_miles)}
          tone={summary.no_travel_miles > 0 ? "critical" : "neutral"}
        />
        <Metric
          label="Severe"
          value={formatMiles(summary.severe_miles)}
          tone={summary.severe_miles > 0 ? "danger" : "neutral"}
        />
        <Metric
          label="High"
          value={formatMiles(summary.high_miles)}
          tone={summary.high_miles > 0 ? "warning" : "neutral"}
        />
        <Metric label="Avg risk" value={summary.avg_risk.toFixed(2)} tone="neutral" />
      </dl>

      {route.recommended && reasons.length > 0 ? (
        <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3">
          {reasons.map((reason) => (
            <li key={reason} className="flex items-start gap-1.5 text-[11px] leading-4 text-slate-600">
              <svg
                className="mt-0.5 h-3 w-3 shrink-0 text-teal-700"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                aria-hidden="true"
              >
                <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>{reason}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </button>
  );
}
