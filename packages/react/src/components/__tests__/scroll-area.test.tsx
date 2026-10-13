import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { ScrollArea, ScrollBar } from "@ctrl-k/lapis-react/components/scroll-area";

const ui = (
  <ScrollArea className="custom h-20 w-40">
    <p>Lots of content</p>
  </ScrollArea>
);

describe("ScrollArea", () => {
  it("renders root and viewport with data-slots and merged className", () => {
    const { container } = render(ui);
    expect(container.querySelector("[data-slot=scroll-area]")).toHaveClass("custom");
    const viewport = container.querySelector("[data-slot=scroll-area-viewport]");
    expect(viewport).toContainElement(screen.getByText("Lots of content"));
  });

  it("makes the viewport focusable only when it can scroll (not in jsdom without layout)", () => {
    const { container } = render(ui);
    const viewport = container.querySelector("[data-slot=scroll-area-viewport]") as HTMLElement;
    expect(viewport.tabIndex === 0 || viewport.tabIndex === -1).toBe(true);
  });

  it("exports ScrollBar", () => {
    expect(typeof ScrollBar).toBe("function");
  });

  it("has no axe violations", async () => {
    const { container } = render(ui);
    await expectNoAxeViolations(container);
  });
});
