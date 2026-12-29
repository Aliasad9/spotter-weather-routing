import { Spinner } from "../../components/spinner";
import { RiskLegend } from "../../components/risk-legend";
import { formatHeatmapTimestamp } from "../../domain/format";
import type { HeatmapStatus } from "../planner/use-planner";

interface HeatmapControlsProps {
  status: HeatmapStatus;
  hours: string[] | null;
  hour: number;
  timeZone: string;
  isPlaying: boolean;
  errorMessage: string | null;
  onHourChange: (hour: number) => void;
  onTogglePlay: () => void;
  onRetry: () => void;
}

const CARD_CLASS =
  "rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-xl shadow-slate-900/10 backdrop-blur sm:p-3.5";

export function HeatmapControls({
  status,
  hours,
  hour,
  timeZone,
  isPlaying,
  errorMessage,
  onHourChange,
  onTogglePlay,
  onRetry,
}: HeatmapControlsProps) {
  if (status === "loading") {
    return (
      <div className={CARD_CLASS} role="status">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <Spinner className="h-3.5 w-3.5 text-teal-700" />
          Building 48-hour corridor forecast…
        </div>
        <p className="mt-1 text-[11px] leading-4 text-slate-500">
          Sampling weather along all route corridors.
        </p>
        <div className="mt-2.5 h-1.5 animate-pulse rounded-full bg-slate-100" />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className={CARD_CLASS} role="alert">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-800">
              Corridor heatmap unavailable
            </p>
            <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
              {errorMessage ?? "The weather heatmap could not be loaded."}
            </p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Retry
          </button>
        </div>
      </div>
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

  return (
    <div className={CARD_CLASS}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            Corridor weather heatmap
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">
            {formatHeatmapTimestamp(currentIso, timeZone)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold tabular-nums text-slate-600">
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
            className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-700 text-white transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
          >
            {isPlaying ? (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
                <rect x="6.5" y="5" width="3.5" height="14" rx="1" />
                <rect x="14" y="5" width="3.5" height="14" rx="1" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="ml-0.5 h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
                <path d="M8 5.5v13l11-6.5-11-6.5Z" />
              </svg>
            )}
          </button>
        </div>
      </div>

      <div className="mt-2.5">
        <input
          type="range"
          min={0}
          max={maxHour}
          step={1}
          value={safeHour}
          onChange={(event) => onHourChange(Number(event.target.value))}
          className="heatmap-range w-full"
          aria-label="Forecast hours after departure"
          aria-valuetext={`${relativeLabel}, ${formatHeatmapTimestamp(currentIso, timeZone)}`}
        />
        <div className="mt-1 flex justify-between text-[10px] font-medium tabular-nums text-slate-400">
          {ticks.map((tick) => (
            <span key={tick}>{tick}h</span>
          ))}
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-slate-100 pt-2.5">
        <RiskLegend />
        <p className="text-[10px] text-slate-400">
          Forecast hour from departure · current load
        </p>
      </div>
    </div>
  );
}
