import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Skeleton } from "@ctrl-k/lapis-react/components/skeleton";

describe("Skeleton", () => {
  it("renders a div with data-slot and merged className", () => {
    render(<Skeleton data-testid="s" className="h-4 w-20" />);
    const s = screen.getByTestId("s");
    expect(s.tagName).toBe("DIV");
    expect(s).toHaveAttribute("data-slot", "skeleton");
    expect(s).toHaveClass("h-4", "w-20", "animate-pulse");
  });

  it("forwards arbitrary props and children", () => {
    render(<Skeleton aria-hidden="true" data-testid="s">x</Skeleton>);
    expect(screen.getByTestId("s")).toHaveAttribute("aria-hidden", "true");
  });

  it("has no axe violations", async () => {
    const { container } = render(<Skeleton aria-hidden="true" />);
    await expectNoAxeViolations(container);
  });
});
