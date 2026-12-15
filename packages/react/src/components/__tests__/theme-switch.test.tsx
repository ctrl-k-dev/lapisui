import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";
import { mockSystemTheme, resetHtml } from "./theme-test-utils";

import { ThemeProvider } from "@ctrl-k/lapis-react/components/theme-provider";
import { ThemeSwitch, type ThemeSwitchProps } from "@ctrl-k/lapis-react/components/theme-switch";

const LABELS = { light: "Light", dark: "Dark", system: "System" };

const ui = (props: Partial<ThemeSwitchProps> = {}, forcedTheme: "dark" | null = null) => (
  <ThemeProvider forcedTheme={forcedTheme}>
    <ThemeSwitch label="Theme" labels={LABELS} {...props} />
  </ThemeProvider>
);

let system: ReturnType<typeof mockSystemTheme>;
beforeEach(() => {
  system = mockSystemTheme(false);
});
afterEach(() => {
  system.restore();
  vi.restoreAllMocks();
  localStorage.clear();
  resetHtml();
});

const item = (name: string) => screen.getByRole("button", { name });

describe("ThemeSwitch", () => {
  it("is a labelled group of three labelled toggle buttons", async () => {
    const { container } = render(ui());
    const group = screen.getByRole("group", { name: "Theme" });
    expect(group).toHaveAttribute("data-slot", "theme-switch");
    expect(screen.getAllByRole("button")).toHaveLength(3);
    expect(item("System")).toHaveAttribute("aria-pressed", "true");
    expect(item("Light")).toHaveAttribute("aria-pressed", "false");
    expect(item("Dark")).toHaveAttribute("aria-pressed", "false");
    await expectNoAxeViolations(container);
  });

  it("bakes in the outline/sm styling", () => {
    render(ui());
    expect(screen.getByRole("group")).toHaveAttribute("data-variant", "outline");
    expect(screen.getByRole("group")).toHaveAttribute("data-size", "sm");
  });

  it("sets the theme and keeps it when the pressed option is clicked again", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(item("Dark"));
    expect(item("Dark")).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("lapis-theme")).toBe("dark");
    await user.click(item("Dark"));
    expect(item("Dark")).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem("lapis-theme")).toBe("dark");
  });

  it("shows the labels as text with showLabels", async () => {
    const { container } = render(ui({ showLabels: true }));
    expect(item("Light")).toHaveTextContent("Light");
    expect(item("Light")).not.toHaveAttribute("aria-label");
    await expectNoAxeViolations(container);
  });

  it("stores the choice while a theme is forced, without applying it", async () => {
    const user = userEvent.setup();
    render(ui({}, "dark"));
    await user.click(item("Light"));
    expect(item("Light")).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem("lapis-theme")).toBe("light");
    expect(document.documentElement).toHaveClass("dark");
  });

  it("server-renders with nothing pressed and hydrates without a mismatch", async () => {
    localStorage.setItem("lapis-theme", "dark");
    const errors = vi.spyOn(console, "error");
    const container = document.createElement("div");
    container.innerHTML = renderToString(ui());
    document.body.append(container);
    expect(container.querySelectorAll('[aria-pressed="true"]')).toHaveLength(0);

    await act(async () => {
      hydrateRoot(container, ui());
    });
    expect(item("Dark")).toHaveAttribute("aria-pressed", "true");
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });
});
