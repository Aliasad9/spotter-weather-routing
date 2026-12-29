import { ExampleConfirmation } from "./example-confirmation";
import { FormErrorBanner } from "./form-error-banner";
import { PlaceField } from "./place-field";
import type { FormDraft } from "./planner-form-storage";
import type { PlanRequestPayload } from "./planner-types";
import { TripDetailsFields } from "./trip-details-fields";
import { TripFormActions } from "./trip-form-actions";
import { TripSummaryCard } from "./trip-summary-card";
import type { PlanErrorInfo, PlanStatus } from "./use-planner";
import { useTripForm } from "./use-trip-form";

interface TripFormProps {
  planStatus: PlanStatus;
  planError: PlanErrorInfo | null;
  onPlan: (payload: PlanRequestPayload) => void;
  onCancel?: () => void;
  onDraftChange?: (draft: FormDraft) => void;
}

export function TripForm({
  planStatus,
  planError,
  onPlan,
  onCancel,
  onDraftChange,
}: TripFormProps) {
  const form = useTripForm({ planStatus, planError, onPlan, onDraftChange });

  if (form.collapsed && planStatus === "ready") {
    return (
      <TripSummaryCard draft={form.draft} onEdit={form.startEditing} />
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5 sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Plan a load</h2>
          <p className="mt-0.5 text-xs leading-5 text-slate-600">
            Compare truck routes by weather risk and travel time.
          </p>
        </div>
        <button
          type="button"
          onClick={form.requestExample}
          aria-disabled={form.isLoading || form.pendingExample}
          className="min-h-11 shrink-0 rounded-full border border-teal-300 bg-teal-50 px-4 text-xs font-semibold text-teal-900 transition hover:border-teal-400 hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
        >
          Try example
        </button>
      </div>

      {form.pendingExample ? (
        <ExampleConfirmation
          onReplace={form.applyExample}
          onKeep={form.dismissExample}
        />
      ) : null}

      <form onSubmit={form.submit} noValidate className="space-y-3.5">
        {form.generalError ? (
          <FormErrorBanner id="form-error-banner" message={form.generalError} />
        ) : null}

        <div className="space-y-3">
          <PlaceField
            id="origin"
            label="Origin"
            placeholder="City, state or address"
            accent="origin"
            value={form.draft.origin}
            error={form.errors.origin}
            onChange={(place) => form.update("origin", place)}
          />
          <PlaceField
            id="destination"
            label="Destination"
            placeholder="City, state or address"
            accent="destination"
            value={form.draft.destination}
            error={form.errors.destination}
            onChange={(place) => form.update("destination", place)}
          />
        </div>

        <TripDetailsFields
          departureLocal={form.draft.departureLocal}
          loadLb={form.draft.loadLb}
          intervalMiles={form.draft.intervalMiles}
          originTimezone={form.draft.origin?.timezone}
          errors={form.errors}
          onDepartureChange={(value) => form.update("departureLocal", value)}
          onLoadChange={(value) => form.update("loadLb", value)}
          onIntervalChange={(value) => form.update("intervalMiles", value)}
          onFieldBlur={form.blurField}
        />

        <TripFormActions
          isLoading={form.isLoading}
          onCancel={onCancel}
          onCancelEdit={form.canCancelEdit ? form.cancelEditing : undefined}
        />
      </form>
    </section>
  );
}
