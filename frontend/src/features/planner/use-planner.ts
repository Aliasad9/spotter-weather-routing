import { useCallback, useEffect, useRef, useState } from "react";
import { fetchHeatmap } from "../../api/fetch-heatmap";
import { isAbortError, toUserMessage } from "../../api/http";
import { planTrip } from "../../api/plan-trip";
import type { HeatmapResult } from "../heatmap/heatmap-types";
import type { PlanRequestPayload, TripPlan } from "./planner-types";

export type PlanStatus = "idle" | "loading" | "ready" | "error";
export type HeatmapStatus = "idle" | "loading" | "ready" | "error";

export function usePlanner() {
  const [plan, setPlan] = useState<TripPlan | null>(null);
  const [planStatus, setPlanStatus] = useState<PlanStatus>("idle");
  const [planError, setPlanError] = useState<string | null>(null);
  const [heatmap, setHeatmap] = useState<HeatmapResult | null>(null);
  const [heatmapStatus, setHeatmapStatus] = useState<HeatmapStatus>("idle");
  const [heatmapError, setHeatmapError] = useState<string | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const planAbort = useRef<AbortController | null>(null);
  const heatmapAbort = useRef<AbortController | null>(null);

  const loadHeatmap = useCallback(async (trip: TripPlan) => {
    heatmapAbort.current?.abort();
    const controller = new AbortController();
    heatmapAbort.current = controller;
    setHeatmap(null);
    setHeatmapError(null);
    setHeatmapStatus("loading");

    try {
      const result = await fetchHeatmap(
        {
          points: trip.corridor_points,
          departure_utc: trip.departure.utc,
          load_lb: trip.load_lb,
        },
        controller.signal,
      );
      if (controller.signal.aborted) {
        return;
      }
      setHeatmap(result);
      setHeatmapStatus("ready");
    } catch (error) {
      if (isAbortError(error) || controller.signal.aborted) {
        return;
      }
      setHeatmapError(toUserMessage(error));
      setHeatmapStatus("error");
    }
  }, []);

  const planRequest = useCallback(
    async (payload: PlanRequestPayload) => {
      planAbort.current?.abort();
      heatmapAbort.current?.abort();
      const controller = new AbortController();
      planAbort.current = controller;
      setPlan(null);
      setPlanError(null);
      setPlanStatus("loading");
      setHeatmap(null);
      setHeatmapError(null);
      setHeatmapStatus("idle");
      setSelectedRouteId(null);

      try {
        const result = await planTrip(payload, controller.signal);
        if (controller.signal.aborted) {
          return;
        }
        setPlan(result);
        setPlanStatus("ready");
        setSelectedRouteId(result.recommendation.route_id);
        void loadHeatmap(result);
      } catch (error) {
        if (isAbortError(error) || controller.signal.aborted) {
          return;
        }
        setPlanError(toUserMessage(error));
        setPlanStatus("error");
      }
    },
    [loadHeatmap],
  );

  const retryHeatmap = useCallback(() => {
    if (plan) {
      void loadHeatmap(plan);
    }
  }, [loadHeatmap, plan]);

  useEffect(
    () => () => {
      planAbort.current?.abort();
      heatmapAbort.current?.abort();
    },
    [],
  );

  return {
    plan,
    planStatus,
    planError,
    heatmap,
    heatmapStatus,
    heatmapError,
    selectedRouteId,
    setSelectedRouteId,
    planRequest,
    retryHeatmap,
  };
}
