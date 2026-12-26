import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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

  it("styles the success variant with the success token tint", () => {
    render(<Badge variant="success">Deployed</Badge>);
    const badge = screen.getByText("Deployed");
    expect(badge).toHaveAttribute("data-variant", "success");
    expect(badge).toHaveClass("text-success", "bg-success/8", "dark:bg-success/10");
    expect(badge).not.toHaveClass("text-destructive");
    expect(badge).not.toHaveClass("bg-primary");
  });

  it("success badge has no axe violations", async () => {
    const { container } = render(<Badge variant="success">Healthy</Badge>);
    await expectNoAxeViolations(container);
  });

  it("styles the warning variant with the warning token tint", () => {
    render(<Badge variant="warning">Partial</Badge>);
    const badge = screen.getByText("Partial");
    expect(badge).toHaveAttribute("data-variant", "warning");
    expect(badge).toHaveClass("text-warning", "bg-warning/8", "dark:bg-warning/10");
    expect(badge).not.toHaveClass("text-destructive");
    expect(badge).not.toHaveClass("bg-primary");
  });

  it("warning badge has no axe violations", async () => {
    const { container } = render(<Badge variant="warning">Degraded</Badge>);
    await expectNoAxeViolations(container);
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
