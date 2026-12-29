import { useEffect, useState } from "react";
import { Spinner } from "../../components/spinner";
import type { HeatmapResult } from "../heatmap/heatmap-types";
import type { TripPlan } from "../planner/planner-types";
import type { HeatmapStatus, PlanStatus } from "../planner/use-planner";
import { HeatmapControls } from "./heatmap-controls";
import { TripMap } from "./trip-map";

interface MapPanelProps {
  plan: TripPlan | null;
  planStatus: PlanStatus;
  planError: string | null;
  heatmap: HeatmapResult | null;
  heatmapStatus: HeatmapStatus;
  heatmapError: string | null;
  selectedRouteId: string | null;
  onRetryHeatmap: () => void;
}

const PLAYBACK_INTERVAL_MS = 600;

export function MapPanel({
  plan,
  planStatus,
  planError,
  heatmap,
  heatmapStatus,
  heatmapError,
  selectedRouteId,
  onRetryHeatmap,
}: MapPanelProps) {
  const [hour, setHour] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    setHour(0);
    setIsPlaying(false);
  }, [heatmap, plan?.departure.utc]);

  useEffect(() => {
    if (!isPlaying || !heatmap || heatmap.hours.length < 2) {
      return;
    }
    const maxHour = heatmap.hours.length - 1;
    const timer = window.setInterval(() => {
      setHour((previous) => (previous >= maxHour ? 0 : previous + 1));
    }, PLAYBACK_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [heatmap, isPlaying]);

  function handleHourChange(nextHour: number) {
    setIsPlaying(false);
    setHour(nextHour);
  }

  function togglePlayback() {
    if (!heatmap || heatmap.hours.length < 2) {
      return;
    }
    setIsPlaying((previous) => !previous);
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-200">
      <TripMap
        plan={plan}
        selectedRouteId={selectedRouteId}
        heatmap={heatmapStatus === "ready" ? heatmap : null}
        selectedHour={hour}
      />

      {planStatus === "idle" ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <div className="max-w-xs rounded-2xl border border-slate-200/80 bg-white/95 p-5 text-center shadow-xl shadow-slate-900/10 backdrop-blur">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M5 18c4-1 3-6 7-7s5 2 7-5" strokeLinecap="round" />
                <circle cx="5" cy="18" r="2" fill="currentColor" stroke="none" />
                <circle cx="19" cy="6" r="2" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900">
              Compare routes at a glance
            </p>
            <p className="mt-1.5 text-xs leading-5 text-slate-500">
              Enter a trip to see truck route alternatives, checkpoint weather
              risk, ETAs, and a 48-hour corridor forecast.
            </p>
          </div>
        </div>
      ) : null}

      {planStatus === "loading" ? (
        <div
          role="status"
          className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-3 py-2 text-xs font-medium text-slate-600 shadow-md backdrop-blur"
        >
          <Spinner className="h-3.5 w-3.5 text-teal-700" />
          Finding routes and sampling weather…
        </div>
      ) : null}

      {planStatus === "error" && planError ? (
        <div className="pointer-events-none absolute left-4 top-4 max-w-xs rounded-2xl border border-red-200 bg-white/95 p-3.5 shadow-lg backdrop-blur">
          <p className="text-xs font-semibold text-slate-900">No routes to show</p>
          <p className="mt-1 text-[11px] leading-4 text-slate-500">
            Adjust the trip and try again. Details are shown with the form.
          </p>
        </div>
      ) : null}

      {planStatus === "ready" && plan ? (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex justify-center sm:inset-x-4 lg:bottom-4">
          <div className="pointer-events-auto w-full max-w-2xl">
            <HeatmapControls
              status={heatmapStatus}
              hours={heatmap?.hours ?? null}
              hour={hour}
              timeZone={plan.departure.timezone}
              isPlaying={isPlaying}
              errorMessage={heatmapError}
              onHourChange={handleHourChange}
              onTogglePlay={togglePlayback}
              onRetry={onRetryHeatmap}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
