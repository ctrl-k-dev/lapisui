import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Badge } from "@ctrl-k/lapis-react/components/badge";

describe("Badge", () => {
  it("renders a span with its text and merged className", () => {
    render(<Badge className="custom">New</Badge>);
    const badge = screen.getByText("New");
    expect(badge.tagName).toBe("SPAN");
    expect(badge).toHaveClass("custom", "rounded-4xl");
  });

  it("exposes data-slot and variant", () => {
    render(<Badge variant="destructive">Err</Badge>);
    const badge = screen.getByText("Err");
    expect(badge).toHaveAttribute("data-slot", "badge");
    expect(badge).toHaveAttribute("data-variant", "destructive");
  });

  it("applies different classes per variant", () => {
    render(
      <>
        <Badge>a</Badge>
        <Badge variant="outline">b</Badge>
      </>
    );
    expect(screen.getByText("a").className).not.toBe(screen.getByText("b").className);
  });

  it("can render as another element via render prop", () => {
    render(<Badge render={<a href="/x" />}>Link</Badge>);
    const link = screen.getByRole("link", { name: "Link" });
    expect(link).toHaveAttribute("data-slot", "badge");
  });

  it("has no axe violations", async () => {
    const { container } = render(<Badge>New</Badge>);
    await expectNoAxeViolations(container);
  });
});
