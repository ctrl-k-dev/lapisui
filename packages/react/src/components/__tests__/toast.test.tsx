import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Toaster, toast } from "@ctrl-k/lapis-react/components/toast";
import { expectNoAxeViolations } from "./axe";

describe("Toast", () => {
  it("shows a toast added through the manager with title and description", async () => {
    render(<Toaster />);
    act(() => {
      toast.add({ title: "Saved", description: "Your changes were saved.", timeout: 0 });
    });
    const title = await screen.findByText("Saved");
    expect(title).toHaveAttribute("data-slot", "toast-title");
    expect(screen.getByText("Your changes were saved.")).toHaveAttribute("data-slot", "toast-description");
    expect(document.querySelector("[data-slot=toast-viewport]")).toBeInTheDocument();
    expect(document.querySelector("[data-slot=toast]")).toBeInTheDocument();
  });

  // Base UI marks the close/action buttons aria-hidden until the toast is expanded, so queries use `hidden: true`.
  it("dismisses via the labelled close button", async () => {
    const user = userEvent.setup();
    render(<Toaster />);
    act(() => {
      toast.add({ title: "Closable", timeout: 0 });
    });
    await screen.findByText("Closable");
    const close = document.querySelector<HTMLElement>("[data-slot=toast-close]")!;
    expect(close).toHaveAttribute("aria-label", "Close toast");
    await user.click(close);
    await waitFor(() => expect(screen.queryByText("Closable")).not.toBeInTheDocument());
  });

  it("renders an action button that calls its handler", async () => {
    const user = userEvent.setup();
    let clicked = false;
    render(<Toaster />);
    act(() => {
      toast.add({ title: "Deleted", timeout: 0, actionProps: { children: "Undo", onClick: () => (clicked = true) } });
    });
    await user.click(await screen.findByRole("button", { name: "Undo", hidden: true }));
    expect(clicked).toBe(true);
  });

  it("auto-dismisses after the timeout", async () => {
    render(<Toaster />);
    act(() => {
      toast.add({ title: "Fleeting", timeout: 50 });
    });
    await screen.findByText("Fleeting");
    await waitFor(() => expect(screen.queryByText("Fleeting")).not.toBeInTheDocument(), { timeout: 2000 });
  });

  it("has no axe violations with a toast showing", async () => {
    render(<Toaster />);
    act(() => {
      toast.add({ title: "Axe", description: "Check", timeout: 0 });
    });
    const el = await screen.findByText("Axe");
    await expectNoAxeViolations(el.closest("[data-slot=toast]")!);
  });

  it("names its region and close buttons with label and closeLabel", async () => {
    render(<Toaster label="Avis" closeLabel="Fermer" />);
    act(() => {
      toast.add({ title: "Bonjour", timeout: 0 });
    });
    await screen.findByText("Bonjour");
    expect(screen.getByRole("region", { name: "Avis" })).toBeInTheDocument();
    expect(document.querySelector("[data-slot=toast-close]")).toHaveAttribute("aria-label", "Fermer");
  });
});
