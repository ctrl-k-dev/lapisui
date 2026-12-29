import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@ctrl-k/lapis-react/components/collapsible";

const ui = (props: React.ComponentProps<typeof Collapsible> = {}) => (
  <Collapsible {...props}>
    <CollapsibleTrigger>Toggle</CollapsibleTrigger>
    <CollapsibleContent>Hidden stuff</CollapsibleContent>
  </Collapsible>
);

describe("Collapsible", () => {
  it("is collapsed by default with data-slots", () => {
    const { container } = render(ui());
    const trigger = screen.getByRole("button", { name: "Toggle" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveAttribute("data-slot", "collapsible-trigger");
    expect(container.querySelector("[data-slot=collapsible]")).toBeInTheDocument();
    expect(screen.queryByText("Hidden stuff")).not.toBeInTheDocument();
  });

  it("expands and collapses with click and keyboard", async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole("button", { name: "Toggle" });
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(await screen.findByText("Hidden stuff")).toBeVisible();
    expect(trigger).toHaveAttribute("aria-controls", screen.getByText("Hidden stuff").id);
    await user.keyboard("{Enter}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await user.keyboard(" ");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("calls onOpenChange and honours controlled open", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(ui({ open: false, onOpenChange }));
    const trigger = screen.getByRole("button", { name: "Toggle" });
    await user.click(trigger);
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything());
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("does not open when disabled", async () => {
    const user = userEvent.setup();
    render(ui({ disabled: true }));
    const trigger = screen.getByRole("button", { name: "Toggle" });
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps a trigger's className, also as a function of its state", () => {
    render(
      <Collapsible defaultOpen>
        <CollapsibleTrigger className={(state) => (state.open ? "is-open" : "is-closed")}>One</CollapsibleTrigger>
        <CollapsibleTrigger className="mine">Two</CollapsibleTrigger>
      </Collapsible>
    );
    expect(screen.getByRole("button", { name: "One" })).toHaveClass("is-open", "disabled:opacity-60");
    expect(screen.getByRole("button", { name: "Two" })).toHaveClass("mine", "disabled:opacity-60");
  });

  it("has no axe violations", async () => {
    const { container } = render(ui({ defaultOpen: true }));
    await expectNoAxeViolations(container);
  });
});
