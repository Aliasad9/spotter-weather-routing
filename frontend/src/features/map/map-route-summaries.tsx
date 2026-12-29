import { formatDuration, formatMiles } from "../../domain/format";
import type { TripPlan } from "../planner/planner-types";

interface MapRouteSummariesProps {
  plan: TripPlan;
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
}

export function MapRouteSummaries({
  plan,
  selectedRouteId,
  onSelectRoute,
}: MapRouteSummariesProps) {
  return (
    <div className="absolute left-3 right-16 top-20 z-10 flex flex-wrap gap-1.5 sm:left-4 sm:right-auto sm:top-16 sm:max-w-[calc(100%-5rem)]">
      {plan.routes.map((route) => {
        const selected = route.id === selectedRouteId;
        return (
          <button
            key={route.id}
            type="button"
            onClick={() => onSelectRoute(route.id)}
            aria-pressed={selected}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold shadow-sm backdrop-blur transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1 ${
              selected
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white/95 text-slate-800 hover:bg-white"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${
                selected
                  ? "bg-white"
                  : route.recommended
                    ? "bg-teal-700"
                    : "bg-slate-400"
              }`}
            />
            <span>
              Option {route.rank}
              {route.recommended ? (
                <span className="hidden sm:inline"> · Recommended</span>
              ) : null}{" "}
              · {formatDuration(route.summary.duration_min)} ·{" "}
              {formatMiles(route.summary.distance_mi)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
