import { describe, expect, it } from "vitest";
import {
  formatArrival,
  formatArrivalParts,
  formatDeparture,
  formatDuration,
  formatHeatmapTimestamp,
  formatLoadInput,
  formatLoadPounds,
  formatMiles,
  formatPlaceSubtitle,
  formatTimeZoneLabel,
  formatWeatherValue,
} from "./format";

function normalize(value: string): string {
  return value.replace(/[\u202f\u00a0]/g, " ");
}

describe("format helpers", () => {
  it("formats durations, miles, and weights", () => {
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(60)).toBe("1h 00m");
    expect(formatDuration(620)).toBe("10h 20m");
    expect(formatMiles(0)).toBe("0 mi");
    expect(formatMiles(12.34)).toBe("12.3 mi");
    expect(formatMiles(1200)).toBe("1,200 mi");
    expect(formatLoadPounds(42_000)).toBe("42,000 lb");
    expect(formatLoadPounds(42_000.5)).toBe("42,000.5 lb");
    expect(formatLoadInput("42000")).toBe("42,000");
    expect(formatLoadInput("42000.5")).toBe("42,000.5");
    expect(formatLoadInput("")).toBe("");
    expect(formatWeatherValue(0.1, 2)).toBe("0.10");
  });

  it("formats UTC instants with timezone abbreviations", () => {
    const iso = "2026-12-29T17:00:00Z";

    expect(normalize(formatDeparture(iso, "America/Denver"))).toContain(
      "Tue, Dec 29, 10:00 AM MST",
    );
    expect(
      normalize(formatArrival("2026-12-30T03:00:00Z", "America/Denver")),
    ).toBe("Dec 29, 8:00 PM MST");
    expect(
      formatArrivalParts("2026-12-30T03:00:00Z", "America/Denver"),
    ).toEqual({
      date: "Dec 29",
      time: normalize("8:00 PM MST"),
    });
    expect(
      normalize(
        formatHeatmapTimestamp("2026-12-29T17:00:00Z", "America/Denver"),
      ),
    ).toContain("10:00 AM MST");
  });

  it("returns the raw value for an invalid date", () => {
    expect(formatArrival("not-a-date", "America/Denver")).toBe("not-a-date");
  });

  it("formats friendly place subtitles without raw IANA identifiers", () => {
    expect(formatPlaceSubtitle("locality", "America/Los_Angeles")).toBe(
      "City · PST",
    );
    expect(formatTimeZoneLabel("America/Los_Angeles")).toContain("Pacific");
    expect(formatPlaceSubtitle("", null)).toBe("");
  });
});
