import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@ctrl-k/lapis-react/components/tooltip";

// Base UI renders the tooltip popup without role="tooltip", so we query by data-slot.
const getTip = () => document.querySelector<HTMLElement>("[data-slot=tooltip-content]");

const ui = (props: React.ComponentProps<typeof Tooltip> = {}) => (
  <Tooltip {...props}>
    <TooltipTrigger>Save</TooltipTrigger>
    <TooltipContent className="custom">Save the file</TooltipContent>
  </Tooltip>
);

describe("Tooltip", () => {
  it("is hidden until the trigger is focused", async () => {
    const user = userEvent.setup();
    render(ui());
    expect(getTip()).not.toBeInTheDocument();
    await user.tab();
    await waitFor(() => expect(getTip()).toBeInTheDocument());
    const tip = getTip()!;
    expect(tip).toHaveTextContent("Save the file");
    expect(tip).toHaveAttribute("data-slot", "tooltip-content");
    expect(tip).toHaveClass("custom");
  });

  it("opens on hover and closes on Escape", async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole("button", { name: "Save" });
    expect(trigger).toHaveAttribute("data-slot", "tooltip-trigger");
    await user.hover(trigger);
    await waitFor(() => expect(getTip()).toBeInTheDocument());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(getTip()).not.toBeInTheDocument());
  });

  it("opens on hover with no provider and no 600 ms wait", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.hover(screen.getByRole("button", { name: "Save" }));
    // Base UI's default delay is 600 ms; a 200 ms budget fails if the fixed delay is lost.
    await waitFor(() => expect(getTip()).toBeInTheDocument(), { timeout: 200 });
  });

  it("reports onOpenChange and honours controlled open", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(ui({ open: false, onOpenChange }));
    await user.hover(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalled());
    expect(onOpenChange.mock.calls[0][0]).toBe(true);
    expect(getTip()).not.toBeInTheDocument();
  });

  it("has no axe violations when open", async () => {
    render(ui({ defaultOpen: true }));
    await waitFor(() => expect(getTip()).toBeInTheDocument());
    await expectNoAxeViolations(getTip()!);
  });
});
