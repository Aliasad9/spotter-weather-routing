import { Cancel01Icon } from "@hugeicons/core-free-icons";
import maplibregl, {
  type Map as MapLibreMap,
  type MapLayerMouseEvent,
} from "maplibre-gl";
import { createHugeIconElement } from "../../components/icon-dom";
import type { Checkpoint, RoutePlan, TripPlan } from "../planner/planner-types";
import { CHECKPOINTS_HIT_LAYER, CHECKPOINTS_SOURCE } from "./map-constants";
import { createCheckpointHoverContent, createCheckpointPopupContent } from "./map-popup";

interface ResolvedCheckpoint {
  route: RoutePlan;
  checkpoint: Checkpoint;
}

export function bindCheckpointPopups(map: MapLibreMap, plan: TripPlan): () => void {
  let popup: maplibregl.Popup | null = null;
  let hoverPopup: maplibregl.Popup | null = null;
  let hoverKey = "";

  function closePopup() {
    if (popup) {
      popup.remove();
      popup = null;
    }
  }

  function resolveFeature(event: MapLayerMouseEvent): ResolvedCheckpoint | null {
    const features = event.features ?? [];
    const feature =
      features.find((item) => {
        const state = item.id == null
          ? null
          : map.getFeatureState({ source: CHECKPOINTS_SOURCE, id: item.id });
        return state?.selected === true;
      }) ?? features[0];
    if (!feature) {
      return null;
    }
    const routeId = feature.properties?.routeId;
    const checkpointIndex = feature.properties?.checkpointIndex;
    if (typeof routeId !== "string" || typeof checkpointIndex !== "number") {
      return null;
    }
    const route = plan.routes.find((item) => item.id === routeId);
    const checkpoint = route?.checkpoints.find(
      (item) => item.index === checkpointIndex,
    );
    return route && checkpoint ? { route, checkpoint } : null;
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && popup) {
      closePopup();
      map.getCanvas().focus();
    }
  }

  function handleCheckpointClick(event: MapLayerMouseEvent) {
    const resolved = resolveFeature(event);
    if (!resolved) {
      return;
    }
    const { route, checkpoint } = resolved;
    if (hoverPopup) {
      hoverPopup.remove();
      hoverPopup = null;
      hoverKey = "";
    }
    closePopup();
    popup = new maplibregl.Popup({
      offset: 14,
      maxWidth: "320px",
      closeButton: true,
      className: "spotter-popup",
    })
      .setLngLat([checkpoint.lon, checkpoint.lat])
      .setDOMContent(
        createCheckpointPopupContent(checkpoint, route, plan.departure.timezone),
      )
      .addTo(map);
    const closeButton = popup
      .getElement()
      ?.querySelector<HTMLButtonElement>(".maplibregl-popup-close-button");
    if (closeButton) {
      closeButton.setAttribute("aria-label", "Close checkpoint details");
      closeButton.replaceChildren(createHugeIconElement(Cancel01Icon, 14));
      closeButton.addEventListener("click", () => map.getCanvas().focus());
      closeButton.focus();
    }
  }

  function handleHover(event: MapLayerMouseEvent) {
    const resolved = resolveFeature(event);
    if (!resolved) {
      return;
    }
    const { route, checkpoint } = resolved;
    map.getCanvas().style.cursor = "pointer";
    const key = `${route.id}:${checkpoint.index}`;
    if (key === hoverKey) {
      return;
    }
    hoverKey = key;
    const lngLat: [number, number] = [checkpoint.lon, checkpoint.lat];
    if (!hoverPopup) {
      hoverPopup = new maplibregl.Popup({
        offset: 10,
        closeButton: false,
        closeOnClick: false,
        className: "spotter-hover-popup",
      })
        .setLngLat(lngLat)
        .setDOMContent(
          createCheckpointHoverContent(
            checkpoint,
            route,
            plan.departure.timezone,
          ),
        )
        .addTo(map);
    } else {
      hoverPopup
        .setLngLat(lngLat)
        .setDOMContent(
          createCheckpointHoverContent(
            checkpoint,
            route,
            plan.departure.timezone,
          ),
        );
    }
  }

  function handleLeave() {
    map.getCanvas().style.cursor = "";
    hoverKey = "";
    if (hoverPopup) {
      hoverPopup.remove();
      hoverPopup = null;
    }
  }

  document.addEventListener("keydown", handleKeyDown);
  map.on("click", CHECKPOINTS_HIT_LAYER, handleCheckpointClick);
  map.on("mousemove", CHECKPOINTS_HIT_LAYER, handleHover);
  map.on("mouseleave", CHECKPOINTS_HIT_LAYER, handleLeave);

  return () => {
    closePopup();
    handleLeave();
    document.removeEventListener("keydown", handleKeyDown);
    map.off("click", CHECKPOINTS_HIT_LAYER, handleCheckpointClick);
    map.off("mousemove", CHECKPOINTS_HIT_LAYER, handleHover);
    map.off("mouseleave", CHECKPOINTS_HIT_LAYER, handleLeave);
  };
}
