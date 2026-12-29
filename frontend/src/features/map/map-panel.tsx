import { Route01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Spinner } from "../../components/spinner";
import type { HeatmapResult } from "../heatmap/heatmap-types";
import type { TripPlan } from "../planner/planner-types";
import type { HeatmapStatus, PlanStatus } from "../planner/use-planner";
import { HeatmapControls } from "./heatmap-controls";
import { MapRouteSummaries } from "./map-route-summaries";
import { summarizeHeatmap } from "./heatmap-summary";
import { TripMap } from "./trip-map";

interface MapPanelProps {
  plan: TripPlan | null;
  planStatus: PlanStatus;
  heatmap: HeatmapResult | null;
  heatmapStatus: HeatmapStatus;
  heatmapError: string | null;
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
  onRetryHeatmap: () => void;
}

const BASE_INTERVAL_MS = 600;
const SPEEDS = [0.5, 1, 2] as const;

function shouldStartCollapsed(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(max-width: 639px)").matches
  );
}

export function MapPanel({
  plan,
  planStatus,
  heatmap,
  heatmapStatus,
  heatmapError,
  selectedRouteId,
  onSelectRoute,
  onRetryHeatmap,
}: MapPanelProps) {
  const [hour, setHour] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [collapsed, setCollapsed] = useState(shouldStartCollapsed);
  const [controlsHeight, setControlsHeight] = useState(150);
  const controlsRef = useRef<HTMLDivElement>(null);
  const riskSummaries = useMemo(
    () => (heatmap ? summarizeHeatmap(heatmap) : []),
    [heatmap],
  );

  useEffect(() => {
    setHour(0);
    setIsPlaying(false);
    setCollapsed(shouldStartCollapsed());
  }, [heatmap, plan?.departure.utc]);

  useEffect(() => {
    const element = controlsRef.current;
    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const height = entries[0]?.contentRect.height ?? 0;
      if (height > 0) {
        setControlsHeight(Math.ceil(height));
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [plan, planStatus]);

  useEffect(() => {
    if (!isPlaying || !heatmap || heatmap.hours.length < 2) {
      return;
    }
    const maxHour = heatmap.hours.length - 1;
    const timer = window.setInterval(() => {
      setHour((previous) => Math.min(maxHour, previous + 1));
    }, BASE_INTERVAL_MS / speed);

    return () => window.clearInterval(timer);
  }, [heatmap, isPlaying, speed]);

  useEffect(() => {
    if (!isPlaying || !heatmap) {
      return;
    }
    if (hour >= heatmap.hours.length - 1) {
      setIsPlaying(false);
    }
  }, [heatmap, hour, isPlaying]);

  function handleHourChange(nextHour: number) {
    setIsPlaying(false);
    setHour(nextHour);
  }

  function togglePlayback() {
    if (!heatmap || heatmap.hours.length < 2) {
      return;
    }
    if (!isPlaying && hour >= heatmap.hours.length - 1) {
      setHour(0);
    }
    setIsPlaying((previous) => !previous);
  }

  function cycleSpeed() {
    const index = SPEEDS.indexOf(speed as (typeof SPEEDS)[number]);
    setSpeed(SPEEDS[(index + 1) % SPEEDS.length] ?? 1);
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-200">
      <TripMap
        plan={plan}
        selectedRouteId={selectedRouteId}
        heatmap={heatmapStatus === "ready" ? heatmap : null}
        selectedHour={hour}
        bottomPadding={Math.max(140, controlsHeight + 24)}
      />

      {plan && planStatus === "ready" ? (
        <MapRouteSummaries
          plan={plan}
          selectedRouteId={selectedRouteId}
          onSelectRoute={onSelectRoute}
        />
      ) : null}

      {!plan && planStatus !== "loading" ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <div className="max-w-xs rounded-2xl border border-slate-200/80 bg-white/95 p-5 text-center shadow-xl shadow-slate-900/10 backdrop-blur">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <HugeiconsIcon
                icon={Route01Icon}
                size={20}
                className="h-5 w-5"
                aria-hidden="true"
              />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900">
              Compare routes at a glance
            </p>
            <p className="mt-1.5 text-xs leading-5 text-slate-600">
              Enter a trip to see truck route alternatives, checkpoint weather
              risk, ETAs, and a 48-hour corridor forecast.
            </p>
          </div>
        </div>
      ) : null}

      {planStatus === "loading" ? (
        <div
          role="status"
          className="pointer-events-none absolute inset-x-3 bottom-4 z-10 flex justify-center"
        >
          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-3 py-2 text-xs font-medium text-slate-700 shadow-md backdrop-blur">
            <Spinner className="h-3.5 w-3.5 text-teal-700" />
            Finding routes and sampling weather…
          </div>
        </div>
      ) : null}

      {planStatus === "ready" && plan ? (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex justify-center sm:inset-x-4 lg:bottom-4">
          <div ref={controlsRef} className="pointer-events-auto w-full max-w-2xl">
            <HeatmapControls
              status={heatmapStatus}
              hours={heatmap?.hours ?? null}
              hour={hour}
              timeZone={plan.departure.timezone}
              isPlaying={isPlaying}
              speed={speed}
              collapsed={collapsed}
              riskSummary={riskSummaries[hour] ?? ""}
              errorMessage={heatmapError}
              onHourChange={handleHourChange}
              onTogglePlay={togglePlayback}
              onSpeedChange={cycleSpeed}
              onToggleCollapsed={() => setCollapsed((previous) => !previous)}
              onRetry={onRetryHeatmap}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
