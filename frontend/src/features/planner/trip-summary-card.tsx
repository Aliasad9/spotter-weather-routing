import {
  formatLoadPounds,
  formatTimeZoneShort,
} from "../../domain/format";
import { SECONDARY_BUTTON_BASE } from "./planner-button-styles";
import type { FormDraft } from "./planner-form-storage";

interface TripSummaryCardProps {
  draft: FormDraft;
  onEdit: () => void;
}

function departureSummary(draft: FormDraft): string {
  if (!draft.departureLocal.trim()) {
    return "Next full hour at origin";
  }
  const timeZone = draft.origin?.timezone;
  const zone = timeZone ? ` ${formatTimeZoneShort(timeZone)}` : "";
  return `${draft.departureLocal.replace("T", " ")}${zone}`;
}

export function TripSummaryCard({ draft, onEdit }: TripSummaryCardProps) {
  const load = Number(draft.loadLb);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">Current trip</h2>
          <p className="mt-1 text-sm font-medium text-slate-800">
            {draft.origin?.label ?? "Origin"} → {draft.destination?.label ?? "Destination"}
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            {Number.isFinite(load) ? formatLoadPounds(load) : draft.loadLb} ·{" "}
            {draft.intervalMiles} mi checkpoints · {departureSummary(draft)}
          </p>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className={`${SECONDARY_BUTTON_BASE} px-4 text-xs`}
        >
          Edit trip
        </button>
      </div>
    </section>
  );
}
