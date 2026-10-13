import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@ctrl-k/lapis-react/components/accordion";

const ui = (props: React.ComponentProps<typeof Accordion> = {}) => (
  <Accordion {...props}>
    <AccordionItem value="a">
      <AccordionTrigger>First</AccordionTrigger>
      <AccordionContent>First content</AccordionContent>
    </AccordionItem>
    <AccordionItem value="b">
      <AccordionTrigger>Second</AccordionTrigger>
      <AccordionContent>Second content</AccordionContent>
    </AccordionItem>
  </Accordion>
);

describe("Accordion", () => {
  it("renders buttons with aria-expanded and data-slots", () => {
    const { container } = render(ui({ className: "custom" }));
    const trigger = screen.getByRole("button", { name: "First" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveAttribute("data-slot", "accordion-trigger");
    expect(container.querySelector("[data-slot=accordion]")).toHaveClass("custom");
    expect(container.querySelectorAll("[data-slot=accordion-item]")).toHaveLength(2);
  });

  it("expands on click and links trigger to a labelled region", async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole("button", { name: "First" });
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const panel = await screen.findByRole("region", { name: "First" });
    expect(panel).toHaveTextContent("First content");
    expect(panel).toHaveAttribute("data-slot", "accordion-content");
  });

  it("toggles with Enter and Space", async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole("button", { name: "Second" });
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await user.keyboard(" ");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  // Skipped: Base UI composite navigation relies on layout measurements jsdom lacks; covered by e2e.
  it.skip("moves focus between triggers with arrow keys, Home and End", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.tab();
    expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: "Second" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("button", { name: "Second" })).toHaveFocus();
  });

  it("closes the other item in single mode and reports onValueChange", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(ui({ defaultValue: ["a"], onValueChange }));
    expect(screen.getByRole("button", { name: "First" })).toHaveAttribute("aria-expanded", "true");
    await user.click(screen.getByRole("button", { name: "Second" }));
    expect(onValueChange).toHaveBeenCalledWith(["b"], expect.anything());
    expect(screen.getByRole("button", { name: "First" })).toHaveAttribute("aria-expanded", "false");
  });

  it("has no axe violations", async () => {
    const { container } = render(ui({ defaultValue: ["a"] }));
    await expectNoAxeViolations(container);
  });
});
