import { RISK_LEVELS, RISK_META } from "../domain/risk";

interface RiskLegendProps {
  className?: string;
}

export function RiskLegend({ className = "" }: RiskLegendProps) {
  return (
    <ul
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`}
      aria-label="Weather risk legend"
    >
      {RISK_LEVELS.map((level) => {
        const meta = RISK_META[level];
        return (
          <li
            key={level}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
          >
            <span
              className="flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold leading-none"
              style={{ backgroundColor: meta.hex, color: meta.onHex }}
              aria-hidden="true"
            >
              {meta.code}
            </span>
            {meta.label}
          </li>
        );
      })}
    </ul>
  );
}
