import { MapPinIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { TripPlan } from "./planner-types";
import { BASE_CELL, METRIC_ROWS } from "./route-comparison-rows";

interface RouteComparisonProps {
  plan: TripPlan;
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
}

export function RouteComparison({
  plan,
  selectedRouteId,
  onSelectRoute,
}: RouteComparisonProps) {
  const routes = plan.routes;

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
      <table className="w-full min-w-[396px] table-fixed border-collapse text-left">
        <caption className="sr-only">
          Comparison of ranked route options by risk and travel time
        </caption>
        <thead>
          <tr>
            <th scope="col" className="w-[92px] px-2 py-2">
              <span className="sr-only">Criteria</span>
            </th>
            {routes.map((route) => {
              const selected = route.id === selectedRouteId;
              return (
                <th key={route.id} scope="col" className="p-0 align-bottom">
                  <button
                    type="button"
                    onClick={() => onSelectRoute(route.id)}
                    aria-pressed={selected}
                    aria-label={`Show Option ${route.rank} on map${
                      route.recommended ? ", recommended" : ""
                    }`}
                    className={`group flex min-h-[84px] w-full flex-col items-center justify-center gap-1 px-0.5 py-2.5 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset ${
                      selected
                        ? "bg-teal-700 text-white focus-visible:ring-white"
                        : "bg-white text-slate-900 hover:bg-slate-50 focus-visible:ring-teal-600"
                    }`}
                  >
                    <span className="text-xs font-semibold">
                      Option {route.rank}
                    </span>
                    <span className="flex min-h-5 items-center justify-center">
                      {route.recommended ? (
                        <span
                          className={`whitespace-nowrap rounded-full p-0.5 text-xs font-semibold leading-none ${
                            selected
                              ? "bg-white/15 text-white"
                              : "bg-teal-50 text-teal-900"
                          }`}
                        >
                          Recommended
                        </span>
                      ) : null}
                    </span>
                    <span
                      className={`flex min-h-5 items-center gap-1 whitespace-nowrap text-xs font-medium ${
                        selected
                          ? "text-teal-50"
                          : "text-slate-600 group-hover:text-teal-800"
                      }`}
                    >
                      <HugeiconsIcon
                        icon={MapPinIcon}
                        size={14}
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      {selected ? "On map" : "View map"}
                    </span>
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
                title={
                  row.label === "Avg risk"
                    ? "Average risk score from 0 to 4, lower is better"
                    : undefined
                }
                className="border-t border-slate-100 py-2 pl-2 pr-1 text-left text-xs font-medium leading-4 text-slate-600"
              >
                <span>{row.label}</span>
                {row.note ? (
                  <span className="font-normal text-slate-500">
                    {" "}
                    ({row.note(plan)})
                  </span>
                ) : null}
              </th>
              {routes.map((route) => {
                const selected = route.id === selectedRouteId;
                const tone = row.tone ? row.tone(route) : "text-slate-900";
                return (
                  <td
                    key={route.id}
                    className={`${BASE_CELL} ${tone} ${
                      selected ? "bg-teal-50/70" : ""
                    }`}
                  >
                    {row.value(route, plan)}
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
