import { useEffect, useState } from "react";
import { isAbortError, toUserMessage } from "../../api/http";
import { searchPlaces } from "../../api/search-places";
import type { GeocodeResult } from "./planner-types";

export type PlaceSearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; results: GeocodeResult[] };

export function usePlaceSearch(query: string, enabled: boolean): PlaceSearchState {
  const [state, setState] = useState<PlaceSearchState>({ status: "idle" });

  useEffect(() => {
    const trimmed = query.trim();
    if (!enabled || trimmed.length < 2) {
      setState({ status: "idle" });
      return;
    }

    const controller = new AbortController();
    setState({ status: "loading" });
    const timer = window.setTimeout(async () => {
      try {
        const results = await searchPlaces(trimmed, controller.signal);
        if (controller.signal.aborted) {
          return;
        }
        setState({ status: "ready", results });
      } catch (error) {
        if (isAbortError(error) || controller.signal.aborted) {
          return;
        }
        setState({ status: "error", message: toUserMessage(error) });
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, query]);

  return state;
}
