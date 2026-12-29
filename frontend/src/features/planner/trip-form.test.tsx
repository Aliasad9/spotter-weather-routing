import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EXAMPLE_PAYLOAD } from "./sample-trip";
import { TripForm } from "./trip-form";

describe("TripForm", () => {
  it("validates missing places with field-level alerts", () => {
    const onPlan = vi.fn();
    render(<TripForm planStatus="idle" planError={null} onPlan={onPlan} />);

    fireEvent.click(screen.getByRole("button", { name: /plan route/i }));

    const alerts = screen.getAllByRole("alert").map((node) => node.textContent);
    expect(alerts.join(" ")).toMatch(/origin/i);
    expect(alerts.join(" ")).toMatch(/destination/i);
    expect(onPlan).not.toHaveBeenCalled();
  });

  it("runs the example trip immediately on an empty draft", () => {
    const onPlan = vi.fn();
    render(<TripForm planStatus="idle" planError={null} onPlan={onPlan} />);

    fireEvent.click(screen.getByRole("button", { name: /try example/i }));

    expect(onPlan).toHaveBeenCalledWith(EXAMPLE_PAYLOAD);
  });

  it("asks before replacing an existing draft with the example", () => {
    const onPlan = vi.fn();
    render(<TripForm planStatus="idle" planError={null} onPlan={onPlan} />);
    fireEvent.change(screen.getByLabelText(/load weight/i), {
      target: { value: "48000" },
    });

    fireEvent.click(screen.getByRole("button", { name: /try example/i }));
    expect(screen.getByText(/replace your current trip/i)).toBeTruthy();
    expect(onPlan).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /replace trip/i }));
    expect(onPlan).toHaveBeenCalledWith(EXAMPLE_PAYLOAD);
  });

  it("shows server field errors under the field and keeps them on unrelated edits", () => {
    const onPlan = vi.fn();
    render(
      <TripForm
        planStatus="error"
        planError={{
          message: "Please correct the highlighted fields.",
          fields: { departure_local: ["Departure must be in the future."] },
        }}
        onPlan={onPlan}
      />,
    );

    expect(screen.getByText("Departure must be in the future.")).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/load weight/i), {
      target: { value: "40000" },
    });
    expect(screen.getByText("Departure must be in the future.")).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/departure at origin/i), {
      target: { value: "2027-01-01T10:00" },
    });
    expect(screen.queryByText("Departure must be in the future.")).toBeNull();
  });

  it("keeps submit focusable while loading and offers cancel", () => {
    const onCancel = vi.fn();
    render(
      <TripForm
        planStatus="loading"
        planError={null}
        onPlan={vi.fn()}
        onCancel={onCancel}
      />,
    );

    const submit = screen.getByRole("button", { name: /planning routes/i });
    expect(submit.getAttribute("aria-disabled")).toBe("true");
    expect(submit.hasAttribute("disabled")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: /^cancel$/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("collapses to a trip summary after a plan and expands on edit", () => {
    render(<TripForm planStatus="ready" planError={null} onPlan={vi.fn()} />);

    expect(screen.getByText("Current trip")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /edit trip/i }));
    expect(screen.getByRole("button", { name: /plan route/i })).toBeTruthy();
  });
});
