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
  score: RiskScore;
  hex: string;
  chipClass: string;
}

export const RISK_META: Record<RiskLevel, RiskMeta> = {
  low: {
    label: "Low",
    score: 0,
    hex: "#0f766e",
    chipClass: "border-teal-200 bg-teal-50 text-teal-800",
  },
  moderate: {
    label: "Moderate",
    score: 1,
    hex: "#d97706",
    chipClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  high: {
    label: "High",
    score: 2,
    hex: "#ea580c",
    chipClass: "border-orange-200 bg-orange-50 text-orange-800",
  },
  severe: {
    label: "Severe",
    score: 3,
    hex: "#dc2626",
    chipClass: "border-red-200 bg-red-50 text-red-800",
  },
  no_travel: {
    label: "No Travel",
    score: 4,
    hex: "#581c87",
    chipClass: "border-purple-200 bg-purple-50 text-purple-900",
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
