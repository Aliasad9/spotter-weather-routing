import {
  isRiskLevel,
  isRiskScore,
  type RiskLevel,
  type RiskScore,
} from "../domain/risk";

export class ResponseShapeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResponseShapeError";
  }
}

export function asRecord(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ResponseShapeError(`${field} must be an object.`);
  }
  return value as Record<string, unknown>;
}

export function asArray(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new ResponseShapeError(`${field} must be a list.`);
  }
  return value;
}

export function asString(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new ResponseShapeError(`${field} must be a string.`);
  }
  return value;
}

export function asNullableString(value: unknown, field: string): string | null {
  if (value === null) {
    return null;
  }
  return asString(value, field);
}

export function asNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ResponseShapeError(`${field} must be a finite number.`);
  }
  return value;
}

export function asInteger(value: unknown, field: string): number {
  const number = asNumber(value, field);
  if (!Number.isInteger(number)) {
    throw new ResponseShapeError(`${field} must be an integer.`);
  }
  return number;
}

export function asBoolean(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") {
    throw new ResponseShapeError(`${field} must be a boolean.`);
  }
  return value;
}

export function asRiskLevel(value: unknown, field: string): RiskLevel {
  if (!isRiskLevel(value)) {
    throw new ResponseShapeError(`${field} must be a valid risk level.`);
  }
  return value;
}

export function asRiskScore(value: unknown, field: string): RiskScore {
  const score = asNumber(value, field);
  if (!isRiskScore(score)) {
    throw new ResponseShapeError(`${field} must be a risk score from 0 to 4.`);
  }
  return score;
}
