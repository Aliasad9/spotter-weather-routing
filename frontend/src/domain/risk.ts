export type RiskLevel = "low" | "moderate" | "high" | "severe" | "no_travel";

export type RiskScore = 0 | 1 | 2 | 3 | 4;

export const RISK_LEVELS: readonly RiskLevel[] = [
  "low",
  "moderate",
  "high",
  "severe",
  "no_travel",
];

interface RiskMeta {
  label: string;
  code: string;
  score: RiskScore;
  hex: string;
  onHex: string;
  chipClass: string;
  textClass: string;
}

export const RISK_META: Record<RiskLevel, RiskMeta> = {
  low: {
    label: "Low",
    code: "L",
    score: 0,
    hex: "#2563eb",
    onHex: "#ffffff",
    chipClass: "border-blue-200 bg-blue-50 text-blue-800",
    textClass: "text-slate-700",
  },
  moderate: {
    label: "Moderate",
    code: "M",
    score: 1,
    hex: "#f59e0b",
    onHex: "#0f172a",
    chipClass: "border-amber-200 bg-amber-50 text-amber-900",
    textClass: "text-amber-800",
  },
  high: {
    label: "High",
    code: "H",
    score: 2,
    hex: "#c2410c",
    onHex: "#ffffff",
    chipClass: "border-orange-200 bg-orange-50 text-orange-900",
    textClass: "text-orange-800",
  },
  severe: {
    label: "Severe",
    code: "S",
    score: 3,
    hex: "#991b1b",
    onHex: "#ffffff",
    chipClass: "border-red-200 bg-red-50 text-red-900",
    textClass: "text-red-800",
  },
  no_travel: {
    label: "No Travel",
    code: "X",
    score: 4,
    hex: "#3b0764",
    onHex: "#ffffff",
    chipClass: "border-purple-200 bg-purple-50 text-purple-950",
    textClass: "text-purple-950",
  },
};

export function riskMeta(level: RiskLevel): RiskMeta {
  return RISK_META[level];
}

export function isRiskScore(value: number): value is RiskScore {
  return Number.isInteger(value) && value >= 0 && value <= 4;
}

export function isRiskLevel(value: unknown): value is RiskLevel {
  return typeof value === "string" && (RISK_LEVELS as readonly string[]).includes(value);
}
