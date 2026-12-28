import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@ctrl-k/lapis-react/components/dialog";
import { expectNoAxeViolations } from "./axe";

const ui = (
  <>
    <button>outside</button>
    <Dialog>
      <DialogTrigger>Open</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Change your details.</DialogDescription>
        </DialogHeader>
        <input aria-label="Name" />
      </DialogContent>
    </Dialog>
  </>
);

describe("Dialog", () => {
  it("opens with role dialog named by its title", async () => {
    const user = userEvent.setup();
    render(ui);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Open" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit profile" });
    expect(dialog).toHaveAccessibleDescription("Change your details.");
  });

  it("moves focus in, traps Tab, closes on Escape and restores focus", async () => {
    const user = userEvent.setup();
    render(ui);
    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    for (let i = 0; i < 2; i++) {
      await user.tab();
      // Only tab through the dialog's own tabbables: wrap-around past the focus
      // guards is not reliable in jsdom (user-event ignores inertness).
      const active = document.activeElement as HTMLElement;
      expect(active).not.toBe(screen.getByText("outside"));
      expect(dialog.contains(active) || active === document.body || active.hasAttribute("data-base-ui-focus-guard"), active.outerHTML.slice(0, 200)).toBe(true);
    }
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("has no axe violations when open", async () => {
    const user = userEvent.setup();
    render(ui);
    await user.click(screen.getByRole("button", { name: "Open" }));
    const dialog = await screen.findByRole("dialog");
    await expectNoAxeViolations(dialog);
  });

  it("names its close buttons with closeLabel, and Close by default", async () => {
    const dialog = (closeLabel?: string) => (
      <Dialog open>
        <DialogContent closeLabel={closeLabel}>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogFooter showCloseButton closeLabel={closeLabel} />
        </DialogContent>
      </Dialog>
    );
    const { rerender } = render(dialog());
    expect(await screen.findAllByRole("button", { name: "Close" })).toHaveLength(2);
    rerender(dialog("Fermer"));
    expect(screen.getAllByRole("button", { name: "Fermer" })).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  });
});
