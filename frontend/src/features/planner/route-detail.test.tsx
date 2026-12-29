import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { makeRoutePlan } from "../../test/planner-fixtures";
import { RouteDetail } from "./route-detail";

const RECOMMENDED = makeRoutePlan();
const REASONS = ["Zero Severe miles", "Fastest arrival"];

describe("RouteDetail", () => {
  it("explains why the recommended option wins", () => {
    render(
      <RouteDetail
        selected={RECOMMENDED}
        recommended={RECOMMENDED}
        reasons={REASONS}
        onSelectRecommended={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Why Option 1 is recommended" }),
    ).toBeTruthy();
    expect(screen.getByText("Zero Severe miles")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /return to recommended/i })).toBeNull();
  });

  it("shows deltas and offers a return to the recommendation", () => {
    const other = makeRoutePlan({
      id: "route-2",
      rank: 2,
      recommended: false,
      summary: {
        ...makeRoutePlan().summary,
        avg_risk: 1.25,
        duration_min: 140,
      },
    });
    const onSelect = vi.fn();

    render(
      <RouteDetail
        selected={other}
        recommended={RECOMMENDED}
        reasons={REASONS}
        onSelectRecommended={onSelect}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "Option 2 vs recommended Option 1",
      }),
    ).toBeTruthy();
    expect(screen.getByText("+0.50 average risk")).toBeTruthy();
    expect(screen.getByText("20m slower")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Return to recommended Option 1" }),
    );
    expect(onSelect).toHaveBeenCalledOnce();
  });
});
