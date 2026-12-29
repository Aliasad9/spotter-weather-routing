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
            className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600"
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: meta.hex }}
              aria-hidden="true"
            />
            {meta.label}
          </li>
        );
      })}
    </ul>
  );
}
