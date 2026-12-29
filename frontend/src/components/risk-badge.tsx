import { RISK_META, type RiskLevel } from "../domain/risk";

interface RiskBadgeProps {
  level: RiskLevel;
  prefix?: string;
  className?: string;
}

export function RiskBadge({ level, prefix, className = "" }: RiskBadgeProps) {
  const meta = RISK_META[level];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-4 ${meta.chipClass} ${className}`}
    >
      {prefix ? <span className="font-medium opacity-70">{prefix}</span> : null}
      {meta.label}
    </span>
  );
}
