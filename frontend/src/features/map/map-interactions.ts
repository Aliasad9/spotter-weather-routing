import { Cancel01Icon } from "@hugeicons/core-free-icons";
import maplibregl, {
  type Map as MapLibreMap,
  type MapLayerMouseEvent,
} from "maplibre-gl";
import { createHugeIconElement } from "../../components/icon-dom";
import type { TripPlan } from "../planner/planner-types";
import { CHECKPOINTS_HIT_LAYER } from "./map-layers";
import { createCheckpointPopupContent } from "./map-popup";

export function bindCheckpointPopups(map: MapLibreMap, plan: TripPlan): () => void {
  let popup: maplibregl.Popup | null = null;

  function closePopup() {
    if (popup) {
      popup.remove();
      popup = null;
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && popup) {
      closePopup();
      map.getCanvas().focus();
    }
  }

  function handleCheckpointClick(event: MapLayerMouseEvent) {
    const features = map.queryRenderedFeatures(event.point, {
      layers: [CHECKPOINTS_HIT_LAYER],
    });
    const feature =
      features.find((item) => item.properties?.selected === true) ?? features[0];
    if (!feature) {
      return;
    }
    const routeId = feature.properties?.routeId;
    const checkpointIndex = feature.properties?.checkpointIndex;
    if (typeof routeId !== "string" || typeof checkpointIndex !== "number") {
      return;
    }
    const route = plan.routes.find((item) => item.id === routeId);
    const checkpoint = route?.checkpoints.find(
      (item) => item.index === checkpointIndex,
    );
    if (!route || !checkpoint) {
      return;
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

  function handleEnter() {
    map.getCanvas().style.cursor = "pointer";
  }

  function handleLeave() {
    map.getCanvas().style.cursor = "";
  }

  document.addEventListener("keydown", handleKeyDown);
  map.on("click", CHECKPOINTS_HIT_LAYER, handleCheckpointClick);
  map.on("mouseenter", CHECKPOINTS_HIT_LAYER, handleEnter);
  map.on("mouseleave", CHECKPOINTS_HIT_LAYER, handleLeave);

  return () => {
    closePopup();
    document.removeEventListener("keydown", handleKeyDown);
    map.off("click", CHECKPOINTS_HIT_LAYER, handleCheckpointClick);
    map.off("mouseenter", CHECKPOINTS_HIT_LAYER, handleEnter);
    map.off("mouseleave", CHECKPOINTS_HIT_LAYER, handleLeave);
    map.getCanvas().style.cursor = "";
  };
}
