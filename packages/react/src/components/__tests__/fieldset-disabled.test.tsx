import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
} from "@ctrl-k/lapis-react/components/alert-dialog";
import { Button } from "@ctrl-k/lapis-react/components/button";
import { Checkbox } from "@ctrl-k/lapis-react/components/checkbox";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxValue,
} from "@ctrl-k/lapis-react/components/combobox";
import { Command, CommandInput, CommandItem, CommandList } from "@ctrl-k/lapis-react/components/command";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@ctrl-k/lapis-react/components/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@ctrl-k/lapis-react/components/dropdown-menu";
import { FieldLegend, FieldSet } from "@ctrl-k/lapis-react/components/field";
import { focusFirstInvalid, useForm } from "@ctrl-k/lapis-react/components/form";
import { Input } from "@ctrl-k/lapis-react/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@ctrl-k/lapis-react/components/popover";
import { RadioGroup, RadioGroupItem } from "@ctrl-k/lapis-react/components/radio-group";
import { Sheet, SheetContent, SheetTitle } from "@ctrl-k/lapis-react/components/sheet";
import { Slider } from "@ctrl-k/lapis-react/components/slider";
import { Switch } from "@ctrl-k/lapis-react/components/switch";
import { Toggle } from "@ctrl-k/lapis-react/components/toggle";
import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group";
import { expectNoAxeViolations } from "./axe";

// user-event itself skips everything in a disabled fieldset, spans included, so
// these click with fireEvent and read tabindex. e2e/focus.spec.ts presses Tab.

/** Controls the browser doesn't disable by itself, each with something set or pressed. */
const CONTROLS: { name: string; role: string; control: (disabled?: false) => ReactElement }[] = [
  { name: "Checkbox", role: "checkbox", control: (d) => <Checkbox aria-label="Sync" defaultChecked disabled={d} /> },
  { name: "Switch", role: "switch", control: (d) => <Switch aria-label="Sync" defaultChecked disabled={d} /> },
  {
    name: "RadioGroup",
    role: "radio",
    control: (d) => (
      <RadioGroup aria-label="Plan" defaultValue="pro" disabled={d}>
        <RadioGroupItem value="pro" aria-label="Pro" disabled={d} />
      </RadioGroup>
    ),
  },
  {
    name: "Toggle that is not a <button>",
    role: "button",
    control: (d) => (
      <Toggle nativeButton={false} render={<span />} defaultPressed disabled={d}>
        Bold
      </Toggle>
    ),
  },
  {
    name: "ToggleGroup whose items are not <button>s",
    role: "button",
    control: (d) => (
      <ToggleGroup aria-label="Style" defaultValue={["bold"]} disabled={d}>
        <ToggleGroupItem value="bold" nativeButton={false} render={<span />}>
          Bold
        </ToggleGroupItem>
      </ToggleGroup>
    ),
  },
];

const page = (disabled: boolean, control: ReactElement) => (
  <>
    <FieldSet disabled={disabled}>
      <FieldLegend>Settings</FieldLegend>
      {control}
    </FieldSet>
    <button>After</button>
  </>
);

const state = (element: HTMLElement) => element.getAttribute("aria-checked") ?? element.getAttribute("aria-pressed");

describe("a disabled FieldSet", () => {
  it.each(CONTROLS)("disables a $name until it is enabled again, keeping its value", async ({ role, control }) => {
    const user = userEvent.setup();
    const { container, rerender } = render(page(true, control()));
    const element = () => within(screen.getByRole("group", { name: "Settings" })).getByRole(role);
    expect(element()).toHaveAttribute("aria-disabled", "true");
    expect(element()).toHaveAttribute("data-disabled");
    expect(element()).toHaveAttribute("tabindex", "-1");
    fireEvent.click(element());
    expect(state(element())).toBe("true");
    await expectNoAxeViolations(container);

    rerender(page(false, control()));
    expect(element()).not.toHaveAttribute("aria-disabled", "true");
    expect(state(element())).toBe("true");
    screen.getByRole("button", { name: "After" }).focus();
    await user.tab({ shift: true });
    expect(element()).toHaveFocus();
  });

  it.each(CONTROLS)("isn't undone by disabled={false} on a $name", ({ role, control }) => {
    render(page(true, control(false)));
    expect(within(screen.getByRole("group", { name: "Settings" })).getByRole(role)).toHaveAttribute("aria-disabled", "true");
  });

  it("disables a control in the server's HTML too", () => {
    expect(renderToString(page(true, <Checkbox aria-label="Sync" />))).toMatch(/role="checkbox"[^>]*aria-disabled="true"/);
  });

  it("disables a Slider as a whole, so its track is dimmed and can't be dragged", () => {
    const { container, rerender } = render(page(true, <Slider aria-label="Volume" defaultValue={40} />));
    expect(container.querySelector("[data-slot=slider]")).toHaveAttribute("data-disabled");
    // jsdom has no layout, so Base UI keeps the thumb hidden.
    expect(screen.getByRole("slider", { hidden: true })).toBeDisabled();
    rerender(page(false, <Slider aria-label="Volume" defaultValue={40} />));
    expect(container.querySelector("[data-slot=slider]")).not.toHaveAttribute("data-disabled");
    expect(screen.getByRole("slider", { hidden: true })).toHaveValue("40");
  });

  it.each([
    { what: "a span", element: <span /> },
    { what: "a link", element: <a href="#details" /> },
  ])("disables a Button rendered as $what", async ({ element }) => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const button = (
      <Button nativeButton={false} render={element} onClick={onClick}>
        Details
      </Button>
    );
    const { rerender } = render(page(true, button));
    const details = () => screen.getByRole("button", { name: "Details" });
    expect(details()).toHaveAttribute("aria-disabled", "true");
    expect(details()).toHaveAttribute("tabindex", "-1");
    fireEvent.click(details());
    expect(onClick).not.toHaveBeenCalled();
    rerender(page(false, button));
    await user.click(details());
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("disables a Combobox's chips", async () => {
    const user = userEvent.setup();
    const chips = (
      <Combobox items={["Apple", "Pear"]} multiple defaultValue={["Apple", "Pear"]}>
        <ComboboxChips>
          <ComboboxValue>
            {(values: string[]) => values.map((value) => <ComboboxChip key={value}>{value}</ComboboxChip>)}
          </ComboboxValue>
          <ComboboxChipsInput aria-label="Fruit" />
        </ComboboxChips>
      </Combobox>
    );
    const { container, rerender } = render(page(true, chips));
    const all = () => [...container.querySelectorAll<HTMLElement>("[data-slot=combobox-chip]")];
    expect(all()).toHaveLength(2);
    for (const chip of all()) expect(chip).toHaveAttribute("aria-disabled", "true");
    fireEvent.keyDown(all()[0]!, { key: "Backspace" });
    expect(all()).toHaveLength(2);

    rerender(page(false, chips));
    all()[0]!.focus();
    await user.keyboard("{Backspace}");
    expect(all().map((chip) => chip.textContent)).toEqual(["Pear"]);
  });

  it("disables the items of a Command", () => {
    const onSelect = vi.fn();
    render(
      page(
        true,
        <Command>
          <CommandInput placeholder="Search" />
          <CommandList>
            <CommandItem onSelect={onSelect}>Copy</CommandItem>
          </CommandList>
        </Command>,
      ),
    );
    expect(screen.getByRole("option")).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("option"));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("disables radios when it is inside the RadioGroup", () => {
    render(
      <RadioGroup aria-label="Plan">
        <RadioGroupItem value="free" aria-label="Free" />
        <FieldSet disabled>
          <RadioGroupItem value="pro" aria-label="Pro" />
        </FieldSet>
      </RadioGroup>,
    );
    expect(screen.getByRole("radio", { name: "Free" })).not.toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("radio", { name: "Pro" })).toHaveAttribute("aria-disabled", "true");
  });
});

describe("nested FieldSets", () => {
  it("disable everything inside the outer one, whatever the inner one says", () => {
    render(
      <FieldSet disabled>
        <FieldSet disabled={false}>
          <Checkbox aria-label="Inner" />
        </FieldSet>
      </FieldSet>,
    );
    expect(screen.getByRole("checkbox")).toHaveAttribute("aria-disabled", "true");
  });

  it("leave the outer one alone when only the inner one is disabled", () => {
    render(
      <FieldSet>
        <Checkbox aria-label="Outer" />
        <FieldSet disabled>
          <Checkbox aria-label="Inner" />
        </FieldSet>
      </FieldSet>,
    );
    expect(screen.getByRole("checkbox", { name: "Outer" })).not.toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("checkbox", { name: "Inner" })).toHaveAttribute("aria-disabled", "true");
  });
});

/** Each legend holds a native input too, so the browser's own rule is the reference. */
describe("the legend of a disabled FieldSet", () => {
  const pair = (name: string) => (
    <>
      <Checkbox aria-label={`${name} checkbox`} />
      <Input aria-label={`${name} input`} />
    </>
  );
  const expectDisabled = (name: string, disabled: boolean) => {
    const input = screen.getByRole("textbox", { name: `${name} input` });
    expect(input.matches(":disabled"), `${name} input`).toBe(disabled);
    const checkbox = screen.getByRole("checkbox", { name: `${name} checkbox` });
    expect(checkbox.getAttribute("aria-disabled") === "true", `${name} checkbox`).toBe(disabled);
  };

  it("keeps its controls enabled", () => {
    render(
      <FieldSet disabled>
        <FieldLegend>{pair("Legend")}</FieldLegend>
        {pair("Body")}
      </FieldSet>,
    );
    expectDisabled("Legend", false);
    expectDisabled("Body", true);
  });

  it("doesn't when a FieldSet further out is disabled", () => {
    render(
      <FieldSet disabled>
        <FieldSet disabled>
          <FieldLegend>{pair("Legend")}</FieldLegend>
        </FieldSet>
      </FieldSet>,
    );
    expectDisabled("Legend", true);
  });

  it("is only the first one, directly inside the FieldSet", () => {
    const ui = (first: boolean) => (
      <FieldSet disabled>
        {first && <FieldLegend key="first">{pair("First")}</FieldLegend>}
        <FieldLegend key="second">{pair("Second")}</FieldLegend>
        <div>
          <FieldLegend>{pair("Wrapped")}</FieldLegend>
        </div>
      </FieldSet>
    );
    const { rerender } = render(ui(true));
    expectDisabled("First", false);
    expectDisabled("Second", true);
    expectDisabled("Wrapped", true);
    rerender(ui(false));
    expectDisabled("Second", false);
  });

  it("still takes a ref", () => {
    const ref = { current: null as HTMLLegendElement | null };
    render(<FieldLegend ref={ref}>Settings</FieldLegend>);
    expect(ref.current).toBe(screen.getByText("Settings"));
  });
});

describe("a popup rendered inside a disabled FieldSet", () => {
  const checkbox = <Checkbox aria-label="In the popup" />;
  it.each([
    {
      name: "Dialog",
      popup: (
        <Dialog defaultOpen>
          <DialogContent>
            <DialogTitle>Title</DialogTitle>
            {checkbox}
          </DialogContent>
        </Dialog>
      ),
    },
    {
      name: "AlertDialog",
      popup: (
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            {checkbox}
          </AlertDialogContent>
        </AlertDialog>
      ),
    },
    {
      name: "Sheet",
      popup: (
        <Sheet defaultOpen>
          <SheetContent>
            <SheetTitle>Title</SheetTitle>
            {checkbox}
          </SheetContent>
        </Sheet>
      ),
    },
    {
      name: "Popover",
      popup: (
        <Popover defaultOpen>
          <PopoverTrigger>Open</PopoverTrigger>
          <PopoverContent>{checkbox}</PopoverContent>
        </Popover>
      ),
    },
    {
      name: "DropdownMenu",
      popup: (
        <DropdownMenu defaultOpen>
          <DropdownMenuTrigger>Open</DropdownMenuTrigger>
          <DropdownMenuContent>{checkbox}</DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ])("keeps the controls of a $name usable", async ({ popup }) => {
    const user = userEvent.setup();
    render(<FieldSet disabled>{popup}</FieldSet>);
    const box = await screen.findByRole("checkbox", { name: "In the popup" });
    expect(box).not.toHaveAttribute("aria-disabled", "true");
    await user.click(box);
    expect(box).toHaveAttribute("aria-checked", "true");
  });

  it("has a disabled trigger, also when that is a Button that is not a <button>", () => {
    render(
      <FieldSet disabled>
        <Dialog>
          <DialogTrigger nativeButton={false} render={<Button nativeButton={false} render={<span />} />}>
            Open
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>Title</DialogTitle>
          </DialogContent>
        </Dialog>
      </FieldSet>,
    );
    const trigger = screen.getByRole("button", { name: "Open" });
    expect(trigger).toHaveAttribute("aria-disabled", "true");
    expect(trigger).toHaveAttribute("tabindex", "-1");
    fireEvent.click(trigger);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("form fields in a disabled FieldSet", () => {
  function Fields({ disabled }: { disabled: boolean }) {
    const form = useForm({ defaultValues: { name: "Ada", updates: true, plan: "pro" } });
    return (
      <FieldSet disabled={disabled}>
        <form.AppField name="name">{(field) => <field.TextField label="Name" />}</form.AppField>
        <form.AppField name="updates">{(field) => <field.CheckboxField label="Updates" />}</form.AppField>
        <form.AppField name="plan">
          {(field) => <field.RadioGroupField label="Plan" options={[{ value: "pro", label: "Pro" }]} />}
        </form.AppField>
      </FieldSet>
    );
  }

  it("dim their labels, as with their own disabled prop", () => {
    const { container, rerender } = render(<Fields disabled />);
    const fields = [...container.querySelectorAll("[data-slot=field]")];
    expect(fields).toHaveLength(3);
    for (const field of fields) expect(field).toHaveAttribute("data-disabled", "true");
    rerender(<Fields disabled={false} />);
    for (const field of fields) expect(field).not.toHaveAttribute("data-disabled");
  });

  it("are skipped when focus moves to the first invalid control", () => {
    const { container } = render(
      <>
        <FieldSet disabled>
          <Input aria-label="Disabled" aria-invalid />
        </FieldSet>
        <Input aria-label="Enabled" aria-invalid />
      </>,
    );
    expect(focusFirstInvalid(container)).toBe(screen.getByRole("textbox", { name: "Enabled" }));
    expect(screen.getByRole("textbox", { name: "Enabled" })).toHaveFocus();
  });
});
