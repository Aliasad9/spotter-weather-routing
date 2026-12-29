import { useEffect, useState, type FormEvent } from "react";
import { ExampleConfirmation } from "./example-confirmation";
import { FormErrorBanner } from "./form-error-banner";
import { PlaceField } from "./place-field";
import { loadFormDraft, saveFormDraft, type FormDraft } from "./planner-form-storage";
import type { PlanRequestPayload } from "./planner-types";
import { EXAMPLE_DESTINATION, EXAMPLE_ORIGIN, EXAMPLE_PAYLOAD } from "./sample-trip";
import { TripDetailsFields } from "./trip-details-fields";
import { TripFormActions } from "./trip-form-actions";
import {
  firstErrorKey,
  focusField,
  serverErrorsFrom,
  withoutKey,
} from "./trip-form-errors";
import { TripSummaryCard } from "./trip-summary-card";
import {
  hasDraftContent,
  validateDraft,
  type FormFieldErrors,
} from "./trip-form-validation";
import type { PlanErrorInfo, PlanStatus } from "./use-planner";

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
  const [draft, setDraft] = useState<FormDraft>(() => loadFormDraft());
  const [localErrors, setLocalErrors] = useState<FormFieldErrors>({});
  const [serverErrors, setServerErrors] = useState<FormFieldErrors>({});
  const [pendingExample, setPendingExample] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const isLoading = planStatus === "loading";

  useEffect(() => {
    saveFormDraft(draft);
    onDraftChange?.(draft);
  }, [draft, onDraftChange]);

  useEffect(() => {
    setCollapsed(planStatus === "ready");
  }, [planStatus]);

  useEffect(() => {
    const mapped = serverErrorsFrom(planError);
    setServerErrors(mapped);
    if (!planError) {
      return;
    }
    const first = firstErrorKey(mapped);
    requestAnimationFrame(() => {
      if (first) {
        focusField(first);
      } else {
        document.getElementById("form-error-banner")?.focus();
      }
    });
  }, [planError]);
  const errors: FormFieldErrors = { ...localErrors, ...serverErrors };
  const hasMappedServerError = Object.values(serverErrors).some(Boolean);
  const generalError =
    planStatus === "error" && planError && !hasMappedServerError
      ? planError.message
      : null;

  function update<K extends keyof FormDraft>(key: K, value: FormDraft[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setLocalErrors((previous) => withoutKey(previous, key));
    setServerErrors((previous) => withoutKey(previous, key));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) {
      return;
    }
    const result = validateDraft(draft, {
      originTimezone: draft.origin?.timezone,
    });
    setLocalErrors(result.errors);
    if (!result.payload) {
      const first = firstErrorKey(result.errors);
      if (first) {
        requestAnimationFrame(() => focusField(first));
      }
      return;
    }
    setServerErrors({});
    setPendingExample(false);
    onPlan(result.payload);
  }

  function applyExample() {
    setDraft({
      origin: { ...EXAMPLE_ORIGIN, timezone: null },
      destination: { ...EXAMPLE_DESTINATION, timezone: null },
      departureLocal: "",
      loadLb: "42000",
      intervalMiles: 25,
    });
    setLocalErrors({});
    setServerErrors({});
    setPendingExample(false);
    onPlan(EXAMPLE_PAYLOAD);
  }

  function requestExample() {
    if (isLoading) {
      return;
    }
    if (hasDraftContent(draft)) {
      setPendingExample(true);
      return;
    }
    applyExample();
  }

  if (collapsed && planStatus === "ready") {
    return <TripSummaryCard draft={draft} onEdit={() => setCollapsed(false)} />;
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
          onClick={requestExample}
          aria-disabled={isLoading || pendingExample}
          className="min-h-11 shrink-0 rounded-full border border-teal-300 bg-teal-50 px-4 text-xs font-semibold text-teal-900 transition hover:border-teal-400 hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
        >
          Try example
        </button>
      </div>

      {pendingExample ? (
        <ExampleConfirmation
          onReplace={applyExample}
          onKeep={() => setPendingExample(false)}
        />
      ) : null}

      <form onSubmit={submit} noValidate className="space-y-3.5">
        <div className="space-y-3">
          <PlaceField
            id="origin"
            label="Origin"
            placeholder="City, state or address"
            accent="origin"
            value={draft.origin}
            error={errors.origin}
            onChange={(place) => update("origin", place)}
          />
          <PlaceField
            id="destination"
            label="Destination"
            placeholder="City, state or address"
            accent="destination"
            value={draft.destination}
            error={errors.destination}
            onChange={(place) => update("destination", place)}
          />
        </div>

        <TripDetailsFields
          departureLocal={draft.departureLocal}
          loadLb={draft.loadLb}
          intervalMiles={draft.intervalMiles}
          originTimezone={draft.origin?.timezone}
          errors={errors}
          onDepartureChange={(value) => update("departureLocal", value)}
          onLoadChange={(value) => update("loadLb", value)}
          onIntervalChange={(value) => update("intervalMiles", value)}
        />

        {generalError ? (
          <FormErrorBanner id="form-error-banner" message={generalError} />
        ) : null}

        <TripFormActions isLoading={isLoading} onCancel={onCancel} />
      </form>
    </section>
  );
}
