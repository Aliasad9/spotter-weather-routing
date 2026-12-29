import type { IntervalMiles } from "./planner-types";
import { CHECKPOINT_INTERVALS, FORM_INPUT_CLASS } from "./trip-form-validation";

interface TripDetailsFieldsProps {
  departureLocal: string;
  loadLb: string;
  intervalMiles: IntervalMiles;
  onDepartureChange: (value: string) => void;
  onLoadChange: (value: string) => void;
  onIntervalChange: (value: IntervalMiles) => void;
}

export function TripDetailsFields({
  departureLocal,
  loadLb,
  intervalMiles,
  onDepartureChange,
  onLoadChange,
  onIntervalChange,
}: TripDetailsFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="departure"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500"
          >
            Departure at origin
          </label>
          <input
            id="departure"
            type="datetime-local"
            value={departureLocal}
            onChange={(event) => onDepartureChange(event.target.value)}
            className={FORM_INPUT_CLASS}
          />
          <p className="mt-1 text-[11px] leading-4 text-slate-400">
            Optional. Blank = next full hour.
          </p>
        </div>
        <div>
          <label
            htmlFor="load"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500"
          >
            Load weight
          </label>
          <div className="relative">
            <input
              id="load"
              type="number"
              inputMode="decimal"
              min={0}
              max={1_000_000}
              step="any"
              value={loadLb}
              onChange={(event) => onLoadChange(event.target.value)}
              className={`${FORM_INPUT_CLASS} pr-10`}
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
              lb
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-4 text-slate-400">
            Load overrides apply above 30k / 40k lb.
          </p>
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          Weather checkpoints
        </legend>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
          {CHECKPOINT_INTERVALS.map((interval) => {
            const selected = intervalMiles === interval;
            return (
              <label
                key={interval}
                className={`flex cursor-pointer items-center justify-center rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                  selected
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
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
        <p className="mt-1 text-[11px] leading-4 text-slate-400">
          Weather is sampled at each checkpoint’s estimated arrival time.
        </p>
      </fieldset>
    </>
  );
}
