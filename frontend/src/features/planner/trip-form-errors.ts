import type { FormFieldErrors, FormFieldKey } from "./trip-form-validation";
import type { PlanErrorInfo } from "./use-planner";

const FIELD_IDS: Record<FormFieldKey, string> = {
  origin: "origin",
  destination: "destination",
  departureLocal: "departure-date",
  loadLb: "load",
  intervalMiles: "__interval__",
};

export function serverErrorsFrom(planError: PlanErrorInfo | null): FormFieldErrors {
  if (!planError?.fields) {
    return {};
  }
  const mapped: FormFieldErrors = {};
  for (const [field, messages] of Object.entries(planError.fields)) {
    const key: FormFieldKey | null = field.startsWith("origin")
      ? "origin"
      : field.startsWith("destination")
        ? "destination"
        : field.startsWith("departure")
          ? "departureLocal"
          : field.startsWith("load")
            ? "loadLb"
            : field.startsWith("interval")
              ? "intervalMiles"
              : null;
    if (key) {
      mapped[key] = messages.join(" ");
    }
  }
  return mapped;
}

export function firstErrorKey(errors: FormFieldErrors): FormFieldKey | null {
  const order: FormFieldKey[] = [
    "origin",
    "destination",
    "departureLocal",
    "loadLb",
    "intervalMiles",
  ];
  return order.find((key) => Boolean(errors[key])) ?? null;
}

export function focusField(key: FormFieldKey) {
  const target =
    key === "intervalMiles"
      ? document.querySelector<HTMLInputElement>('input[name="interval"]')
      : document.getElementById(FIELD_IDS[key]);
  target?.focus();
}

export function withoutKey(
  errors: FormFieldErrors,
  key: string,
): FormFieldErrors {
  if (!(key in errors)) {
    return errors;
  }
  const next = { ...errors };
  delete next[key as keyof FormFieldErrors];
  return next;
}

export function withKeyError(
  errors: FormFieldErrors,
  key: FormFieldKey,
  message: string | undefined,
): FormFieldErrors {
  const next = withoutKey(errors, key);
  if (message) {
    next[key] = message;
  }
  return next;
}
