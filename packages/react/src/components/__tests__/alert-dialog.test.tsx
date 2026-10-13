import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ctrl-k/lapis-react/components/alert-dialog";

const ui = (props: React.ComponentProps<typeof AlertDialog> = {}, onConfirm = vi.fn()) => (
  <AlertDialog {...props}>
    <AlertDialogTrigger>Delete</AlertDialogTrigger>
    <AlertDialogContent className="custom">
      <AlertDialogHeader>
        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
        <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction onClick={onConfirm}>Confirm</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

describe("AlertDialog", () => {
  it("opens as an alertdialog named and described", async () => {
    const user = userEvent.setup();
    render(ui());
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Are you sure?" });
    expect(dialog).toHaveAccessibleDescription("This cannot be undone.");
    expect(dialog).toHaveAttribute("data-slot", "alert-dialog-content");
    expect(dialog).toHaveClass("custom");
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveAttribute("data-slot", "alert-dialog-cancel");
    expect(screen.getByRole("button", { name: "Confirm" })).toHaveAttribute("data-slot", "alert-dialog-action");
  });

  it("closes on Cancel and restores focus to the trigger", async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole("button", { name: "Delete" });
    await user.click(trigger);
    await screen.findByRole("alertdialog");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("closes on Escape", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(ui({ onOpenChange }));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything());
  });

  it("runs the action handler", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(ui({}, onConfirm));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(await screen.findByRole("button", { name: "Confirm" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("has no axe violations when open", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await expectNoAxeViolations(await screen.findByRole("alertdialog"));
  });
});
