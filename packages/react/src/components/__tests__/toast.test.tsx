import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster, createToastManager, toast, useToastManager } from "@ctrl-k/lapis-react/components/toast";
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

// WCAG 2.2.1: no default time limit on errors and toasts with an action.
describe("Toast default timeout", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const action = { actionProps: { children: "Undo" } };
  const elapse = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const setup = () => {
    const manager = createToastManager();
    render(<Toaster toastManager={manager} />);
    return manager;
  };
  /** Titles of the toasts that are open, i.e. not animating out. */
  const open = () =>
    [...document.querySelectorAll("[data-slot=toast]:not([data-ending-style]) [data-slot=toast-title]")].map(
      (el) => el.textContent
    );

  it("closes plain toasts after 5s and keeps errors and actions open", async () => {
    const manager = setup();
    act(() => {
      manager.add({ title: "Plain", type: "success" });
      manager.add({ title: "Error", type: "error" });
      manager.add({ title: "Action", ...action });
    });
    await elapse(4900);
    expect(open()).toHaveLength(3);
    await elapse(60_000);
    expect(open()).toEqual(["Action", "Error"]);
  });

  it("lets an explicit timeout win", async () => {
    const manager = setup();
    act(() => {
      manager.add({ title: "Error", type: "error", timeout: 1000 });
      manager.add({ title: "Action", timeout: 1000, ...action });
      const id = manager.add({ title: "Kept", timeout: 0 });
      manager.update(id, { type: "success" });
    });
    await elapse(1100);
    expect(open()).toEqual(["Kept"]);
  });

  it("applies the Toaster timeout to plain toasts only", async () => {
    const manager = createToastManager();
    render(<Toaster toastManager={manager} timeout={1000} />);
    act(() => {
      manager.add({ title: "Plain" });
      manager.add({ title: "Error", type: "error" });
    });
    await elapse(1100);
    expect(open()).toEqual(["Error"]);
  });

  it("follows updates into and out of an error", async () => {
    const manager = setup();
    let first = "";
    act(() => {
      first = manager.add({ title: "First", type: "error" });
      manager.add({ id: "second", title: "Second", type: "error" });
      manager.add({ id: "third", title: "Third" });
    });
    act(() => {
      manager.update(first, { type: "success" });
      manager.add({ id: "second", title: "Second", type: "success" });
      manager.update("third", () => ({ type: "error" }));
    });
    await elapse(5100);
    expect(open()).toEqual(["Third"]);
  });

  it("keeps a rejected promise toast open and closes a resolved one", async () => {
    const manager = setup();
    act(() => {
      void manager.promise(Promise.resolve("a.pdf"), {
        loading: { title: "Loading" },
        success: (name) => ({ title: `Uploaded ${name}` }),
        error: "Failed",
      });
      manager
        .promise(Promise.reject(new Error("Offline")), {
          loading: "Loading",
          success: "Done",
          error: (error: Error) => ({ title: error.message }),
        })
        .catch(() => {});
      manager
        .promise(Promise.reject(new Error("Brief")), {
          loading: "Loading",
          success: "Done",
          error: (error: Error) => ({ title: error.message, timeout: 1000 }),
        })
        .catch(() => {});
    });
    await elapse(0);
    expect(open()).toEqual(["Brief", "Offline", "Uploaded a.pdf"]);
    await elapse(1100);
    expect(open()).toEqual(["Offline", "Uploaded a.pdf"]);
    await elapse(5000);
    expect(open()).toEqual(["Offline"]);
  });

  it("covers toasts added through useToastManager", async () => {
    function Add() {
      const manager = useToastManager();
      return <button onClick={() => manager.add({ title: "Hook", type: "error" })}>Add</button>;
    }
    render(
      <Toaster>
        <Add />
      </Toaster>
    );
    fireEvent.click(screen.getByText("Add"));
    await elapse(6000);
    expect(open()).toEqual(["Hook"]);
  });
});
