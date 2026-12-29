import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { makeTripPlan } from "../../test/planner-fixtures";
import { RouteComparison } from "./route-comparison";

describe("RouteComparison", () => {
  it("aligns all route options in one table", () => {
    render(
      <RouteComparison
        plan={makeTripPlan()}
        selectedRouteId="route-1"
        onSelectRoute={vi.fn()}
      />,
    );

    const table = screen.getByRole("table");
    expect(within(table).getByText("Recommended")).toBeTruthy();
    expect(within(table).getByText("Avg risk")).toBeTruthy();
    expect(within(table).getAllByText("0.75")).toHaveLength(1);
    expect(within(table).getAllByText("1.25")).toHaveLength(1);
    expect(within(table).getByText("Arrives")).toBeTruthy();
    expect(within(table).getByText("(MST)")).toBeTruthy();
    expect(within(table).getByText("On map")).toBeTruthy();
    expect(within(table).getAllByText("View map")).toHaveLength(1);
    expect(within(table).getAllByText("Dec 29, 12:00 PM")).toHaveLength(2);
  });

  it("selects a route through its compact header button", () => {
    const onSelect = vi.fn();
    render(
      <RouteComparison
        plan={makeTripPlan()}
        selectedRouteId="route-1"
        onSelectRoute={onSelect}
      />,
    );

    const optionOne = screen.getByRole("button", {
      name: /show option 1 on map, recommended/i,
    });
    const optionTwo = screen.getByRole("button", {
      name: /show option 2 on map/i,
    });
    expect(optionOne.getAttribute("aria-pressed")).toBe("true");
    expect(optionTwo.getAttribute("aria-pressed")).toBe("false");
    expect(optionOne.textContent?.trim().startsWith("Option 1")).toBe(true);

    fireEvent.click(optionTwo);
    expect(onSelect).toHaveBeenCalledWith("route-2");
  });
});
