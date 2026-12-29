import { describe, expect, it } from "vitest";
import { departureWindow, validateDepartureLocal } from "./departure-window";

const NOW = new Date("2026-12-29T16:00:00Z");

describe("departure window", () => {
  it("computes origin-local bounds for the next 11 days", () => {
    const window = departureWindow(NOW, "America/Denver");

    expect(window.minLocal).toBe("2026-12-29T09:00");
    expect(window.maxLocal).toBe("2027-01-09T09:00");
    expect(window.maxDateLabel).toBe("Jan 9, 2027");
  });

  it("accepts blank or in-window departures", () => {
    expect(validateDepartureLocal("", "America/Denver", NOW)).toBeNull();
    expect(
      validateDepartureLocal("2026-12-29T09:00", "America/Denver", NOW),
    ).toBeNull();
    expect(
      validateDepartureLocal("2027-01-09T09:00", "America/Denver", NOW),
    ).toBeNull();
  });

  it("rejects past, beyond-window, and impossible dates", () => {
    expect(
      validateDepartureLocal("2026-12-29T08:59", "America/Denver", NOW),
    ).toMatch(/future/i);
    expect(
      validateDepartureLocal("2027-01-09T09:01", "America/Denver", NOW),
    ).toMatch(/next 11 days/i);
    expect(
      validateDepartureLocal("2026-02-30T10:00", "America/Denver", NOW),
    ).toMatch(/valid departure/i);
  });
});
