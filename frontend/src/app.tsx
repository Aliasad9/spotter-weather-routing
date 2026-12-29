import { MapPanel } from "./features/map/map-panel";
import { RouteResults } from "./features/planner/route-results";
import { TripForm } from "./features/planner/trip-form";
import { usePlanner } from "./features/planner/use-planner";

export function App() {
  const planner = usePlanner();

  return (
    <div className="grid min-h-screen grid-cols-1 bg-slate-100 text-slate-900 lg:h-screen lg:grid-cols-[440px_minmax(0,1fr)] lg:overflow-hidden">
      <aside className="contents lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto lg:border-r lg:border-slate-200 lg:bg-slate-50">
        <header className="flex items-center gap-3 border-b border-slate-200/80 bg-white px-5 py-4 lg:border-0 lg:bg-transparent lg:px-6 lg:pb-2 lg:pt-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm shadow-teal-900/20">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M5 18c4-1 3-6 7-7s5 2 7-5" strokeLinecap="round" />
              <circle cx="5" cy="18" r="2" fill="currentColor" stroke="none" />
              <circle cx="19" cy="6" r="2" fill="currentColor" stroke="none" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-slate-900">
              Spotter Route
            </p>
            <p className="text-xs text-slate-500">Weather-aware truck routing</p>
          </div>
          <span className="ml-auto hidden rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500 lg:inline-flex">
            Dispatch
          </span>
        </header>

        <div className="bg-white px-4 pt-4 lg:bg-transparent lg:px-5">
          <TripForm
            planStatus={planner.planStatus}
            planError={planner.planError}
            onPlan={planner.planRequest}
          />
        </div>

        <div className="order-4 border-t border-slate-200 bg-white px-4 pb-8 pt-4 lg:order-none lg:border-0 lg:bg-transparent lg:px-5 lg:pb-8">
          <RouteResults
            plan={planner.plan}
            planStatus={planner.planStatus}
            selectedRouteId={planner.selectedRouteId}
            onSelectRoute={planner.setSelectedRouteId}
          />
        </div>
      </aside>

      <main className="order-3 relative h-[54vh] min-h-[380px] lg:order-none lg:h-screen">
        <MapPanel
          plan={planner.plan}
          planStatus={planner.planStatus}
          planError={planner.planError}
          heatmap={planner.heatmap}
          heatmapStatus={planner.heatmapStatus}
          heatmapError={planner.heatmapError}
          selectedRouteId={planner.selectedRouteId}
          onRetryHeatmap={planner.retryHeatmap}
        />
      </main>
    </div>
  );
}
