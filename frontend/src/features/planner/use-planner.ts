import { useCallback, useEffect, useRef, useState } from "react";
import { fetchHeatmap } from "../../api/fetch-heatmap";
import { ApiError, isAbortError, toUserMessage } from "../../api/http";
import { planTrip } from "../../api/plan-trip";
import type { HeatmapResult } from "../heatmap/heatmap-types";
import type { PlanRequestPayload, TripPlan } from "./planner-types";

export type PlanStatus = "idle" | "loading" | "ready" | "error";
export type HeatmapStatus = "idle" | "loading" | "ready" | "error";

export interface PlanErrorInfo {
  message: string;
  fields: Record<string, string[]> | null;
}

export function usePlanner() {
  const [plan, setPlan] = useState<TripPlan | null>(null);
  const [planStatus, setPlanStatus] = useState<PlanStatus>("idle");
  const [planError, setPlanError] = useState<PlanErrorInfo | null>(null);
  const [heatmap, setHeatmap] = useState<HeatmapResult | null>(null);
  const [heatmapStatus, setHeatmapStatus] = useState<HeatmapStatus>("idle");
  const [heatmapError, setHeatmapError] = useState<string | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [lastRequest, setLastRequest] = useState<PlanRequestPayload | null>(null);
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
          corridor: trip.corridor,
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

  const resetPlanState = useCallback(() => {
    planAbort.current?.abort();
    heatmapAbort.current?.abort();
    setPlan(null);
    setPlanError(null);
    setPlanStatus("idle");
    setHeatmap(null);
    setHeatmapError(null);
    setHeatmapStatus("idle");
    setSelectedRouteId(null);
  }, []);

  const planRequest = useCallback(
    async (payload: PlanRequestPayload) => {
      resetPlanState();
      const controller = new AbortController();
      planAbort.current = controller;
      setLastRequest(payload);
      setPlanStatus("loading");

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
        const info: PlanErrorInfo =
          error instanceof ApiError
            ? { message: error.message, fields: error.fields }
            : { message: toUserMessage(error), fields: null };
        setPlanError(info);
        setPlanStatus("error");
      }
    },
    [loadHeatmap, resetPlanState],
  );

  const cancelPlan = useCallback(() => {
    resetPlanState();
  }, [resetPlanState]);

  const clearPlan = useCallback(() => {
    resetPlanState();
    setLastRequest(null);
  }, [resetPlanState]);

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
    lastRequest,
    planRequest,
    cancelPlan,
    clearPlan,
    retryHeatmap,
  };
}
