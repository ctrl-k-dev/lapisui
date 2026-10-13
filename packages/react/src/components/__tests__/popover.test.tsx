import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@ctrl-k/lapis-react/components/popover";

const ui = (props: React.ComponentProps<typeof Popover> = {}) => (
  <>
    <Popover {...props}>
      <PopoverTrigger>Open</PopoverTrigger>
      <PopoverContent className="custom">
        <PopoverHeader>
          <PopoverTitle>Dimensions</PopoverTitle>
          <PopoverDescription>Set the size.</PopoverDescription>
        </PopoverHeader>
        <input aria-label="Width" />
      </PopoverContent>
    </Popover>
    <button>outside</button>
  </>
);

describe("Popover", () => {
  it("opens on click with aria wiring and data-slots", async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole("button", { name: "Open" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveAttribute("data-slot", "popover-trigger");
    await user.click(trigger);
    const dialog = await screen.findByRole("dialog", { name: "Dimensions" });
    expect(dialog).toHaveAccessibleDescription("Set the size.");
    expect(dialog).toHaveAttribute("data-slot", "popover-content");
    expect(dialog).toHaveClass("custom");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(dialog.querySelector("[data-slot=popover-header]")).toBeInTheDocument();
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("reports onOpenChange and honours controlled open", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(ui({ open: false, onOpenChange }));
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("has no axe violations when open", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByRole("button", { name: "Open" }));
    await expectNoAxeViolations(await screen.findByRole("dialog"));
  });
});
