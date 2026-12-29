import { RiskLegend } from "../../components/risk-legend";
import {
  formatDeparture,
  formatLoadPounds,
} from "../../domain/format";
import type { TripPlan } from "./planner-types";
import { RouteCard } from "./route-card";
import type { PlanStatus } from "./use-planner";

interface RouteResultsProps {
  plan: TripPlan | null;
  planStatus: PlanStatus;
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
}

export function RouteResults({
  plan,
  planStatus,
  selectedRouteId,
  onSelectRoute,
}: RouteResultsProps) {
  if (planStatus === "loading") {
    return (
      <section aria-live="polite" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Planning routes…</h2>
          <span className="text-xs text-slate-500">Ranking by risk and time</span>
        </div>
        {[0, 1].map((item) => (
          <div
            key={item}
            className="animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
          >
            <div className="h-4 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-6 w-32 rounded bg-slate-200" />
            <div className="mt-3 h-2 w-full rounded bg-slate-100" />
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {[0, 1, 2, 3].map((cell) => (
                <div key={cell} className="h-10 rounded-lg bg-slate-100" />
              ))}
            </div>
          </div>
        ))}
      </section>
    );
  }

  if (!plan) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-200 bg-white/70 p-4">
        <h2 className="text-sm font-semibold text-slate-800">How routes are ranked</h2>
        <ol className="mt-2.5 space-y-1.5 text-xs leading-5 text-slate-500">
          <li>1. Fewest No-Travel miles</li>
          <li>2. Fewest Severe miles</li>
          <li>3. Fewest High-risk miles</li>
          <li>4. Lowest distance-weighted average risk</li>
          <li>5. Shortest truck travel time</li>
        </ol>
        <p className="mt-3 text-xs leading-5 text-slate-500">
          Weather is sampled along each route at the truck’s estimated arrival
          time. Load weight can escalate wind risk.
        </p>
        <div className="mt-3 border-t border-slate-100 pt-3">
          <RiskLegend />
        </div>
      </section>
    );
  }

  return (
    <section aria-live="polite" className="space-y-3">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Route options</h2>
          <span className="text-xs text-slate-500">
            {plan.routes.length} ranked · {plan.interval_mi} mi checkpoints
          </span>
        </div>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          {plan.origin.label} to {plan.destination.label}
        </p>
        <p className="text-xs leading-5 text-slate-500">
          Departs{" "}
          {formatDeparture(plan.departure.utc, plan.departure.timezone)} ·{" "}
          {formatLoadPounds(plan.load_lb)}
        </p>
      </div>

      {plan.recommendation.warning ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-purple-200 bg-purple-50 px-3 py-2.5 text-xs leading-5 text-purple-900"
        >
          <svg
            className="mt-0.5 h-4 w-4 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M12 8v5m0 3.5v.01M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          </svg>
          <span>{plan.recommendation.warning}</span>
        </div>
      ) : null}

      <div className="space-y-3">
        {plan.routes.map((route) => (
          <RouteCard
            key={route.id}
            route={route}
            selected={route.id === selectedRouteId}
            timeZone={plan.departure.timezone}
            reasons={route.recommended ? plan.recommendation.reasons : []}
            onSelect={() => onSelectRoute(route.id)}
          />
        ))}
      </div>

      <p className="px-1 text-[11px] leading-4 text-slate-400">
        Click a route to highlight it on the map. Click checkpoint markers for
        ETA, weather, and rule details.
      </p>
    </section>
  );
}
