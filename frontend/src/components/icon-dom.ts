import type { IconSvgElement } from "@hugeicons/react";

const SVG_NS = "http://www.w3.org/2000/svg";

function attributeName(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

export function createHugeIconElement(
  icon: IconSvgElement,
  size: number,
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("xmlns", SVG_NS);
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");
  for (const [tag, attributes] of icon) {
    const child = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attributes)) {
      if (name === "key") {
        continue;
      }
      child.setAttribute(attributeName(name), String(value));
    }
    svg.appendChild(child);
  }
  return svg;
}
