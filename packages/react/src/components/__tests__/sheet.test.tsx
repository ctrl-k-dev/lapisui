import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@ctrl-k/lapis-react/components/sheet";

const ui = (props: React.ComponentProps<typeof Sheet> = {}, side?: "left" | "top") => (
  <Sheet {...props}>
    <SheetTrigger>Open</SheetTrigger>
    <SheetContent className="custom" side={side}>
      <SheetHeader>
        <SheetTitle>Settings</SheetTitle>
        <SheetDescription>Adjust things.</SheetDescription>
      </SheetHeader>
      <SheetFooter>Footer</SheetFooter>
    </SheetContent>
  </Sheet>
);

describe("Sheet", () => {
  it("opens as a dialog named by its title with a close button", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByRole("button", { name: "Open" }));
    const dialog = await screen.findByRole("dialog", { name: "Settings" });
    expect(dialog).toHaveAccessibleDescription("Adjust things.");
    expect(dialog).toHaveAttribute("data-slot", "sheet-content");
    expect(dialog).toHaveAttribute("data-side", "right");
    expect(dialog).toHaveClass("custom");
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("applies the side prop", async () => {
    const user = userEvent.setup();
    render(ui({}, "left"));
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(await screen.findByRole("dialog")).toHaveAttribute("data-side", "left");
  });

  it("closes on Escape and restores focus to the trigger", async () => {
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

  it("closes via the close button and reports onOpenChange", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(ui({ onOpenChange }));
    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.click(await screen.findByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything());
  });

  it("has no axe violations when open", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByRole("button", { name: "Open" }));
    await expectNoAxeViolations(await screen.findByRole("dialog"));
  });

  it("names its close button with closeLabel", async () => {
    render(
      <Sheet open>
        <SheetContent closeLabel="Fermer">
          <SheetTitle>Filters</SheetTitle>
        </SheetContent>
      </Sheet>
    );
    expect(await screen.findByRole("button", { name: "Fermer" })).toBeInTheDocument();
  });
});
