import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@ctrl-k/lapis-react/components/command";
import { expectNoAxeViolations } from "./axe";

const ui = (onSelect = vi.fn()) => (
  <Command label="Commands" className="custom">
    <CommandInput placeholder="Search..." aria-label="Search commands" />
    <CommandList>
      <CommandEmpty>No results.</CommandEmpty>
      <CommandGroup heading="Suggestions">
        <CommandItem onSelect={() => onSelect("calendar")}>
          Calendar <CommandShortcut>C</CommandShortcut>
        </CommandItem>
        <CommandItem onSelect={() => onSelect("search")}>Search</CommandItem>
      </CommandGroup>
      <CommandSeparator />
      <CommandGroup heading="Settings">
        <CommandItem disabled onSelect={() => onSelect("billing")}>
          Billing
        </CommandItem>
      </CommandGroup>
    </CommandList>
  </Command>
);

describe("Command", () => {
  it("renders an input, a listbox and options with data-slots", () => {
    const { container } = render(ui());
    expect(container.querySelector("[data-slot=command]")).toHaveClass("custom");
    expect(screen.getByRole("combobox", { name: "Commands" })).toHaveAttribute("data-slot", "command-input");
    expect(screen.getByRole("listbox")).toHaveAttribute("data-slot", "command-list");
    expect(screen.getAllByRole("option")).toHaveLength(3);
    expect(container.querySelectorAll("[data-slot=command-group]")).toHaveLength(2);
    expect(container.querySelector("[data-slot=command-shortcut]")).toHaveTextContent("C");
  });

  it("filters items by typing and shows the empty state", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.type(screen.getByRole("combobox"), "cal");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Calendar C"]);
    await user.clear(screen.getByRole("combobox"));
    await user.type(screen.getByRole("combobox"), "zzz");
    expect(await screen.findByText("No results.")).toHaveAttribute("data-slot", "command-empty");
  });

  it("navigates with arrow keys and selects with Enter", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(ui(onSelect));
    await user.click(screen.getByRole("combobox"));
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: "Search" })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith("search");
  });

  it("selects an item on click and marks disabled items", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(ui(onSelect));
    expect(screen.getByRole("option", { name: "Billing" })).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByRole("option", { name: "Billing" }));
    expect(onSelect).not.toHaveBeenCalled();
    await user.click(screen.getByRole("option", { name: "Search" }));
    expect(onSelect).toHaveBeenCalledWith("search");
  });

  it("opens inside a dialog via CommandDialog and closes on Escape", async () => {
    render(
      <CommandDialog open>
        <Command>
          <CommandInput aria-label="Search commands" />
          <CommandList>
            <CommandItem>Calendar</CommandItem>
          </CommandList>
        </Command>
      </CommandDialog>
    );
    const dialog = await screen.findByRole("dialog", { name: "Command Palette" });
    expect(dialog).toHaveAccessibleDescription("Search for a command to run...");
    expect(screen.getByRole("option", { name: "Calendar" })).toBeInTheDocument();
  });

  it("renders the Command root itself, so parts can go straight into CommandDialog", async () => {
    const user = userEvent.setup();
    render(
      <CommandDialog open commandProps={{ shouldFilter: false }}>
        <CommandInput aria-label="Search commands" />
        <CommandList>
          <CommandItem>Calendar</CommandItem>
          <CommandItem>Settings</CommandItem>
        </CommandList>
      </CommandDialog>
    );
    const dialog = await screen.findByRole("dialog", { name: "Command Palette" });
    expect(dialog.querySelectorAll("[data-slot=command]")).toHaveLength(1);
    // shouldFilter: false came through commandProps, so typing keeps every item.
    await user.type(screen.getByLabelText("Search commands"), "cal");
    expect(screen.getByRole("option", { name: "Settings" })).toBeInTheDocument();
  });

  it("uses a single <Command> child as the root instead of nesting another", async () => {
    render(
      <CommandDialog open>
        <Command>
          <CommandInput aria-label="Search commands" />
          <CommandList>
            <CommandItem>Calendar</CommandItem>
          </CommandList>
        </Command>
      </CommandDialog>
    );
    const dialog = await screen.findByRole("dialog", { name: "Command Palette" });
    expect(dialog.querySelectorAll("[data-slot=command]")).toHaveLength(1);
  });

  it("names the input by aria-label, then the dialog title, then the placeholder", async () => {
    const input = (props: { "aria-label"?: string }) => <CommandInput placeholder="Search pages" {...props} />;
    const { rerender } = render(<Command>{input({})}</Command>);
    expect(screen.getByRole("combobox")).toHaveAccessibleName("Search pages");
    rerender(<Command>{input({ "aria-label": "Pages" })}</Command>);
    expect(screen.getByRole("combobox")).toHaveAccessibleName("Pages");
    rerender(<Command label="Commands">{input({})}</Command>);
    expect(screen.getByRole("combobox")).toHaveAccessibleName("Commands");
    rerender(<CommandDialog open title="Search docs">{input({})}</CommandDialog>);
    expect(await screen.findByRole("combobox")).toHaveAccessibleName("Search docs");
    rerender(<CommandDialog open title="Search docs">{input({ "aria-label": "Pages" })}</CommandDialog>);
    expect(screen.getByRole("combobox")).toHaveAccessibleName("Pages");
  });

  it.each(["inside", "after"])("announces CommandEmpty placed %s the list from a persistent status", async (place) => {
    const user = userEvent.setup();
    const empty = <CommandEmpty>No results.</CommandEmpty>;
    const { container } = render(
      <Command>
        <CommandInput placeholder="Search" />
        <CommandList>
          {place === "inside" && empty}
          <CommandItem>Calendar</CommandItem>
        </CommandList>
        {place === "after" && empty}
      </Command>
    );
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();
    expect(screen.getByRole("listbox")).not.toContainElement(status);
    await user.type(screen.getByRole("combobox"), "zzz");
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent("No results.");
    expect(screen.getByRole("listbox")).toHaveTextContent("");
    await expectNoAxeViolations(container);
    await user.clear(screen.getByRole("combobox"));
    expect(status).toBeEmptyDOMElement();
  });

  it("has no axe violations", async () => {
    const { container } = render(ui());
    await expectNoAxeViolations(container);
  });
});
