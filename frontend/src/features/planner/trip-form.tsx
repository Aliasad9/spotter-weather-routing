import { useEffect, useState, type FormEvent } from "react";
import { Spinner } from "../../components/spinner";
import { FormErrorBanner } from "./form-error-banner";
import { PlaceField } from "./place-field";
import { loadFormDraft, saveFormDraft, type FormDraft } from "./planner-form-storage";
import type { PlanRequestPayload } from "./planner-types";
import { EXAMPLE_DESTINATION, EXAMPLE_ORIGIN, EXAMPLE_PAYLOAD } from "./sample-trip";
import { TripDetailsFields } from "./trip-details-fields";
import { validateDraft } from "./trip-form-validation";
import type { PlanStatus } from "./use-planner";

interface TripFormProps {
  planStatus: PlanStatus;
  planError: string | null;
  onPlan: (payload: PlanRequestPayload) => void;
}

export function TripForm({ planStatus, planError, onPlan }: TripFormProps) {
  const [draft, setDraft] = useState<FormDraft>(() => loadFormDraft());
  const [formError, setFormError] = useState<string | null>(null);
  const [hideServerError, setHideServerError] = useState(false);
  const isLoading = planStatus === "loading";

  useEffect(() => {
    saveFormDraft(draft);
  }, [draft]);

  useEffect(() => {
    setHideServerError(false);
  }, [planError, planStatus]);

  function update<K extends keyof FormDraft>(key: K, value: FormDraft[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setFormError(null);
    setHideServerError(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateDraft(draft);
    if (!result.payload) {
      setFormError(result.error);
      return;
    }
    setFormError(null);
    onPlan(result.payload);
  }

  function runExample() {
    setDraft({
      origin: EXAMPLE_ORIGIN,
      destination: EXAMPLE_DESTINATION,
      departureLocal: "",
      loadLb: "42000",
      intervalMiles: 25,
    });
    setFormError(null);
    onPlan(EXAMPLE_PAYLOAD);
  }

  const displayedError =
    formError ?? (planStatus === "error" && !hideServerError ? planError : null);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5 sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Plan a load</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Compare truck routes by weather risk and travel time.
          </p>
        </div>
        <button
          type="button"
          onClick={runExample}
          disabled={isLoading}
          className="shrink-0 rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-[11px] font-semibold text-teal-800 transition hover:border-teal-300 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Try example
        </button>
      </div>

      <form onSubmit={submit} noValidate className="space-y-3.5">
        <div className="space-y-3">
          <PlaceField
            id="origin"
            label="Origin"
            placeholder="City, state or address"
            accent="origin"
            value={draft.origin}
            onChange={(place) => update("origin", place)}
          />
          <PlaceField
            id="destination"
            label="Destination"
            placeholder="City, state or address"
            accent="destination"
            value={draft.destination}
            onChange={(place) => update("destination", place)}
          />
        </div>

        <TripDetailsFields
          departureLocal={draft.departureLocal}
          loadLb={draft.loadLb}
          intervalMiles={draft.intervalMiles}
          onDepartureChange={(value) => update("departureLocal", value)}
          onLoadChange={(value) => update("loadLb", value)}
          onIntervalChange={(value) => update("intervalMiles", value)}
        />

        {displayedError ? <FormErrorBanner message={displayedError} /> : null}

        <div className="pt-1">
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white shadow-sm shadow-teal-900/15 transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isLoading ? (
              <>
                <Spinner className="h-4 w-4" />
                Planning routes…
              </>
            ) : (
              <>
                Plan route
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
