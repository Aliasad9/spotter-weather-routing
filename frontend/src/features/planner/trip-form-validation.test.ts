import { describe, expect, it } from "vitest";
import {
  DEFAULT_FORM_DRAFT,
  type FormDraft,
} from "./planner-form-storage";
import { EXAMPLE_DESTINATION, EXAMPLE_ORIGIN } from "./sample-trip";
import {
  hasDraftContent,
  isDraftStale,
  validateDraft,
  validateLoadLb,
} from "./trip-form-validation";

const NOW = new Date("2026-12-29T16:00:00Z");
const OPTIONS = { now: NOW, originTimezone: "America/Denver" };

function draft(overrides: Partial<FormDraft> = {}): FormDraft {
  return {
    ...DEFAULT_FORM_DRAFT,
    origin: { ...EXAMPLE_ORIGIN, timezone: "America/Denver" },
    destination: { ...EXAMPLE_DESTINATION, timezone: "America/Chicago" },
    ...overrides,
  };
}

describe("validateDraft", () => {
  it("reports missing origin and destination separately", () => {
    const result = validateDraft({ ...DEFAULT_FORM_DRAFT }, OPTIONS);

    expect(result.payload).toBeNull();
    expect(result.errors.origin).toMatch(/origin/i);
    expect(result.errors.destination).toMatch(/destination/i);
  });

  it("rejects missing, negative, and non-numeric load values and allows heavy loads", () => {
    expect(validateDraft(draft({ loadLb: "" }), OPTIONS).errors.loadLb).toMatch(
      /load weight/i,
    );
    expect(validateDraft(draft({ loadLb: "-5" }), OPTIONS).errors.loadLb).toMatch(
      /load weight/i,
    );
    expect(validateDraft(draft({ loadLb: "abc" }), OPTIONS).errors.loadLb).toMatch(
      /load weight/i,
    );
    expect(validateLoadLb("42,000")).toBeUndefined();
    expect(validateLoadLb("42,000.5")).toBeUndefined();
    expect(validateLoadLb("120000")).toBeUndefined();
  });

  it("builds a payload without timezone fields and keeps departure local", () => {
    const result = validateDraft(
      draft({ departureLocal: "2026-12-29T09:30", loadLb: "42000.5", intervalMiles: 50 }),
      OPTIONS,
    );

    expect(result.errors).toEqual({});
    expect(result.payload).toEqual({
      origin: {
        label: EXAMPLE_ORIGIN.label,
        lat: EXAMPLE_ORIGIN.lat,
        lon: EXAMPLE_ORIGIN.lon,
      },
      destination: {
        label: EXAMPLE_DESTINATION.label,
        lat: EXAMPLE_DESTINATION.lat,
        lon: EXAMPLE_DESTINATION.lon,
      },
      departure_local: "2026-12-29T09:30",
      load_lb: 42_000.5,
      interval_mi: 50,
    });
  });

  it("sends null when departure is blank", () => {
    const result = validateDraft(draft({ departureLocal: "  " }), OPTIONS);

    expect(result.payload?.departure_local).toBeNull();
  });

  it("validates departure against origin-local bounds", () => {
    expect(
      validateDraft(draft({ departureLocal: "2026-12-29T08:59" }), OPTIONS).errors
        .departureLocal,
    ).toMatch(/future/i);
    expect(
      validateDraft(draft({ departureLocal: "2027-01-12T10:00" }), OPTIONS).errors
        .departureLocal,
    ).toMatch(/16-day forecast window/i);
    expect(
      validateDraft(draft({ departureLocal: "2026-02-30T10:00" }), OPTIONS).errors
        .departureLocal,
    ).toMatch(/valid departure/i);
  });

  it("rejects identical origin and destination", () => {
    const result = validateDraft(
      draft({ destination: { ...EXAMPLE_ORIGIN, timezone: "America/Denver" } }),
      OPTIONS,
    );

    expect(result.payload).toBeNull();
    expect(result.errors.destination).toMatch(/different places/i);
  });
});

describe("draft helpers", () => {
  it("detects draft content and stale submissions", () => {
    expect(hasDraftContent(DEFAULT_FORM_DRAFT)).toBe(false);
    expect(hasDraftContent(draft())).toBe(true);

    const payload = {
      origin: EXAMPLE_ORIGIN,
      destination: EXAMPLE_DESTINATION,
      departure_local: null,
      load_lb: 42_000,
      interval_mi: 25 as const,
    };
    expect(isDraftStale(draft(), payload)).toBe(false);
    expect(isDraftStale(draft({ loadLb: "48000" }), payload)).toBe(true);
    expect(
      isDraftStale(draft({ departureLocal: "2026-12-29T10:00" }), payload),
    ).toBe(true);
  });
});
