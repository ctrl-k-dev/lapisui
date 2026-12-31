import * as React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { XIcon } from "lucide-react";

import { Button } from "@ctrl-k/lapis-react/components/button";
import { ButtonGroup } from "@ctrl-k/lapis-react/components/button-group";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@ctrl-k/lapis-react/components/collapsible";
import { Combobox, ComboboxInput } from "@ctrl-k/lapis-react/components/combobox";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@ctrl-k/lapis-react/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@ctrl-k/lapis-react/components/dropdown-menu";
import { FieldSet } from "@ctrl-k/lapis-react/components/field";
import { InputGroupButton } from "@ctrl-k/lapis-react/components/input-group";
import { MessageAction } from "@ctrl-k/lapis-react/components/message-actions";
import { Popover, PopoverContent, PopoverTrigger } from "@ctrl-k/lapis-react/components/popover";
import { ResponseFeedback } from "@ctrl-k/lapis-react/components/response-feedback";
import { Tabs, TabsList, TabsTrigger } from "@ctrl-k/lapis-react/components/tabs";
import { ThemeProvider } from "@ctrl-k/lapis-react/components/theme-provider";
import { ThemeSwitch } from "@ctrl-k/lapis-react/components/theme-switch";
import { Toggle } from "@ctrl-k/lapis-react/components/toggle";
import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@ctrl-k/lapis-react/components/tooltip";
import { expectNoAxeViolations } from "./axe";

const tips = () => [...document.querySelectorAll<HTMLElement>("[data-slot=tooltip-content]")];
const shows = (text: string) => waitFor(() => expect(tips().map((tip) => tip.textContent)).toEqual([text]));
const gone = () => waitFor(() => expect(tips()).toEqual([]));
/** Long enough for a tooltip that shouldn't be there to have opened. */
const staysGone = async () => {
  await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
  expect(tips()).toEqual([]);
};
/** Until no tooltip has been open for so long that the next one waits again. */
const cold = () => act(() => new Promise((resolve) => setTimeout(resolve, 450)));

// Loaded by the first hover otherwise, which makes that test slower than the rest.
beforeAll(async () => {
  await import("@ctrl-k/lapis-react/lib/label-tooltip");
});

describe("label tooltip", () => {
  it.each(["icon", "icon-xs", "icon-sm", "icon-lg"] as const)("shows the aria-label at size %s on hover", async (size) => {
    const user = userEvent.setup();
    const { container } = render(
      <Button size={size} aria-label="Delete file">
        <XIcon />
      </Button>
    );
    await user.hover(screen.getByRole("button"));
    await shows("Delete file");
    expect(container.children).toHaveLength(1);
    await expectNoAxeViolations(tips()[0]!);
    await user.unhover(screen.getByRole("button"));
    await gone();
  });

  it("waits for the pointer to rest, then opens the next one at once", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Button size="icon" aria-label="Undo" />
        <Button size="icon" aria-label="Redo" />
        <Tooltip>
          <TooltipTrigger>Save</TooltipTrigger>
          <TooltipContent>Save it</TooltipContent>
        </Tooltip>
      </>
    );
    await cold();
    const [undo, redo, save] = screen.getAllByRole("button");
    await user.hover(undo!);
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(tips()).toEqual([]);
    await shows("Undo");
    await user.hover(redo!);
    await waitFor(() => expect(tips().map((tip) => tip.textContent)).toEqual(["Redo"]), { timeout: 100 });
    await user.hover(save!);
    await waitFor(() => expect(tips().map((tip) => tip.textContent)).toEqual(["Save it"]), { timeout: 100 });
  });

  it("doesn't open for a pointer that only passes", async () => {
    const user = userEvent.setup();
    render(<Button size="icon" aria-label="Undo" />);
    await cold();
    await user.hover(screen.getByRole("button"));
    await user.unhover(screen.getByRole("button"));
    await staysGone();
  });

  it("shows at once on focus", async () => {
    const user = userEvent.setup();
    render(<Button size="icon" aria-label="Undo" />);
    await cold();
    await user.tab();
    await waitFor(() => expect(tips()).toHaveLength(1), { timeout: 100 });
  });

  it("shows a name that a click changes before the pointer has rested", async () => {
    const user = userEvent.setup();
    function Copy() {
      const [copied, setCopied] = React.useState(false);
      return <Button size="icon" aria-label={copied ? "Copied" : "Copy"} onClick={() => setCopied(true)} />;
    }
    render(<Copy />);
    await cold();
    await user.click(screen.getByRole("button"));
    await waitFor(() => expect(tips().map((tip) => tip.textContent)).toEqual(["Copied"]), { timeout: 100 });
  });

  it("shows on keyboard focus and goes on blur", async () => {
    const user = userEvent.setup();
    render(<Button size="icon" aria-label="Delete file" />);
    await user.tab();
    await shows("Delete file");
    await user.tab();
    await gone();
  });

  it("covers InputGroupButton, whose icon sizes are its own", async () => {
    const user = userEvent.setup();
    render(<InputGroupButton size="icon-xs" aria-label="Show password" />);
    await user.hover(screen.getByRole("button"));
    await shows("Show password");
  });

  it("does nothing at text sizes, where title stays the browser's", async () => {
    const user = userEvent.setup();
    render(
      <Button aria-label="Save the file" title="Save">
        Save
      </Button>
    );
    await user.hover(screen.getByRole("button"));
    await staysGone();
    expect(screen.getByRole("button")).toHaveAttribute("title", "Save");
  });

  it("does not open on touch", async () => {
    render(<Button size="icon" aria-label="Delete file" />);
    fireEvent.pointerEnter(screen.getByRole("button"), { pointerType: "touch" });
    await staysGone();
  });

  it("stays while the pointer is on the tooltip", async () => {
    const user = userEvent.setup();
    render(<Button size="icon" aria-label="Delete file" />);
    const button = screen.getByRole("button");
    await user.hover(button);
    await shows("Delete file");
    const [tip] = tips();
    fireEvent.pointerOut(button, { relatedTarget: tip });
    fireEvent.pointerOver(tip!, { relatedTarget: button });
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(tips()).toEqual([tip]);
    // And back, which doesn't close it either.
    fireEvent.pointerOut(tip!, { relatedTarget: button });
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(tips()).toEqual([tip]);
    fireEvent.pointerOut(tip!, { relatedTarget: document.body });
    await gone();
  });

  describe("text", () => {
    it.each([
      ["sr-only text", () => <Button size="icon"><XIcon /><span className="sr-only">Close</span></Button>, "Close"],
      ["a labelled image", () => <Button size="icon"><span role="img" aria-label="Search" /></Button>, "Search"],
      ["aria-labelledby", () => <><b id="a">Remove</b><i id="b">Ada</i><Button size="icon" aria-label="x" aria-labelledby="a b" /></>, "Remove Ada"],
      ["title over aria-label", () => <Button size="icon" aria-label="Wrap: off" title="Wrap (W)" />, "Wrap (W)"],
      ["a name that adds to the visible text", () => <Button size="icon" aria-label="Page 3">3</Button>, "Page 3"],
    ])("comes from %s", async (_, button, text) => {
      const user = userEvent.setup();
      render(button());
      await user.hover(screen.getByRole("button"));
      await shows(text);
    });

    it.each([
      ["no name", () => <Button size="icon"><XIcon /></Button>],
      ["a name that repeats the visible text", () => <Button size="icon" aria-label="3">3</Button>],
      ["only visible text", () => <Button size="icon">3</Button>],
    ])("shows nothing for %s", async (_, button) => {
      const user = userEvent.setup();
      render(button());
      await user.hover(screen.getByRole("button"));
      await staysGone();
    });

    it("follows a label that changes, on the same button", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<Button size="icon" aria-label="Copy" />);
      const button = screen.getByRole("button");
      await user.tab();
      await shows("Copy");
      rerender(<Button size="icon" aria-label="Copied" />);
      await shows("Copied");
      expect(screen.getByRole("button")).toBe(button);
      expect(button).toHaveFocus();
    });

    it("closes on click, and shows again if that renames the button", async () => {
      const user = userEvent.setup();
      function Copy() {
        const [copied, setCopied] = React.useState(false);
        return <Button size="icon" aria-label={copied ? "Copied" : "Copy"} onClick={() => setTimeout(() => setCopied(true), 200)} />;
      }
      render(<Copy />);
      await user.click(screen.getByRole("button"));
      await gone();
      await shows("Copied");
    });
  });

  describe("title", () => {
    it("is the name when there is no other", () => {
      render(<Button size="icon" title="Settings"><XIcon /></Button>);
      const button = screen.getByRole("button", { name: "Settings" });
      expect(button).not.toHaveAttribute("title");
      expect(button).not.toHaveAccessibleDescription();
    });

    it.each([
      ["aria-label", () => <Button size="icon" title="Settings (S)" aria-label="Settings" />],
      ["sr-only text", () => <Button size="icon" title="Settings (S)"><XIcon /><span className="sr-only">Settings</span></Button>],
      ["aria-labelledby", () => <><span id="n">Settings</span><Button size="icon" title="Settings (S)" aria-labelledby="n" /></>],
      ["the render element", () => <Button size="icon" title="Settings (S)" nativeButton={false} render={<div aria-label="Settings" />} />],
    ])("is the description next to %s", (_, button) => {
      render(button());
      expect(screen.getByRole("button", { name: "Settings" })).toHaveAttribute("aria-description", "Settings (S)");
      expect(screen.getByRole("button")).not.toHaveAttribute("title");
    });

    it("isn't repeated as the description", () => {
      render(<Button size="icon" title="Settings" aria-label="Settings" />);
      expect(screen.getByRole("button")).not.toHaveAttribute("aria-description");
    });
  });

  describe("explicit Tooltip", () => {
    it("wins", async () => {
      const user = userEvent.setup();
      render(
        <Tooltip>
          <TooltipTrigger render={<Button size="icon" aria-label="Save" />} />
          <TooltipContent>Save now</TooltipContent>
        </Tooltip>
      );
      await user.hover(screen.getByRole("button"));
      await shows("Save now");
      await user.unhover(screen.getByRole("button"));
      await gone();
      await user.tab();
      await shows("Save now");
    });

    it("wins when disabled, and through another trigger", async () => {
      const user = userEvent.setup();
      render(
        <Tooltip disabled>
          <TooltipTrigger render={<DropdownMenuTriggerInMenu />} />
          <TooltipContent>More</TooltipContent>
        </Tooltip>
      );
      await user.hover(screen.getByRole("button"));
      await staysGone();
    });

    it("MessageAction shows one, or none with tooltip={false}", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<MessageAction label="Copy" />);
      await user.hover(screen.getByRole("button"));
      await shows("Copy");
      rerender(<MessageAction key="off" label="Copy" tooltip={false} />);
      await user.hover(screen.getByRole("button"));
      await staysGone();
    });
  });

  describe("disabled", () => {
    it("never shows, and goes when the button is disabled under it", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<Button size="icon" aria-label="Next" />);
      const button = screen.getByRole("button");
      await user.hover(button);
      await shows("Next");
      rerender(<Button size="icon" aria-label="Next" disabled />);
      await gone();
      expect(screen.getByRole("button")).toBe(button);
      // The pointer may have left in the meantime, which a disabled button doesn't report.
      rerender(<Button size="icon" aria-label="Next" />);
      await staysGone();
    });

    it("goes when a FieldSet disables the button", async () => {
      const user = userEvent.setup();
      const ui = (disabled: boolean) => (
        <FieldSet disabled={disabled}>
          <Button size="icon" aria-label="Native" />
          <Button size="icon" aria-label="Other" nativeButton={false} render={<div />} />
        </FieldSet>
      );
      const { rerender } = render(ui(false));
      await user.tab();
      await shows("Native");
      rerender(ui(true));
      await gone();
      rerender(ui(false));
      await user.hover(screen.getByRole("button", { name: "Other" }));
      await shows("Other");
      rerender(ui(true));
      await gone();
    });

    it("shows with focusableWhenDisabled", async () => {
      const user = userEvent.setup();
      render(<Button size="icon" aria-label="Send" disabled focusableWhenDisabled />);
      await user.tab();
      await shows("Send");
    });
  });

  describe("with other components", () => {
    it("leaves a menu trigger's props alone and gives way to its menu", async () => {
      const user = userEvent.setup();
      const ref = React.createRef<HTMLButtonElement>();
      const onFocus = vi.fn();
      const onPointerEnter = vi.fn();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger
            ref={ref}
            id="more"
            render={<Button size="icon" aria-label="More" onFocus={onFocus} onPointerEnter={onPointerEnter} />}
          />
          <DropdownMenuContent>
            <DropdownMenuItem>Rename</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
      const trigger = screen.getByRole("button", { name: "More" });
      expect(ref.current).toBe(trigger);
      const before = trigger.getAttributeNames().sort();
      await user.hover(trigger);
      await shows("More");
      expect(onPointerEnter).toHaveBeenCalledTimes(1);
      expect(trigger.getAttributeNames().sort()).toEqual(before);
      expect(trigger).toHaveAttribute("id", "more");
      expect(trigger).toHaveAttribute("data-slot", "dropdown-menu-trigger");
      await user.click(trigger);
      expect(await screen.findByRole("menuitem", { name: "Rename" })).toBeInTheDocument();
      expect(trigger).toHaveAttribute("aria-expanded", "true");
      expect(trigger).toHaveAttribute("data-popup-open");
      expect(onFocus).toHaveBeenCalled();
      await gone();
    });

    it("gives way to a popover opened from the keyboard", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger render={<Button size="icon" aria-label="Filter" />} />
          <PopoverContent aria-label="Filters">Filters</PopoverContent>
        </Popover>
      );
      await user.tab();
      await shows("Filter");
      await user.keyboard("{Enter}");
      expect(await screen.findByRole("dialog")).toBeInTheDocument();
      await gone();
    });

    it("names a combobox's own trigger", async () => {
      const user = userEvent.setup();
      render(
        <Combobox items={["a"]}>
          <ComboboxInput aria-label="Letter" />
        </Combobox>
      );
      await user.hover(screen.getByRole("button", { name: "Open" }));
      await shows("Open");
    });

    it("still shows on an expanded Collapsible trigger", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible defaultOpen>
          <CollapsibleTrigger render={<Button size="icon" aria-label="Toggle" />} />
          <CollapsibleContent>Content</CollapsibleContent>
        </Collapsible>
      );
      await user.hover(screen.getByRole("button"));
      await shows("Toggle");
    });

    it("one Escape closes the tooltip and the dialog it is in", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger render={<Button />}>Edit</DialogTrigger>
          <DialogContent>
            <DialogTitle>Edit</DialogTitle>
          </DialogContent>
        </Dialog>
      );
      await user.click(screen.getByRole("button", { name: "Edit" }));
      await screen.findByRole("dialog");
      await user.hover(screen.getByRole("button", { name: "Close" }));
      await shows("Close");
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      await gone();
    });

    it("Escape alone closes the tooltip and keeps focus", async () => {
      const user = userEvent.setup();
      render(<Button size="icon" aria-label="Delete file" />);
      await user.tab();
      await shows("Delete file");
      await user.keyboard("{Escape}");
      await gone();
      expect(screen.getByRole("button")).toHaveFocus();
    });

    it("adds nothing to a ButtonGroup", async () => {
      const user = userEvent.setup();
      render(
        <ButtonGroup>
          <Button size="icon" aria-label="Left" />
          <Button size="icon" aria-label="Right" />
        </ButtonGroup>
      );
      const group = screen.getByRole("group");
      expect(group.children).toHaveLength(2);
      await user.hover(screen.getByRole("button", { name: "Right" }));
      await shows("Right");
      expect(group.children).toHaveLength(2);
    });
  });

  describe("controls without an icon size", () => {
    const wrappers = {
      Toggle: (props: React.ComponentProps<typeof Toggle>) => <Toggle {...props} />,
      ToggleGroupItem: (props: React.ComponentProps<typeof Toggle>) => (
        <ToggleGroup>
          <ToggleGroupItem value="a" {...props} />
        </ToggleGroup>
      ),
      TabsTrigger: ({ children, title, "aria-label": label }: React.ComponentProps<typeof Toggle>) => (
        <Tabs>
          <TabsList>
            <TabsTrigger value="a" title={title} aria-label={label}>
              {children}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      ),
    };
    const control = () => screen.getByRole(screen.queryByRole("tab") ? "tab" : "button");

    describe.each(Object.entries(wrappers))("%s", (_, Control) => {
      it("shows its name when it has no text, on hover and focus", async () => {
        const user = userEvent.setup();
        render(<Control aria-label="Bold"><XIcon /></Control>);
        await user.hover(control());
        await shows("Bold");
        await user.unhover(control());
        await gone();
        await user.tab();
        await shows("Bold");
        expect(control().parentElement!.querySelectorAll("[data-slot=tooltip-content]")).toHaveLength(0);
      });

      it("shows nothing next to text, and leaves title to the browser", async () => {
        const user = userEvent.setup();
        render(<Control aria-label="Bold text" title="Bold"><XIcon />Bold</Control>);
        await user.hover(control());
        await staysGone();
        expect(control()).toHaveAttribute("title", "Bold");
      });

      it("uses title without the browser's tooltip when it has no text", async () => {
        const user = userEvent.setup();
        render(<Control title="Bold"><XIcon /><span className="sr-only" /></Control>);
        expect(control()).not.toHaveAttribute("title");
        expect(control()).toHaveAccessibleName("Bold");
        await user.hover(control());
        await shows("Bold");
      });

      it("keeps the control and its focus when text comes and goes", async () => {
        const user = userEvent.setup();
        const { rerender } = render(<Control aria-label="Bold"><XIcon /></Control>);
        const element = control();
        await user.tab();
        await shows("Bold");
        rerender(<Control aria-label="Bold"><XIcon />Bold</Control>);
        await gone();
        rerender(<Control aria-label="Bold"><XIcon /></Control>);
        expect(control()).toBe(element);
        expect(element).toHaveFocus();
      });
    });

    it("closes when a toggle is pressed", async () => {
      const user = userEvent.setup();
      const onPressedChange = vi.fn();
      render(<Toggle aria-label="Bold" onPressedChange={onPressedChange} />);
      await user.hover(screen.getByRole("button"));
      await shows("Bold");
      await user.click(screen.getByRole("button"));
      expect(onPressedChange).toHaveBeenCalledTimes(1);
      await gone();
      await staysGone();
    });

    it("follows the arrow keys through a group, and through tabs with a disabled one", async () => {
      const user = userEvent.setup();
      // jsdom doesn't count focus moved by an arrow key as visible.
      const matches = Element.prototype.matches;
      const spy = vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector) {
        return selector === ":focus-visible" ? this === document.activeElement : matches.call(this, selector);
      });
      const { unmount } = render(
        <ToggleGroup>
          <ToggleGroupItem value="b" aria-label="Bold" />
          <ToggleGroupItem value="i" aria-label="Italic" />
        </ToggleGroup>
      );
      await user.tab();
      await shows("Bold");
      await user.keyboard("{ArrowRight}");
      await shows("Italic");
      unmount();
      render(
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a" aria-label="Files" />
            <TabsTrigger value="b" aria-label="History" disabled />
          </TabsList>
        </Tabs>
      );
      await user.tab();
      await shows("Files");
      await user.keyboard("{ArrowRight}");
      await shows("History");
      spy.mockRestore();
    });

    it("doesn't show on a disabled toggle", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<Toggle aria-label="Bold" />);
      await user.hover(screen.getByRole("button"));
      await shows("Bold");
      rerender(<Toggle aria-label="Bold" disabled />);
      await gone();
      rerender(<Toggle aria-label="Bold" />);
      await staysGone();
    });

    it("leaves ResponseFeedback with its own tooltip only", async () => {
      const user = userEvent.setup();
      render(<ResponseFeedback />);
      const [up] = screen.getAllByRole("button");
      await user.hover(up!);
      await shows(up!.getAttribute("aria-label")!);
    });

    it("names ThemeSwitch options, unless they show their labels", async () => {
      const user = userEvent.setup();
      const ui = (showLabels: boolean) => (
        <ThemeProvider>
          <ThemeSwitch label="Theme" labels={{ light: "Light", dark: "Dark", system: "System" }} showLabels={showLabels} />
        </ThemeProvider>
      );
      const { rerender } = render(ui(false));
      await user.hover(screen.getByRole("button", { name: "Dark" }));
      await shows("Dark");
      rerender(ui(true));
      await gone();
      await user.hover(screen.getByRole("button", { name: "Light" }));
      await staysGone();
    });
  });

  it("keeps the button and its focus when the size changes", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Button size="icon" aria-label="Search" />);
    const button = screen.getByRole("button");
    await user.tab();
    await shows("Search");
    rerender(<Button>Search</Button>);
    await gone();
    expect(screen.getByRole("button")).toBe(button);
    expect(button).toHaveFocus();
  });

  it("hydrates without a mismatch", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const ui = <Button size="icon" title="Settings"><XIcon /></Button>;
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(ui);
    expect(container.firstElementChild).toHaveAttribute("aria-label", "Settings");
    expect(container.children).toHaveLength(1);
    const root = await act(async () => hydrateRoot(container, ui));
    expect(error).not.toHaveBeenCalled();
    const user = userEvent.setup();
    await user.hover(container.firstElementChild!);
    await shows("Settings");
    await act(async () => root.unmount());
    container.remove();
    error.mockRestore();
  });
});

function DropdownMenuTriggerInMenu(props: React.ComponentProps<typeof DropdownMenuTrigger>) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger {...props} render={<Button size="icon" aria-label="More" />} />
    </DropdownMenu>
  );
}
