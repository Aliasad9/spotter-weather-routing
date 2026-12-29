import { Spinner } from "../../components/spinner";

interface HeatmapLoadingCardProps {
  className: string;
}

export function HeatmapLoadingCard({ className }: HeatmapLoadingCardProps) {
  return (
    <div className={className} role="status">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
        <Spinner className="h-3.5 w-3.5 text-teal-700" />
        Building 48-hour corridor forecast…
      </div>
      <p className="mt-1 text-xs leading-5 text-slate-600">
        Sampling weather along all route corridors.
      </p>
      <div className="motion-safe:animate-pulse mt-2.5 h-1.5 rounded-full bg-slate-100" />
    </div>
  );
}

interface HeatmapErrorCardProps {
  className: string;
  message: string | null;
  onRetry: () => void;
}

export function HeatmapErrorCard({
  className,
  message,
  onRetry,
}: HeatmapErrorCardProps) {
  return (
    <div className={className} role="alert">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-900">
            Corridor heatmap unavailable
          </p>
          <p className="mt-0.5 text-xs leading-5 text-slate-600">
            {message ?? "The weather heatmap could not be loaded."}
          </p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 shrink-0 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
