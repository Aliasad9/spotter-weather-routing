import { describe, expect, it } from "vitest";
import {
  combineDepartureLocal,
  departureWindow,
  splitDepartureLocal,
  validateDepartureLocal,
} from "./departure-window";

const NOW = new Date("2026-12-29T16:00:00Z");

describe("departure window", () => {
  it("computes origin-local bounds for the next 13 days", () => {
    const window = departureWindow(NOW, "America/Denver");

    expect(window.minLocal).toBe("2026-12-29T09:00");
    expect(window.maxLocal).toBe("2027-01-11T09:00");
    expect(window.maxDateLabel).toBe("Jan 11, 2027");
  });

  it("accepts blank or in-window departures", () => {
    expect(validateDepartureLocal("", "America/Denver", NOW)).toBeNull();
    expect(
      validateDepartureLocal("2026-12-29T09:00", "America/Denver", NOW),
    ).toBeNull();
    expect(
      validateDepartureLocal("2027-01-11T09:00", "America/Denver", NOW),
    ).toBeNull();
  });

  it("rejects past, beyond-window, and impossible dates", () => {
    expect(
      validateDepartureLocal("2026-12-29T08:59", "America/Denver", NOW),
    ).toMatch(/future/i);
    expect(
      validateDepartureLocal("2027-01-11T09:01", "America/Denver", NOW),
    ).toMatch(/16-day forecast window/i);
    expect(
      validateDepartureLocal("2026-02-30T10:00", "America/Denver", NOW),
    ).toMatch(/valid departure/i);
  });

  it("splits and combines date and time parts", () => {
    expect(splitDepartureLocal("2026-12-30T10:45")).toEqual({
      date: "2026-12-30",
      time: "10:45",
    });
    expect(splitDepartureLocal("2026-12-30T")).toEqual({
      date: "2026-12-30",
      time: "",
    });
    expect(splitDepartureLocal("")).toEqual({ date: "", time: "" });
    expect(combineDepartureLocal("2026-12-30", "10:45")).toBe(
      "2026-12-30T10:45",
    );
    expect(combineDepartureLocal("2026-12-30", "")).toBe("2026-12-30T");
    expect(combineDepartureLocal("", "")).toBe("");
  });

  it("asks for both parts when only date or time is set", () => {
    expect(
      validateDepartureLocal("2026-12-30T", "America/Denver", NOW),
    ).toMatch(/both a date and a time/i);
    expect(
      validateDepartureLocal("T10:00", "America/Denver", NOW),
    ).toMatch(/both a date and a time/i);
  });
});
