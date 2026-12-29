import { describe, expect, it } from "vitest";
import {
  DEFAULT_FORM_DRAFT,
  type FormDraft,
} from "./planner-form-storage";
import { EXAMPLE_DESTINATION, EXAMPLE_ORIGIN } from "./sample-trip";
import { validateDraft } from "./trip-form-validation";

function draft(overrides: Partial<FormDraft> = {}): FormDraft {
  return {
    ...DEFAULT_FORM_DRAFT,
    origin: EXAMPLE_ORIGIN,
    destination: EXAMPLE_DESTINATION,
    ...overrides,
  };
}

describe("validateDraft", () => {
  it("requires an origin and destination", () => {
    const result = validateDraft({ ...DEFAULT_FORM_DRAFT });

    expect(result.payload).toBeNull();
    expect(result.error).toMatch(/origin and destination/i);
  });

  it("rejects missing, negative, and non-numeric load values", () => {
    expect(validateDraft(draft({ loadLb: "" })).error).toMatch(/load weight/i);
    expect(validateDraft(draft({ loadLb: "-5" })).error).toMatch(/load weight/i);
    expect(validateDraft(draft({ loadLb: "abc" })).error).toMatch(/load weight/i);
  });

  it("builds a plan payload with trimmed optional departure", () => {
    const result = validateDraft(
      draft({ departureLocal: "2026-12-29T09:30", loadLb: "42000", intervalMiles: 50 }),
    );

    expect(result.error).toBeNull();
    expect(result.payload).toEqual({
      origin: EXAMPLE_ORIGIN,
      destination: EXAMPLE_DESTINATION,
      departure_local: "2026-12-29T09:30",
      load_lb: 42_000,
      interval_mi: 50,
    });
  });

  it("sends null when departure is blank", () => {
    const result = validateDraft(draft({ departureLocal: "  " }));

    expect(result.payload?.departure_local).toBeNull();
  });
});
