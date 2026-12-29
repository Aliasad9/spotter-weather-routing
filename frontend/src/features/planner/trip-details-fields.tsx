import { departureWindow } from "../../domain/departure-window";
import { formatTimeZoneLabel } from "../../domain/format";
import type { IntervalMiles } from "./planner-types";
import {
  CHECKPOINT_INTERVALS,
  FORM_INPUT_CLASS,
  MAX_LOAD_LB,
  type FormFieldErrors,
} from "./trip-form-validation";

interface TripDetailsFieldsProps {
  departureLocal: string;
  loadLb: string;
  intervalMiles: IntervalMiles;
  originTimezone?: string | null;
  errors?: FormFieldErrors;
  onDepartureChange: (value: string) => void;
  onLoadChange: (value: string) => void;
  onIntervalChange: (value: IntervalMiles) => void;
}

export function TripDetailsFields({
  departureLocal,
  loadLb,
  intervalMiles,
  originTimezone,
  errors = {},
  onDepartureChange,
  onLoadChange,
  onIntervalChange,
}: TripDetailsFieldsProps) {
  const bounds = originTimezone ? departureWindow(new Date(), originTimezone) : null;
  const departureError = errors.departureLocal;
  const loadError = errors.loadLb;

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="departure"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-slate-600"
          >
            Departure at origin
          </label>
          <input
            id="departure"
            type="datetime-local"
            value={departureLocal}
            min={bounds?.minLocal}
            max={bounds?.maxLocal}
            aria-invalid={departureError ? true : undefined}
            aria-describedby={
              departureError ? "departure-error" : "departure-help"
            }
            onChange={(event) => onDepartureChange(event.target.value)}
            className={`${FORM_INPUT_CLASS} ${
              departureError ? "border-red-400" : ""
            }`}
          />
          {departureError ? (
            <p id="departure-error" role="alert" className="mt-1 text-xs text-red-700">
              {departureError}
            </p>
          ) : (
            <p id="departure-help" className="mt-1 text-xs leading-5 text-slate-600">
              {originTimezone
                ? `${formatTimeZoneLabel(originTimezone)}. Blank = next full hour there${
                    bounds ? ` · latest ${bounds.maxDateLabel}` : ""
                  }.`
                : "Origin local time. Blank = next full hour there."}
            </p>
          )}
        </div>
        <div>
          <label
            htmlFor="load"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-slate-600"
          >
            Load weight
          </label>
          <div className="relative">
            <input
              id="load"
              type="number"
              inputMode="decimal"
              min={0}
              max={MAX_LOAD_LB}
              step="any"
              value={loadLb}
              aria-invalid={loadError ? true : undefined}
              aria-describedby={loadError ? "load-error" : "load-help"}
              onChange={(event) => onLoadChange(event.target.value)}
              className={`${FORM_INPUT_CLASS} pr-10 ${
                loadError ? "border-red-400" : ""
              }`}
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-600">
              lb
            </span>
          </div>
          {loadError ? (
            <p id="load-error" role="alert" className="mt-1 text-xs text-red-700">
              {loadError}
            </p>
          ) : (
            <p id="load-help" className="mt-1 text-xs leading-5 text-slate-600">
              Over 30,000 lb or 40,000 lb load: wind risk can rise.
            </p>
          )}
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
          Checkpoint spacing
        </legend>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
          {CHECKPOINT_INTERVALS.map((interval) => {
            const selected = intervalMiles === interval;
            return (
              <label
                key={interval}
                className={`checkpoint-option flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-2 text-sm font-semibold transition ${
                  selected
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-700 hover:bg-white/60 hover:text-slate-900"
                }`}
              >
                <input
                  type="radio"
                  name="interval"
                  value={interval}
                  checked={selected}
                  onChange={() => onIntervalChange(interval)}
                  className="sr-only"
                />
                {interval} mi
              </label>
            );
          })}
        </div>
        <p className="mt-1 text-xs leading-5 text-slate-600">
          Weather is checked at each checkpoint’s ETA.
        </p>
      </fieldset>
    </>
  );
}
