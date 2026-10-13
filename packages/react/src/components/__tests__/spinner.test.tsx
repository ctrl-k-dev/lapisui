import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Spinner } from "@ctrl-k/lapis-react/components/spinner";

describe("Spinner", () => {
  it("is a status named Loading with data-slot", () => {
    render(<Spinner />);
    const spinner = screen.getByRole("status", { name: "Loading" });
    expect(spinner).toHaveAttribute("data-slot", "spinner");
    expect(spinner).toHaveClass("animate-spin");
  });

  it("merges className and allows overriding the label", () => {
    render(<Spinner className="size-8" aria-label="Saving" />);
    const spinner = screen.getByRole("status", { name: "Saving" });
    expect(spinner).toHaveClass("size-8");
  });

  it("has no axe violations", async () => {
    const { container } = render(<Spinner />);
    await expectNoAxeViolations(container);
  });
});
