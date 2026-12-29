import { describe, expect, it } from "vitest";
import {
  formatArrival,
  formatDeparture,
  formatDuration,
  formatHeatmapTimestamp,
  formatLoadPounds,
  formatMiles,
  formatWeatherValue,
} from "./format";

function normalize(value: string): string {
  return value.replace(/[\u202f\u00a0]/g, " ");
}

describe("format helpers", () => {
  it("formats durations with hours and minutes", () => {
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(60)).toBe("1h 00m");
    expect(formatDuration(620)).toBe("10h 20m");
  });

  it("formats miles with rounding and thousands separators", () => {
    expect(formatMiles(0)).toBe("0 mi");
    expect(formatMiles(12.34)).toBe("12.3 mi");
    expect(formatMiles(1200)).toBe("1,200 mi");
  });

  it("formats load weight and weather values", () => {
    expect(formatLoadPounds(42_000)).toBe("42,000 lb");
    expect(formatWeatherValue(0.1, 2)).toBe("0.10");
  });

  it("formats UTC instants in the origin timezone", () => {
    const iso = "2026-12-29T17:00:00Z";

    expect(normalize(formatDeparture(iso, "America/Denver"))).toContain(
      "Tue, Dec 29, 10:00 AM",
    );
  });

  it("formats arrival and heatmap timestamps", () => {
    expect(
      normalize(formatArrival("2026-12-30T03:00:00Z", "America/Denver")),
    ).toBe("Dec 29, 8:00 PM");
    expect(
      normalize(
        formatHeatmapTimestamp("2026-12-29T17:00:00Z", "America/Denver"),
      ),
    ).toContain("10:00 AM");
  });

  it("returns the raw value for an invalid date", () => {
    expect(formatArrival("not-a-date", "America/Denver")).toBe("not-a-date");
  });
});
