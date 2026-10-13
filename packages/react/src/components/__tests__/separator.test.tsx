import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Separator } from "@ctrl-k/lapis-react/components/separator";

describe("Separator", () => {
  it("is a horizontal separator by default", () => {
    render(<Separator className="custom" />);
    const sep = screen.getByRole("separator");
    expect(sep).toHaveAttribute("data-slot", "separator");
    expect(sep).toHaveAttribute("data-orientation", "horizontal");
    expect(sep).toHaveClass("custom");
    expect(sep).not.toHaveAttribute("aria-orientation", "vertical");
  });

  it("supports vertical orientation", () => {
    render(<Separator orientation="vertical" />);
    const sep = screen.getByRole("separator");
    expect(sep).toHaveAttribute("data-orientation", "vertical");
    expect(sep).toHaveAttribute("aria-orientation", "vertical");
  });

  it("has no axe violations", async () => {
    const { container } = render(<Separator />);
    await expectNoAxeViolations(container);
  });
});
