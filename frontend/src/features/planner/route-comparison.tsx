import { formatArrival, formatDuration, formatMiles } from "../../domain/format";
import { RISK_META, type RiskLevel } from "../../domain/risk";
import type { RoutePlan, TripPlan } from "./planner-types";

interface RouteComparisonProps {
  plan: TripPlan;
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
}

interface MetricRow {
  label: string;
  value: (route: RoutePlan, plan: TripPlan) => string;
  tone?: (route: RoutePlan) => string;
}

const BASE_CELL = "border-t border-slate-100 px-1 py-1.5 text-center text-xs leading-4 tabular-nums";

function nonzeroTone(level: RiskLevel, getValue: (route: RoutePlan) => number) {
  return (route: RoutePlan) =>
    getValue(route) > 0.05
      ? `font-semibold ${RISK_META[level].textClass}`
      : "text-slate-700";
}

const METRIC_ROWS: MetricRow[] = [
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
    label: "Avg risk / 4",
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
    value: (route, plan) =>
      formatArrival(route.summary.arrival_utc, plan.departure.timezone),
  },
];

export function RouteComparison({
  plan,
  selectedRouteId,
  onSelectRoute,
}: RouteComparisonProps) {
  const routes = plan.routes;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <table className="w-full table-fixed border-collapse text-left">
        <caption className="sr-only">
          Comparison of ranked route options by risk and travel time
        </caption>
        <thead>
          <tr>
            <th scope="col" className="w-[84px] px-2 py-2 text-xs font-semibold text-slate-600">
              Criteria
            </th>
            {routes.map((route) => {
              const selected = route.id === selectedRouteId;
              return (
                <th key={route.id} scope="col" className="px-1 py-2 align-bottom">
                  <button
                    type="button"
                    onClick={() => onSelectRoute(route.id)}
                    aria-pressed={selected}
                    aria-label={`Show Option ${route.rank} on map${
                      route.recommended ? ", recommended" : ""
                    }`}
                    className={`flex min-h-11 w-full flex-col items-center gap-1 rounded-xl border px-1 py-2 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1 ${
                      selected
                        ? "border-teal-600 bg-teal-50"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <span className="flex items-center gap-1 text-xs font-semibold text-slate-900">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                        {route.rank}
                      </span>
                      Option {route.rank}
                    </span>
                    {route.recommended ? (
                      <span className="rounded-full bg-teal-700 px-2 py-0.5 text-xs font-semibold text-white">
                        Recommended
                      </span>
                    ) : null}
                    {selected ? (
                      <span className="text-xs font-semibold text-teal-800">
                        On map
                      </span>
                    ) : null}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {METRIC_ROWS.map((row) => (
            <tr key={row.label}>
              <th
                scope="row"
                className="border-t border-slate-100 py-1.5 pl-2 pr-1 text-left text-xs font-medium leading-4 text-slate-600"
              >
                {row.label}
              </th>
              {routes.map((route) => {
                const selected = route.id === selectedRouteId;
                const tone = row.tone ? row.tone(route) : "text-slate-900";
                const value = row.value(route, plan);
                return (
                  <td
                    key={route.id}
                    className={`${BASE_CELL} ${tone} ${
                      selected ? "bg-teal-50" : ""
                    }`}
                  >
                    {value}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
