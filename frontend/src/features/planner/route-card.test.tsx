import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { makeRoutePlan } from "../../test/planner-fixtures";
import { RouteCard } from "./route-card";

describe("RouteCard", () => {
  it("renders recommended route metrics and reasons", () => {
    render(
      <RouteCard
        route={makeRoutePlan()}
        selected={false}
        timeZone="America/Denver"
        reasons={["Zero No-Travel miles", "Zero Severe miles"]}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByText("Recommended")).toBeTruthy();
    expect(screen.getByText("2h 00m")).toBeTruthy();
    expect(screen.getByText(/100 mi/)).toBeTruthy();
    expect(screen.getByText("Zero No-Travel miles")).toBeTruthy();
    expect(screen.getByText("Zero Severe miles")).toBeTruthy();
    expect(
      screen.getByRole("img", { name: /Risk breakdown along route/i }),
    ).toBeTruthy();
  });

  it("calls onSelect when clicked and exposes pressed state", () => {
    const onSelect = vi.fn();
    render(
      <RouteCard
        route={makeRoutePlan({ recommended: false, rank: 2 })}
        selected
        timeZone="America/Denver"
        reasons={[]}
        onSelect={onSelect}
      />,
    );

    const button = screen.getByRole("button");
    expect(button.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Recommended")).toBeNull();
  });
});
