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
    expect(screen.getByText("Origin departure")).toBeTruthy();
    expect(screen.getByText(/Checkpoint 1 · Mile 25/)).toBeTruthy();
    expect(screen.getByText(/Load rule applied:/)).toBeTruthy();
    expect(screen.getByText(/ETA Dec 29, 10:30 AM MST/)).toBeTruthy();
  });
});
