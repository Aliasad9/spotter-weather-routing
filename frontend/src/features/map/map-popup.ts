import { formatArrival, formatMiles, formatWeatherValue } from "../../domain/format";
import { RISK_META, type RiskLevel } from "../../domain/risk";
import type { Checkpoint, RoutePlan } from "../planner/planner-types";

function badge(level: RiskLevel): HTMLSpanElement {
  const element = document.createElement("span");
  const meta = RISK_META[level];
  element.className = `inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold leading-4 ${meta.chipClass}`;
  element.textContent = meta.label;
  return element;
}

function conditionRow(
  label: string,
  value: string,
  level: RiskLevel,
  note?: string,
): HTMLElement {
  const row = document.createElement("div");
  row.className = "flex items-center justify-between gap-3 py-1.5";

  const left = document.createElement("div");
  const labelEl = document.createElement("p");
  labelEl.className = "text-xs font-medium text-slate-700";
  labelEl.textContent = label;
  left.appendChild(labelEl);
  if (note) {
    const noteEl = document.createElement("p");
    noteEl.className = "text-xs leading-4 text-slate-600";
    noteEl.textContent = note;
    left.appendChild(noteEl);
  }

  const right = document.createElement("div");
  right.className = "flex items-center gap-2";
  const valueEl = document.createElement("span");
  valueEl.className = "text-xs font-semibold tabular-nums text-slate-900";
  valueEl.textContent = value;
  right.appendChild(valueEl);
  right.appendChild(badge(level));

  row.appendChild(left);
  row.appendChild(right);
  return row;
}

export function createCheckpointPopupContent(
  checkpoint: Checkpoint,
  route: RoutePlan,
  timeZone: string,
): HTMLElement {
  const root = document.createElement("div");
  root.className = "w-[278px] p-3.5 text-slate-900";
  root.setAttribute("role", "dialog");
  root.setAttribute(
    "aria-label",
    `Option ${route.rank}, checkpoint ${checkpoint.index} details`,
  );

  const header = document.createElement("div");
  header.className = "flex items-start justify-between gap-3 pr-7";
  const heading = document.createElement("div");
  const kicker = document.createElement("p");
  kicker.className =
    "text-xs font-semibold uppercase tracking-[0.12em] text-slate-600";
  kicker.textContent = `Option ${route.rank} · Checkpoint ${checkpoint.index}`;
  const distance = document.createElement("p");
  distance.className = "mt-0.5 text-sm font-semibold text-slate-900";
  distance.textContent =
    checkpoint.index === 0
      ? "Origin departure"
      : `${formatMiles(checkpoint.distance_mi)} from origin`;
  heading.appendChild(kicker);
  heading.appendChild(distance);
  header.appendChild(heading);
  header.appendChild(badge(checkpoint.risk.overall));
  root.appendChild(header);

  const eta = document.createElement("p");
  eta.className = "mt-2 text-xs leading-5 text-slate-700";
  eta.textContent = `ETA ${formatArrival(checkpoint.eta_utc, timeZone)} · origin time`;
  root.appendChild(eta);

  const divider = document.createElement("div");
  divider.className = "my-2.5 h-px bg-slate-100";
  root.appendChild(divider);

  const conditions = document.createElement("div");
  const wind = checkpoint.weather.wind_mph;
  const windNote =
    checkpoint.risk.wind_adjusted !== checkpoint.risk.wind
      ? `Base: ${RISK_META[checkpoint.risk.wind].label}; load-adjusted`
      : undefined;
  conditions.appendChild(
    conditionRow(
      "Wind",
      `${formatWeatherValue(wind, 1)} mph`,
      checkpoint.risk.wind_adjusted,
      windNote,
    ),
  );
  conditions.appendChild(
    conditionRow(
      "Rain",
      `${formatWeatherValue(checkpoint.weather.rain_in_hr, 2)} in/hr`,
      checkpoint.risk.rain,
    ),
  );
  conditions.appendChild(
    conditionRow(
      "Snowfall",
      `${formatWeatherValue(checkpoint.weather.snow_in_hr, 2)} in/hr`,
      checkpoint.risk.snow,
    ),
  );
  root.appendChild(conditions);

  if (checkpoint.risk.load_rule) {
    const rule = document.createElement("p");
    rule.className =
      "mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs leading-5 text-amber-950";
    rule.textContent = `Load rule applied: ${checkpoint.risk.load_rule}`;
    root.appendChild(rule);
  }

  const coverage = document.createElement("p");
  coverage.className = "mt-2.5 text-xs leading-5 text-slate-600";
  coverage.textContent =
    checkpoint.segment_miles > 0
      ? `Risk covers the previous ${formatMiles(checkpoint.segment_miles)} of this route.`
      : "Starting checkpoint — no covered miles.";
  root.appendChild(coverage);

  return root;
}
