import { RiskLegend } from "../../components/risk-legend";
import { routeDelta } from "./route-delta";
import type { RoutePlan } from "./planner-types";
import { RiskBar } from "./risk-bar";

interface RouteDetailProps {
  selected: RoutePlan;
  recommended: RoutePlan;
  reasons: string[];
  onSelectRecommended: () => void;
}

export function RouteDetail({
  selected,
  recommended,
  reasons,
  onSelectRecommended,
}: RouteDetailProps) {
  const isRecommended = selected.id === recommended.id;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <h3 className="text-sm font-semibold text-slate-900">
        {isRecommended
          ? `Why Option ${selected.rank} is recommended`
          : `Option ${selected.rank} vs recommended Option ${recommended.rank}`}
      </h3>

      {isRecommended ? (
        <ul className="mt-2 space-y-1.5">
          {reasons.map((reason) => (
            <li
              key={reason}
              className="flex items-start gap-1.5 text-xs leading-5 text-slate-700"
            >
              <svg
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                aria-hidden="true"
              >
                <path
                  d="m5 12.5 4.5 4.5L19 7.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{reason}</span>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="mt-2 text-xs leading-5 text-slate-700">
            Compared with the recommended Option {recommended.rank}, this option
            differs by:
          </p>
          <ul className="mt-2 space-y-1.5">
            {routeDelta(selected, recommended).map((item) => (
              <li
                key={item}
                className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium leading-5 text-amber-950"
              >
                {item}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={onSelectRecommended}
            className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-teal-300 bg-teal-50 px-3 text-xs font-semibold text-teal-900 transition hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
          >
            Return to recommended Option {recommended.rank}
          </button>
        </>
      )}

      <div className="mt-3 border-t border-slate-100 pt-3">
        <p className="text-xs font-medium text-slate-600">Risk mix on this route</p>
        <div className="mt-1.5">
          <RiskBar summary={selected.summary} />
        </div>
        <RiskLegend className="mt-2" />
      </div>
    </section>
  );
}
