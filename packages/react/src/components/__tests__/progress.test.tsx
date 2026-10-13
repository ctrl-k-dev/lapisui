import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Progress, ProgressLabel, ProgressValue } from "@ctrl-k/lapis-react/components/progress";

describe("Progress", () => {
  it("exposes progressbar semantics with value attributes", () => {
    render(
      <Progress value={40} aria-label="Upload">
        <ProgressLabel>Uploading</ProgressLabel>
        <ProgressValue />
      </Progress>
    );
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "40");
    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "100");
    expect(bar).toHaveAttribute("aria-valuetext", "40%");
    expect(bar).toHaveAccessibleName("Uploading");
  });

  it("renders data-slots and merges className", () => {
    const { container } = render(
      <Progress value={10} aria-label="Upload" className="custom">
        <ProgressLabel>Uploading</ProgressLabel>
        <ProgressValue />
      </Progress>
    );
    expect(container.querySelector("[data-slot=progress]")).toHaveClass("custom");
    expect(container.querySelector("[data-slot=progress-track]")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=progress-indicator]")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=progress-label]")).toHaveTextContent("Uploading");
    expect(container.querySelector("[data-slot=progress-value]")).toHaveTextContent("10%");
  });

  it("is indeterminate when value is null", () => {
    render(<Progress value={null} aria-label="Loading" />);
    const bar = screen.getByRole("progressbar");
    expect(bar).not.toHaveAttribute("aria-valuenow");
    expect(bar).toHaveAttribute("data-indeterminate");
  });

  it("respects custom min/max and updates on rerender", () => {
    const { rerender } = render(<Progress value={5} min={0} max={10} aria-label="Steps" />);
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuemax", "10");
    expect(bar).toHaveAttribute("aria-valuenow", "5");
    rerender(<Progress value={10} min={0} max={10} aria-label="Steps" />);
    expect(bar).toHaveAttribute("data-complete");
  });

  it("has no axe violations", async () => {
    const { container } = render(<Progress value={40} aria-label="Upload" />);
    await expectNoAxeViolations(container);
  });
});
