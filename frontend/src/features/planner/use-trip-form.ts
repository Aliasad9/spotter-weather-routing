import { useEffect, useState, type FormEvent } from "react";
import {
  loadFormDraft,
  saveFormDraft,
  type FormDraft,
} from "./planner-form-storage";
import type { PlanRequestPayload } from "./planner-types";
import {
  EXAMPLE_DESTINATION,
  EXAMPLE_ORIGIN,
  EXAMPLE_PAYLOAD,
} from "./sample-trip";
import {
  firstErrorKey,
  focusField,
  serverErrorsFrom,
  withKeyError,
  withoutKey,
} from "./trip-form-errors";
import {
  hasDraftContent,
  validateDraft,
  type FormFieldErrors,
  type FormFieldKey,
} from "./trip-form-validation";
import type { PlanErrorInfo, PlanStatus } from "./use-planner";

interface TripFormOptions {
  planStatus: PlanStatus;
  planError: PlanErrorInfo | null;
  onPlan: (payload: PlanRequestPayload) => void;
  onDraftChange?: (draft: FormDraft) => void;
}

export function useTripForm({
  planStatus,
  planError,
  onPlan,
  onDraftChange,
}: TripFormOptions) {
  const [draft, setDraft] = useState<FormDraft>(() => loadFormDraft());
  const [localErrors, setLocalErrors] = useState<FormFieldErrors>({});
  const [serverErrors, setServerErrors] = useState<FormFieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<FormFieldKey, boolean>>>(
    {},
  );
  const [pendingExample, setPendingExample] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [editBaseline, setEditBaseline] = useState<FormDraft | null>(null);
  const isLoading = planStatus === "loading";

  useEffect(() => {
    saveFormDraft(draft);
    onDraftChange?.(draft);
  }, [draft, onDraftChange]);

  useEffect(() => {
    setCollapsed(planStatus === "ready");
    if (planStatus !== "ready") {
      setEditBaseline(null);
    }
  }, [planStatus]);

  useEffect(() => {
    const mapped = serverErrorsFrom(planError);
    setServerErrors(mapped);
    if (!planError) {
      return;
    }
    const first = firstErrorKey(mapped);
    requestAnimationFrame(() => {
      if (first) {
        focusField(first);
      } else {
        document.getElementById("form-error-banner")?.focus();
      }
    });
  }, [planError]);

  const errors: FormFieldErrors = { ...localErrors, ...serverErrors };
  const hasMappedServerError = Object.values(serverErrors).some(Boolean);
  const generalError =
    planStatus === "error" && planError && !hasMappedServerError
      ? planError.message
      : null;

  function fieldError(nextDraft: FormDraft, key: FormFieldKey) {
    return validateDraft(nextDraft, {
      originTimezone: nextDraft.origin?.timezone,
    }).errors[key];
  }

  function update<K extends keyof FormDraft>(key: K, value: FormDraft[K]) {
    const fieldKey = key as FormFieldKey;
    const next = { ...draft, [key]: value };
    setDraft(next);
    setServerErrors((previous) => withoutKey(previous, key));
    const shouldValidate =
      Boolean(touched[fieldKey]) || Boolean(localErrors[fieldKey]);
    if (key === "loadLb" && shouldValidate) {
      const error = fieldError(next, "loadLb");
      setLocalErrors((previous) => withKeyError(previous, "loadLb", error));
    } else {
      setLocalErrors((previous) => withoutKey(previous, key));
    }
  }

  function blurField(key: FormFieldKey) {
    setTouched((previous) => ({ ...previous, [key]: true }));
    const error = fieldError(draft, key);
    setLocalErrors((previous) => withKeyError(previous, key, error));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) {
      return;
    }
    const result = validateDraft(draft, {
      originTimezone: draft.origin?.timezone,
    });
    setLocalErrors(result.errors);
    if (!result.payload) {
      const first = firstErrorKey(result.errors);
      if (first) {
        requestAnimationFrame(() => focusField(first));
      }
      return;
    }
    setServerErrors({});
    setPendingExample(false);
    onPlan(result.payload);
  }

  function applyExample() {
    setDraft({
      origin: { ...EXAMPLE_ORIGIN, timezone: null },
      destination: { ...EXAMPLE_DESTINATION, timezone: null },
      departureLocal: "",
      loadLb: "42000",
      intervalMiles: 25,
    });
    setLocalErrors({});
    setServerErrors({});
    setTouched({});
    setPendingExample(false);
    setEditBaseline(null);
    onPlan(EXAMPLE_PAYLOAD);
  }

  function requestExample() {
    if (isLoading) {
      return;
    }
    if (hasDraftContent(draft)) {
      setPendingExample(true);
      return;
    }
    applyExample();
  }

  function startEditing() {
    setEditBaseline(draft);
    setPendingExample(false);
    setCollapsed(false);
  }

  function cancelEditing() {
    if (!editBaseline) {
      return;
    }
    setDraft(editBaseline);
    setLocalErrors({});
    setServerErrors({});
    setTouched({});
    setPendingExample(false);
    setEditBaseline(null);
    setCollapsed(true);
  }

  return {
    draft,
    errors,
    generalError,
    isLoading,
    collapsed,
    pendingExample,
    canCancelEdit: planStatus === "ready" && editBaseline !== null,
    update,
    submit,
    applyExample,
    requestExample,
    dismissExample: () => setPendingExample(false),
    startEditing,
    cancelEditing,
    blurField,
  };
}
