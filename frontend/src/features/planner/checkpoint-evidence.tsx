import { Disclosure } from "../../components/disclosure";
import { RiskBadge } from "../../components/risk-badge";
import { formatArrival, formatMiles, formatWeatherValue } from "../../domain/format";
import { RISK_LEVELS, RISK_META, type RiskLevel } from "../../domain/risk";
import type { RoutePlan } from "./planner-types";

interface CheckpointEvidenceProps {
  route: RoutePlan;
  timeZone: string;
}

interface ConditionCellProps {
  label: string;
  value: string;
  level: RiskLevel;
  note?: string;
}

function RiskDot({
  level,
  label,
  small = false,
}: {
  level: RiskLevel;
  label?: string;
  small?: boolean;
}) {
  const meta = RISK_META[level];
  const size = small ? "h-2 w-2" : "h-1.5 w-1.5";
  const className = `inline-block ${size} shrink-0 rounded-full ring-1 ring-slate-900/10`;

  if (!label) {
    return (
      <span
        aria-hidden="true"
        className={className}
        style={{ backgroundColor: meta.hex }}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={`${label}: ${meta.label}`}
      title={meta.label}
      className={className}
      style={{ backgroundColor: meta.hex }}
    />
  );
}

function ConditionCell({ label, value, level, note }: ConditionCellProps) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate-600">
        {label}
      </dt>
      <dd className="mt-1">
        <span className="flex items-center gap-1.5">
          <span className="text-sm font-semibold leading-5 tabular-nums text-slate-900">
            {value}
          </span>
          <RiskDot level={level} label={label} />
        </span>
        {note ? (
          <span className="mt-0.5 block text-xs leading-4 text-slate-600">
            {note}
          </span>
        ) : null}
      </dd>
    </div>
  );
}

function RiskKey() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-200 bg-white px-3 py-2 text-xs leading-4 text-slate-600">
      <span className="font-semibold text-slate-700">Risk key</span>
      {RISK_LEVELS.map((level) => (
        <span key={level} className="inline-flex items-center gap-1.5">
          <RiskDot level={level} small />
          {RISK_META[level].label}
        </span>
      ))}
    </div>
  );
}

export function CheckpointEvidence({ route, timeZone }: CheckpointEvidenceProps) {
  return (
    <Disclosure
      title={`Checkpoint evidence for Option ${route.rank}`}
      meta={`${route.checkpoints.length} checkpoints`}
    >
      <RiskKey />
      <ol className="max-h-80 space-y-2 overflow-y-auto bg-slate-50/60 p-3">
        {route.checkpoints.map((checkpoint) => {
          const risk = checkpoint.risk;
          const title =
            checkpoint.index === 0
              ? "Origin departure"
              : `Checkpoint ${checkpoint.index} · ${formatMiles(checkpoint.distance_mi)} from origin`;
          const coverage =
            checkpoint.segment_miles > 0
              ? `Covers previous ${formatMiles(checkpoint.segment_miles)}`
              : "Starting checkpoint";

          return (
            <li
              key={checkpoint.index}
              className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 text-sm font-semibold leading-5 text-slate-900">
                  {title}
                </p>
                <RiskBadge level={risk.overall} className="shrink-0" />
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs leading-5 text-slate-600">
                <span>ETA {formatArrival(checkpoint.eta_utc, timeZone)}</span>
                <span aria-hidden="true">·</span>
                <span>{coverage}</span>
              </p>
              <dl className="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5">
                <ConditionCell
                  label="Wind"
                  value={`${formatWeatherValue(checkpoint.weather.wind_mph, 1)} mph`}
                  level={risk.wind_adjusted}
                  note={
                    risk.wind_adjusted !== risk.wind
                      ? `Base: ${RISK_META[risk.wind].label}`
                      : undefined
                  }
                />
                <ConditionCell
                  label="Rain"
                  value={`${formatWeatherValue(checkpoint.weather.rain_in_hr, 2)} in/hr`}
                  level={risk.rain}
                />
                <ConditionCell
                  label="Snowfall"
                  value={`${formatWeatherValue(checkpoint.weather.snow_in_hr, 2)} in/hr`}
                  level={risk.snow}
                />
              </dl>
              {risk.load_rule ? (
                <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs leading-5 text-amber-950">
                  Load rule applied: {risk.load_rule}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </Disclosure>
  );
}
