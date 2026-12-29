import type { CSSProperties } from "react";
import { RiskLegend } from "../../components/risk-legend";
import { formatHeatmapTimestamp } from "../../domain/format";
import type { HeatmapStatus } from "../planner/use-planner";
import { HeatmapErrorCard, HeatmapLoadingCard } from "./heatmap-status-card";

interface HeatmapControlsProps {
  status: HeatmapStatus;
  hours: string[] | null;
  hour: number;
  timeZone: string;
  isPlaying: boolean;
  speed: number;
  collapsed: boolean;
  riskSummary: string;
  errorMessage: string | null;
  onHourChange: (hour: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: () => void;
  onToggleCollapsed: () => void;
  onRetry: () => void;
}

const CARD_CLASS =
  "rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-xl shadow-slate-900/10 backdrop-blur sm:p-3.5";

const ICON_BUTTON =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2";

export function HeatmapControls({
  status,
  hours,
  hour,
  timeZone,
  isPlaying,
  speed,
  collapsed,
  riskSummary,
  errorMessage,
  onHourChange,
  onTogglePlay,
  onSpeedChange,
  onToggleCollapsed,
  onRetry,
}: HeatmapControlsProps) {
  if (status === "loading") {
    return <HeatmapLoadingCard className={CARD_CLASS} />;
  }

  if (status === "error") {
    return (
      <HeatmapErrorCard
        className={CARD_CLASS}
        message={errorMessage}
        onRetry={onRetry}
      />
    );
  }

  if (!hours || hours.length === 0) {
    return null;
  }

  const maxHour = hours.length - 1;
  const safeHour = Math.max(0, Math.min(hour, maxHour));
  const currentIso = hours[safeHour] ?? hours[0] ?? "";
  const relativeLabel = safeHour === 0 ? "Departure" : `+${safeHour}h`;
  const ticks = maxHour >= 48 ? [0, 12, 24, 36, maxHour] : [0, maxHour];
  const progress = maxHour > 0 ? (safeHour / maxHour) * 100 : 0;
  const sliderStyle = {
    "--range-progress": `${progress}%`,
  } as CSSProperties;

  return (
    <div className={CARD_CLASS}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
            Weather risk heatmap
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">
            {formatHeatmapTimestamp(currentIso, timeZone)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {!collapsed ? (
            <>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold tabular-nums text-slate-700">
                {relativeLabel}
              </span>
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={
                  isPlaying
                    ? "Pause forecast animation"
                    : "Play forecast animation"
                }
                className={`${ICON_BUTTON} bg-teal-700 hover:bg-teal-800`}
              >
                {isPlaying ? (
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                    <rect x="6.5" y="5" width="3.5" height="14" rx="1" />
                    <rect x="14" y="5" width="3.5" height="14" rx="1" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4" fill="currentColor" aria-hidden="true">
                    <path d="M8 5.5v13l11-6.5-11-6.5Z" />
                  </svg>
                )}
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded={!collapsed}
            aria-controls="heatmap-controls-body"
            aria-label={collapsed ? "Show forecast controls" : "Hide forecast controls"}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <svg
              viewBox="0 0 24 24"
              className={`h-4 w-4 transition ${collapsed ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="m6 15 6-6 6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <p className="mt-1 text-xs leading-5 text-slate-700">
        Corridor risk: {riskSummary}
      </p>

      {!collapsed ? (
        <div id="heatmap-controls-body">
          <div className="mt-1.5">
            <input
              type="range"
              min={0}
              max={maxHour}
              step={1}
              value={safeHour}
              onChange={(event) => onHourChange(Number(event.target.value))}
              className="heatmap-range w-full"
              style={sliderStyle}
              aria-label="Forecast hours after departure"
              aria-valuetext={`${relativeLabel}, ${formatHeatmapTimestamp(
                currentIso,
                timeZone,
              )}. ${riskSummary}`}
            />
            <div className="flex justify-between text-xs font-medium tabular-nums text-slate-600">
              {ticks.map((tick) => (
                <span key={tick}>{tick}h</span>
              ))}
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-slate-100 pt-2">
            <RiskLegend />
            <button
              type="button"
              onClick={onSpeedChange}
              aria-label={`Playback speed ${speed}×. Click to change.`}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold tabular-nums text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              Speed {speed}×
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
