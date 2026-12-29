import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EXAMPLE_PAYLOAD } from "./sample-trip";
import { TripForm } from "./trip-form";

describe("TripForm", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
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

    fireEvent.change(screen.getByLabelText("Departure date"), {
      target: { value: "2027-01-01" },
    });
    expect(screen.queryByText("Departure must be in the future.")).toBeNull();
  });

  it("validates empty load weight on blur and formats the value", () => {
    render(<TripForm planStatus="idle" planError={null} onPlan={vi.fn()} />);
    const load = screen.getByLabelText(/load weight/i);

    fireEvent.focus(load);
    fireEvent.change(load, { target: { value: "" } });
    fireEvent.blur(load);

    expect(screen.getByText(/Enter a load weight/i)).toBeTruthy();
    expect(load.getAttribute("aria-invalid")).toBe("true");

    fireEvent.focus(load);
    fireEvent.change(load, { target: { value: "35000" } });
    expect(screen.queryByText(/Enter a load weight/i)).toBeNull();
    fireEvent.blur(load);

    expect((load as HTMLInputElement).value).toBe("35,000");
    expect(load.getAttribute("aria-invalid")).toBeNull();
  });

  it("asks for both date and time when the departure is partial", () => {
    render(<TripForm planStatus="idle" planError={null} onPlan={vi.fn()} />);
    const date = screen.getByLabelText("Departure date");
    const time = screen.getByLabelText("Departure time");

    fireEvent.change(date, { target: { value: "2027-01-05" } });
    fireEvent.blur(date);
    expect(screen.getByText(/both a date and a time/i)).toBeTruthy();

    fireEvent.change(time, { target: { value: "10:30" } });
    expect(screen.queryByText(/both a date and a time/i)).toBeNull();
  });

  it("cancels editing and restores the planned inputs", () => {
    render(<TripForm planStatus="ready" planError={null} onPlan={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /edit trip/i }));
    const load = screen.getByLabelText(/load weight/i);
    fireEvent.focus(load);
    fireEvent.change(load, { target: { value: "48000" } });
    fireEvent.blur(load);
    expect((load as HTMLInputElement).value).toBe("48,000");

    fireEvent.click(screen.getByRole("button", { name: /cancel editing/i }));
    expect(screen.getByText("Current trip")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /cancel editing/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /edit trip/i }));
    expect((screen.getByLabelText(/load weight/i) as HTMLInputElement).value).toBe(
      "42,000",
    );
  });

  it("places general errors above the fields", () => {
    render(
      <TripForm
        planStatus="error"
        planError={{
          message: "A routing or weather service is rate-limited. Try again shortly.",
          fields: null,
        }}
        onPlan={vi.fn()}
      />,
    );

    const alert = screen.getByRole("alert");
    const origin = screen.getByLabelText("Origin");
    expect(alert.textContent).toContain("rate-limited");
    expect(
      alert.compareDocumentPosition(origin) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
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
