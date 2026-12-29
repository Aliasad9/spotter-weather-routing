import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeRoutePlan } from "../../test/planner-fixtures";
import { CheckpointEvidence } from "./checkpoint-evidence";

describe("CheckpointEvidence", () => {
  it("lists each checkpoint with weather, risk, and load rules", () => {
    render(
      <CheckpointEvidence route={makeRoutePlan()} timeZone="America/Denver" />,
    );

    const summary = screen.getByText("Checkpoint evidence for Option 1");
    fireEvent.click(summary);

    expect(screen.getByText(/2 checkpoints/)).toBeTruthy();
    expect(screen.getByText("Risk key")).toBeTruthy();
    expect(screen.getByText("Origin departure")).toBeTruthy();
    expect(screen.getByText(/Checkpoint 1 · 25 mi from origin/)).toBeTruthy();
    expect(screen.getByText(/Load rule applied:/)).toBeTruthy();
    expect(screen.getByText(/ETA Dec 29, 10:30 AM MST/)).toBeTruthy();
    expect(screen.getByText(/Covers 25 mi around checkpoint/)).toBeTruthy();
    expect(screen.getAllByText("Wind")).toHaveLength(2);
    expect(screen.getAllByText("Rain")).toHaveLength(2);
    expect(screen.getAllByText("Snowfall")).toHaveLength(2);
    expect(screen.getByText("36.0 mph")).toBeTruthy();
    expect(screen.getByText("Base: High")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Wind: Severe" })).toBeTruthy();
    expect(screen.getAllByRole("img", { name: "Rain: Low" })).toHaveLength(2);
    expect(screen.getAllByRole("img", { name: "Snowfall: Low" })).toHaveLength(2);
  });
});
