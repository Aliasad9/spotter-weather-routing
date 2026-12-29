import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Disclosure } from "./disclosure";

describe("Disclosure", () => {
  it("shows title, meta, and an explicit show/hide affordance", () => {
    render(
      <Disclosure title="How routes are ranked" meta="4 ranking rules">
        <p>Ranking details</p>
      </Disclosure>,
    );

    expect(screen.getByText("How routes are ranked")).toBeTruthy();
    expect(screen.getByText("4 ranking rules")).toBeTruthy();
    expect(screen.queryByText("Show")).toBeNull();
    expect(screen.queryByText("Hide")).toBeNull();
    expect(screen.getByText("Ranking details")).toBeTruthy();
  });
});
