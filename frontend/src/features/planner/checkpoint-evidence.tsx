import { Disclosure } from "../../components/disclosure";
import { RiskBadge } from "../../components/risk-badge";
import { formatArrival, formatMiles, formatWeatherValue } from "../../domain/format";
import { RISK_META } from "../../domain/risk";
import type { RoutePlan } from "./planner-types";

interface CheckpointEvidenceProps {
  route: RoutePlan;
  timeZone: string;
}

export function CheckpointEvidence({ route, timeZone }: CheckpointEvidenceProps) {
  return (
    <Disclosure
      title={`Checkpoint evidence for Option ${route.rank}`}
      meta={`${route.checkpoints.length} checkpoints`}
    >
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
                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate-600">
                    Wind
                  </dt>
                  <dd className="mt-1">
                    <span className="block text-sm font-semibold leading-5 tabular-nums text-slate-900">
                      {formatWeatherValue(checkpoint.weather.wind_mph, 1)} mph
                    </span>
                    <span className="mt-1 block">
                      <RiskBadge level={risk.wind_adjusted} />
                    </span>
                    {risk.wind_adjusted !== risk.wind ? (
                      <span className="mt-0.5 block text-xs leading-4 text-slate-600">
                        Base: {RISK_META[risk.wind].label}
                      </span>
                    ) : null}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate-600">
                    Rain
                  </dt>
                  <dd className="mt-1">
                    <span className="block text-sm font-semibold leading-5 tabular-nums text-slate-900">
                      {formatWeatherValue(checkpoint.weather.rain_in_hr, 2)} in/hr
                    </span>
                    <span className="mt-1 block">
                      <RiskBadge level={risk.rain} />
                    </span>
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate-600">
                    Snowfall
                  </dt>
                  <dd className="mt-1">
                    <span className="block text-sm font-semibold leading-5 tabular-nums text-slate-900">
                      {formatWeatherValue(checkpoint.weather.snow_in_hr, 2)} in/hr
                    </span>
                    <span className="mt-1 block">
                      <RiskBadge level={risk.snow} />
                    </span>
                  </dd>
                </div>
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
