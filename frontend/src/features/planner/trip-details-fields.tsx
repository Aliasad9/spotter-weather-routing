import { useState } from "react";
import {
  combineDepartureLocal,
  departureWindow,
  splitDepartureLocal,
} from "../../domain/departure-window";
import { formatLoadInput, formatTimeZoneLabel } from "../../domain/format";
import type { IntervalMiles } from "./planner-types";
import {
  CHECKPOINT_INTERVALS,
  FORM_INPUT_CLASS,
  sanitizeLoadInput,
  type FormFieldErrors,
  type FormFieldKey,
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
  onFieldBlur?: (key: FormFieldKey) => void;
}

const LABEL_TEXT =
  "text-xs font-semibold uppercase tracking-[0.12em] text-slate-600";
const HELP_TEXT = "mt-1.5 text-pretty text-xs leading-5 text-slate-600";
const ERROR_TEXT = "mt-1.5 text-xs font-medium leading-5 text-red-700";

export function TripDetailsFields({
  departureLocal,
  loadLb,
  intervalMiles,
  originTimezone,
  errors = {},
  onDepartureChange,
  onLoadChange,
  onIntervalChange,
  onFieldBlur,
}: TripDetailsFieldsProps) {
  const [loadFocused, setLoadFocused] = useState(false);
  const bounds = originTimezone ? departureWindow(new Date(), originTimezone) : null;
  const parts = splitDepartureLocal(departureLocal);
  const departureError = errors.departureLocal;
  const loadError = errors.loadLb;
  const departureHelpId = departureError ? "departure-error" : "departure-help";
  const loadValue = loadFocused ? loadLb : formatLoadInput(loadLb);

  const changeDate = (date: string) =>
    onDepartureChange(combineDepartureLocal(date, parts.time));
  const changeTime = (time: string) =>
    onDepartureChange(combineDepartureLocal(parts.date, time));

  return (
    <div className="space-y-3.5">
      <div
        role="group"
        aria-labelledby="departure-label"
        aria-describedby={departureHelpId}
      >
        <div
          id="departure-label"
          className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1"
        >
          <span className={LABEL_TEXT}>Departure</span>
          {originTimezone ? (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              {formatTimeZoneLabel(originTimezone)}
            </span>
          ) : null}
        </div>
        <div
          className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-2"
          onBlur={(event) => {
            const next = event.relatedTarget as Node | null;
            if (!event.currentTarget.contains(next)) {
              onFieldBlur?.("departureLocal");
            }
          }}
        >
          <input
            id="departure-date"
            type="date"
            aria-label="Departure date"
            value={parts.date}
            min={bounds?.minLocal.slice(0, 10)}
            max={bounds?.maxLocal.slice(0, 10)}
            aria-invalid={departureError ? true : undefined}
            aria-describedby={departureHelpId}
            onChange={(event) => changeDate(event.target.value)}
            className={`${FORM_INPUT_CLASS} min-w-0 ${
              departureError ? "border-red-400" : ""
            }`}
          />
          <input
            id="departure-time"
            type="time"
            aria-label="Departure time"
            value={parts.time}
            aria-invalid={departureError ? true : undefined}
            aria-describedby={departureHelpId}
            onChange={(event) => changeTime(event.target.value)}
            className={`${FORM_INPUT_CLASS} min-w-0 ${
              departureError ? "border-red-400" : ""
            }`}
          />
        </div>
        {departureError ? (
          <p id="departure-error" role="alert" className={ERROR_TEXT}>
            {departureError}
          </p>
        ) : (
          <p id="departure-help" className={HELP_TEXT}>
            {originTimezone
              ? `Leave both blank for the next full hour.${
                  bounds
                    ? ` Latest ${bounds.maxDateLabel.replace(" ", "\u00a0")}.`
                    : ""
                }`
              : "Leave both blank for the next full hour at the origin."}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="load" className={`${LABEL_TEXT} mb-1.5 block`}>
          Load weight
        </label>
        <div className="relative">
          <input
            id="load"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={loadValue}
            aria-invalid={loadError ? true : undefined}
            aria-describedby={loadError ? "load-error" : "load-help"}
            onChange={(event) => onLoadChange(sanitizeLoadInput(event.target.value))}
            onFocus={() => setLoadFocused(true)}
            onBlur={() => { setLoadFocused(false); onFieldBlur?.("loadLb"); }}
            className={`${FORM_INPUT_CLASS} min-w-0 pr-11 ${
              loadError ? "border-red-400" : ""
            }`}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-600"
          >
            lb
          </span>
        </div>
        {loadError ? (
          <p id="load-error" role="alert" className={ERROR_TEXT}>
            {loadError}
          </p>
        ) : (
          <p id="load-help" className={HELP_TEXT}>
            Up to 80,000 lb. Loads above 30,000 lb and 40,000 lb increase wind
            risk.
          </p>
        )}
      </div>

      <fieldset>
        <legend className={`${LABEL_TEXT} mb-1.5`}>Checkpoint spacing</legend>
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
        <p className={HELP_TEXT}>Weather is checked at each checkpoint’s ETA.</p>
      </fieldset>
    </div>
  );
}
