import { useEffect, useRef } from "react";
import { RiskLegend } from "../../components/risk-legend";
import {
  formatDeparture,
  formatLoadPounds,
} from "../../domain/format";
import { usePrefersReducedMotion } from "../../domain/use-prefers-reduced-motion";
import { CheckpointEvidence } from "./checkpoint-evidence";
import type { TripPlan } from "./planner-types";
import { RankingExplainer } from "./ranking-explainer";
import { RouteComparison } from "./route-comparison";
import { RouteDetail } from "./route-detail";
import type { PlanStatus } from "./use-planner";

interface RouteResultsProps {
  plan: TripPlan | null;
  planStatus: PlanStatus;
  selectedRouteId: string | null;
  stale: boolean;
  onSelectRoute: (routeId: string) => void;
  onNewTrip: () => void;
}

export function RouteResults({
  plan,
  planStatus,
  selectedRouteId,
  stale,
  onSelectRoute,
  onNewTrip,
}: RouteResultsProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (planStatus !== "ready" || !plan) {
      return;
    }
    const heading = headingRef.current;
    if (!heading) {
      return;
    }
    heading.focus({ preventScroll: true });
    heading.scrollIntoView?.({
      block: "nearest",
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [plan, planStatus, prefersReducedMotion]);

  if (planStatus === "loading") {
    return (
      <section className="space-y-3">
        <p role="status" className="sr-only">
          Planning routes.
        </p>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Planning routes…</h2>
          <span className="text-xs text-slate-600">Ranking by risk and time</span>
        </div>
        {[0, 1].map((item) => (
          <div
            key={item}
            aria-hidden="true"
            className="motion-safe:animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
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
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-4">
        <h2 className="text-sm font-semibold text-slate-900">How routes are ranked</h2>
        <RankingExplainer className="mt-2" />
        <p className="mt-3 text-xs leading-5 text-slate-600">
          Weather is checked along each route at the truck’s expected arrival time.
          Heavier loads can raise wind risk.
        </p>
        <div className="mt-3 border-t border-slate-100 pt-3">
          <RiskLegend />
        </div>
      </section>
    );
  }

  const recommended =
    plan.routes.find((route) => route.recommended) ?? plan.routes[0];
  const selected =
    plan.routes.find((route) => route.id === selectedRouteId) ?? recommended;
  if (!recommended || !selected) {
    return null;
  }

  return (
    <section className="space-y-3" aria-labelledby="route-options-heading">
      <p role="status" aria-live="polite" className="sr-only">
        Routes ready. Recommended Option {recommended.rank}.
      </p>

      <div className="flex items-start justify-between gap-2">
        <div>
          <h2
            id="route-options-heading"
            ref={headingRef}
            tabIndex={-1}
            className="text-sm font-semibold text-slate-900 outline-none"
          >
            Route options
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            {plan.origin.label} to {plan.destination.label}
          </p>
          <p className="text-xs leading-5 text-slate-600">
            Departs {formatDeparture(plan.departure.utc, plan.departure.timezone)} ·{" "}
            {formatLoadPounds(plan.load_lb)} · {plan.interval_mi} mi checkpoints
          </p>
        </div>
        <button
          type="button"
          onClick={onNewTrip}
          className="h-11 shrink-0 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          New trip
        </button>
      </div>

      {stale ? (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-medium leading-5 text-amber-950"
        >
          Trip inputs changed — plan again to update these results.
        </div>
      ) : null}

      {plan.recommendation.warning ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-950"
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

      <RouteComparison
        plan={plan}
        selectedRouteId={selected.id}
        onSelectRoute={onSelectRoute}
      />

      <RouteDetail
        selected={selected}
        recommended={recommended}
        reasons={plan.recommendation.reasons}
        onSelectRecommended={() => onSelectRoute(recommended.id)}
      />

      <CheckpointEvidence route={selected} timeZone={plan.departure.timezone} />

      <details className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
        <summary className="flex min-h-9 cursor-pointer items-center text-xs font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
          How routes are ranked
        </summary>
        <RankingExplainer className="mt-2" />
      </details>

      <p className="px-1 text-xs leading-5 text-slate-600">
        Choose an option column to highlight its route on the map. Checkpoint
        evidence shows the exact weather and rules for the selected route.
      </p>
    </section>
  );
}
