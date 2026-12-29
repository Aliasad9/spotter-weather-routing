import { Route01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { MapPanel } from "./features/map/map-panel";
import {
  loadFormDraft,
  type FormDraft,
} from "./features/planner/planner-form-storage";
import { isDraftStale } from "./features/planner/trip-form-validation";
import { RouteResults } from "./features/planner/route-results";
import { TripForm } from "./features/planner/trip-form";
import { usePlanner } from "./features/planner/use-planner";

export function App() {
  const planner = usePlanner();
  const [draftSnapshot, setDraftSnapshot] = useState<FormDraft>(() =>
    loadFormDraft(),
  );
  const stale =
    planner.plan !== null &&
    planner.lastRequest !== null &&
    isDraftStale(draftSnapshot, planner.lastRequest);

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 lg:grid lg:h-screen lg:grid-cols-[440px_minmax(0,1fr)] lg:grid-rows-[auto_auto_minmax(0,1fr)] lg:overflow-hidden">
      <header className="flex items-center gap-3 border-b border-slate-200/80 bg-white px-5 py-4 lg:col-start-1 lg:row-start-1 lg:border-b-0 lg:bg-slate-50 lg:px-6 lg:pb-2 lg:pt-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm shadow-teal-900/20">
          <HugeiconsIcon
            icon={Route01Icon}
            size={20}
            className="h-5 w-5"
            aria-hidden="true"
          />
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-bold tracking-tight text-slate-900">
            Spotter Route
          </h1>
          <p className="text-xs text-slate-600">Weather-aware truck routing</p>
        </div>
      </header>

      <div className="bg-white px-4 pt-4 lg:col-start-1 lg:row-start-2 lg:bg-slate-50 lg:px-5 lg:pb-3">
        <TripForm
          planStatus={planner.planStatus}
          planError={planner.planError}
          onPlan={planner.planRequest}
          onCancel={planner.cancelPlan}
          onDraftChange={setDraftSnapshot}
        />
      </div>

      <main id="map-section" className="relative h-[54vh] min-h-[380px] lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:h-screen">
        <MapPanel
          plan={planner.plan}
          planStatus={planner.planStatus}
          heatmap={planner.heatmap}
          heatmapStatus={planner.heatmapStatus}
          heatmapError={planner.heatmapError}
          selectedRouteId={planner.selectedRouteId}
          onSelectRoute={planner.setSelectedRouteId}
          onRetryHeatmap={planner.retryHeatmap}
        />
      </main>

      <div className="border-t border-slate-200 bg-white px-4 pb-8 pt-4 lg:col-start-1 lg:row-start-3 lg:overflow-y-auto lg:border-0 lg:bg-slate-50 lg:px-5 lg:pb-8">
        <RouteResults
          plan={planner.plan}
          planStatus={planner.planStatus}
          selectedRouteId={planner.selectedRouteId}
          stale={stale}
          onSelectRoute={planner.setSelectedRouteId}
          onNewTrip={planner.clearPlan}
        />
      </div>
    </div>
  );
}
