import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EXAMPLE_PAYLOAD } from "./sample-trip";
import { TripForm } from "./trip-form";

describe("TripForm", () => {
  it("validates missing places before planning", () => {
    const onPlan = vi.fn();
    render(<TripForm planStatus="idle" planError={null} onPlan={onPlan} />);

    fireEvent.click(screen.getByRole("button", { name: /plan route/i }));

    expect(screen.getByRole("alert").textContent).toMatch(
      /origin and destination/i,
    );
    expect(onPlan).not.toHaveBeenCalled();
  });

  it("runs the example trip in one click", () => {
    const onPlan = vi.fn();
    render(<TripForm planStatus="idle" planError={null} onPlan={onPlan} />);

    fireEvent.click(screen.getByRole("button", { name: /try example/i }));

    expect(onPlan).toHaveBeenCalledWith(EXAMPLE_PAYLOAD);
  });

  it("shows the server error until the user edits the form", () => {
    const onPlan = vi.fn();
    render(
      <TripForm
        planStatus="error"
        planError="Departure must be in the future."
        onPlan={onPlan}
      />,
    );

    expect(screen.getByRole("alert").textContent).toContain(
      "Departure must be in the future.",
    );

    fireEvent.change(screen.getByLabelText(/load weight/i), {
      target: { value: "40000" },
    });

    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("disables planning while a request is in flight", () => {
    render(<TripForm planStatus="loading" planError={null} onPlan={vi.fn()} />);

    const submit = screen.getByRole("button", { name: /planning routes/i });
    expect(submit.hasAttribute("disabled")).toBe(true);
  });
});
