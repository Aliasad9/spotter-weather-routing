export function isMobileMapViewport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(max-width: 1023px)").matches
  );
}

export function scrollMapIntoView(reducedMotion: boolean): void {
  document.getElementById("map-section")?.scrollIntoView({
    block: "start",
    behavior: reducedMotion ? "auto" : "smooth",
  });
}
