import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@ctrl-k/lapis-react/components/dropdown-menu";

const ui = (onSelect = vi.fn()) => (
  <DropdownMenu>
    <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
    <DropdownMenuContent className="custom">
      <DropdownMenuGroup>
        <DropdownMenuLabel>Account</DropdownMenuLabel>
        <DropdownMenuItem onClick={() => onSelect("profile")}>
          Profile <DropdownMenuShortcut>P</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem disabled onClick={() => onSelect("billing")}>
          Billing
        </DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuCheckboxItem>Show bar</DropdownMenuCheckboxItem>
      <DropdownMenuRadioGroup defaultValue="a">
        <DropdownMenuRadioItem value="a">Option A</DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="b">Option B</DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>
);

describe("DropdownMenu", () => {
  it("opens a menu with item roles and data-slots", async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole("button", { name: "Menu" });
    expect(trigger).toHaveAttribute("data-slot", "dropdown-menu-trigger");
    await user.click(trigger);
    const menu = await screen.findByRole("menu");
    expect(menu).toHaveAttribute("data-slot", "dropdown-menu-content");
    expect(menu).toHaveClass("custom");
    expect(within(menu).getByRole("menuitem", { name: /Profile/ })).toHaveAttribute("data-slot", "dropdown-menu-item");
    expect(within(menu).getByRole("menuitemcheckbox", { name: "Show bar" })).toHaveAttribute("aria-checked", "false");
    expect(within(menu).getByRole("menuitemradio", { name: "Option A" })).toHaveAttribute("aria-checked", "true");
    expect(menu.querySelector("[data-slot=dropdown-menu-separator]")).toBeInTheDocument();
    expect(menu.querySelector("[data-slot=dropdown-menu-shortcut]")).toHaveTextContent("P");
  });

  it("opens with the keyboard and activates an item with Enter", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(ui(onSelect));
    await user.tab();
    await user.keyboard("{Enter}");
    await screen.findByRole("menu");
    await waitFor(() => expect(screen.getByRole("menu")).toContainElement(document.activeElement as HTMLElement));
    await user.keyboard("{Enter}");
    await waitFor(() => expect(onSelect).toHaveBeenCalledWith("profile"));
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });

  it("does not activate a disabled item", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(ui(onSelect));
    await user.click(screen.getByRole("button", { name: "Menu" }));
    const item = await screen.findByRole("menuitem", { name: "Billing" });
    expect(item).toHaveAttribute("aria-disabled", "true");
    await user.click(item);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("toggles checkbox items and changes radio selection", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByRole("button", { name: "Menu" }));
    const check = await screen.findByRole("menuitemcheckbox", { name: "Show bar" });
    await user.click(check);
    await waitFor(() => expect(check).toHaveAttribute("aria-checked", "true"));
    const radio = screen.getByRole("menuitemradio", { name: "Option B" });
    await user.click(radio);
    await waitFor(() => expect(radio).toHaveAttribute("aria-checked", "true"));
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole("button", { name: "Menu" });
    await user.click(trigger);
    await screen.findByRole("menu");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("has no axe violations when open", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByRole("button", { name: "Menu" }));
    await expectNoAxeViolations(await screen.findByRole("menu"));
  });
});
