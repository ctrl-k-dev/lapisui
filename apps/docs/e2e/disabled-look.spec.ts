import LZString from "lz-string";
import { expect, test, type Page } from "./fixtures";

/**
 * How dim each disabled control ends up on screen: the product of `opacity` on
 * it and everything around it. 0.6 means dimmed, and dimmed once. Base UI
 * renders some controls as a <span>, which `:disabled` never matches, and only a
 * browser applies the styles. Like fieldset.spec.ts, it runs in the playground.
 *
 * `data-look` is on the element to measure, with the expected result when it
 * isn't 0.6. Text that should be dimmed with a control is measured too.
 */
const CODE = `
import * as React from "react"
import {
  Button, Checkbox, Combobox, ComboboxChip, ComboboxChips, ComboboxChipsInput, ComboboxInput, ComboboxTrigger,
  ComboboxValue, Dialog, DialogTrigger, Field, FieldContent, FieldLabel, FieldSet, FieldTitle, Input, InputGroup,
  InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText, Label, RadioGroup, RadioGroupItem, Select,
  SelectTrigger, SelectValue, Slider, Switch, Toggle, ToggleGroup, ToggleGroupItem, Tooltip, TooltipTrigger,
} from "@ctrl-k/lapis"

const FRUIT = ["Apple", "Pear"]
const span = { nativeButton: false, render: <span /> }

function Controls({ disabled }) {
  const field = { "data-disabled": disabled || undefined }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Checkbox id="checkbox" data-look="checkbox" aria-label="Checkbox" disabled={disabled} />
        <Label htmlFor="checkbox" data-look="label after checkbox">Checkbox</Label>
      </div>
      <Checkbox data-look="checked checkbox" aria-label="Checked" defaultChecked disabled={disabled} />
      <Checkbox data-look="invalid checkbox" aria-label="Invalid" aria-invalid disabled={disabled} />
      <Field orientation="horizontal" {...field}>
        <Checkbox id="in-field" data-look="checkbox in field" disabled={disabled} />
        <FieldLabel htmlFor="in-field" data-look="field label">In a field</FieldLabel>
      </Field>
      <Field {...field}>
        <FieldLabel data-look="field label around checkbox">
          <Checkbox data-look="checkbox in field label" disabled={disabled} /> Wrapped
        </FieldLabel>
      </Field>
      <div className="group" {...field}>
        <Label data-look="label around switch"><Switch data-look="switch in label" disabled={disabled} /> Wrapped</Label>
      </div>
      <RadioGroup aria-label="Radios" defaultValue="Apple" disabled={disabled}>
        {FRUIT.map((fruit) => (
          <Field key={fruit} orientation="horizontal" {...field}>
            <RadioGroupItem id={fruit} value={fruit} data-look={"radio " + fruit} />
            <FieldLabel htmlFor={fruit} data-look={"radio label " + fruit}>{fruit}</FieldLabel>
          </Field>
        ))}
      </RadioGroup>
      <RadioGroup aria-label="Cards" defaultValue="Apple" disabled={disabled}>
        <FieldLabel htmlFor="card">
          <Field orientation="horizontal" {...field}>
            <FieldContent><FieldTitle data-look="card title">Card</FieldTitle></FieldContent>
            <RadioGroupItem id="card" value="Apple" data-look="card radio" />
          </Field>
        </FieldLabel>
      </RadioGroup>
      <RadioGroup aria-label="One of them" defaultValue="Pear">
        <RadioGroupItem value="Apple" aria-label="Apple" data-look="single radio" disabled={disabled} />
      </RadioGroup>
      <Switch data-look="switch" aria-label="Switch" disabled={disabled} />
      <Slider aria-label="Slider" defaultValue={40} disabled={disabled} />
      <Button data-look="button" disabled={disabled}>Button</Button>
      <Button data-look="span button" variant="outline" {...span} disabled={disabled}>Span button</Button>
      <Button data-look="focusable button" focusableWhenDisabled disabled={disabled}>Focusable</Button>
      <Button data-look="focusable span button" focusableWhenDisabled {...span} disabled={disabled}>Focusable span</Button>
      <Dialog>
        <DialogTrigger disabled={disabled} nativeButton={false} render={<Button data-look="span trigger" {...span} />}>Open</DialogTrigger>
      </Dialog>
      <Toggle data-look="toggle" disabled={disabled}>Toggle</Toggle>
      <Toggle data-look="span toggle" defaultPressed {...span} disabled={disabled}>Span toggle</Toggle>
      <ToggleGroup aria-label="Toggles" disabled={disabled}>
        <ToggleGroupItem value="a" data-look="toggle item">A</ToggleGroupItem>
        <ToggleGroupItem value="b" data-look="span toggle item" {...span}>B</ToggleGroupItem>
      </ToggleGroup>
      <Select items={FRUIT.map((value) => ({ value, label: value }))} defaultValue="Apple" disabled={disabled}>
        <SelectTrigger aria-label="Select" data-look="select"><SelectValue /></SelectTrigger>
      </Select>
      <InputGroup>
        <InputGroupAddon><InputGroupText data-look="input group text">$</InputGroupText></InputGroupAddon>
        <InputGroupInput aria-label="Amount" data-look="input group input" disabled={disabled} />
        <InputGroupAddon align="inline-end">
          <InputGroupButton data-look="input group button" disabled={disabled}>Copy</InputGroupButton>
          <InputGroupButton data-look="input group span button" {...span} disabled={disabled}>Clear</InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <InputGroup {...field}>
        <InputGroupAddon><InputGroupText data-look="disabled input group text">$</InputGroupText></InputGroupAddon>
        <InputGroupInput aria-label="Total" disabled={disabled} />
      </InputGroup>
      <Combobox items={FRUIT} defaultValue="Apple" disabled={disabled}>
        <ComboboxInput aria-label="Combobox" data-look="combobox input" showClear />
      </Combobox>
      <Combobox items={FRUIT} disabled={disabled}>
        <ComboboxTrigger data-look="combobox trigger">Pick</ComboboxTrigger>
      </Combobox>
      <Combobox items={FRUIT} multiple defaultValue={FRUIT} disabled={disabled}>
        <ComboboxChips data-look="combobox chips">
          <ComboboxValue>
            {(values) => values.map((value) => <ComboboxChip key={value} data-look={"chip " + value}>{value}</ComboboxChip>)}
          </ComboboxValue>
          <ComboboxChipsInput aria-label="Chips" data-look="chips input" />
        </ComboboxChips>
      </Combobox>
    </div>
  )
}

export default function App() {
  const [mode, setMode] = React.useState("enabled")
  return (
    <main className="flex w-full max-w-md flex-col gap-4">
      <h1>Disabled</h1>
      {["enabled", "own", "fieldset"].map((name) => <button key={name} onClick={() => setMode(name)}>{name}</button>)}
      <FieldSet key={mode} data-mode={mode} disabled={mode === "fieldset"}>
        <Controls disabled={mode === "own"} />
      </FieldSet>
      <section aria-label="Enabled">
        <InputGroup>
          <InputGroupInput aria-label="Enabled" data-look="input beside a disabled button" />
          <InputGroupAddon align="inline-end">
            <InputGroupButton data-look="lone disabled button" disabled>Copy</InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <Field orientation="horizontal">
          <Checkbox aria-label="Other" data-look="checkbox beside a disabled input" />
          <Input aria-label="Other value" disabled />
        </Field>
        <RadioGroup aria-label="Flat list">
          <RadioGroupItem id="flat-1" value="1" disabled />
          <Label htmlFor="flat-1" data-look="label of a disabled radio">One</Label>
          <RadioGroupItem id="flat-2" value="2" data-look="radio after a disabled one" />
          <Label htmlFor="flat-2" data-look="its label">Two</Label>
        </RadioGroup>
        <Tooltip disabled>
          <TooltipTrigger render={<Button data-look="trigger of a disabled tooltip" />}>Save</TooltipTrigger>
        </Tooltip>
      </section>
    </main>
  )
}
`;

async function open(page: Page, code: string, theme: string) {
  // A share link, as in src/lib/share.ts, which Playwright can't import.
  const share = JSON.stringify({ v: 1, kind: "playground", code, theme });
  await page.goto(`/playground#s=${LZString.compressToEncodedURIComponent(share)}`);
  return page.frameLocator('[data-testid="playground-iframe"]');
}

/** Text a Field dims only through its own `data-disabled`, which a FieldSet doesn't set. */
const FIELD_TEXT = ["field label around checkbox", "label around switch", "card title"];

for (const theme of ["light", "dark"]) {
  test(`disabled controls are dimmed once: ${theme}`, async ({ page }) => {
    const frame = await open(page, CODE, theme);

    const looks = (within: string) =>
      frame.locator(within).evaluate((root) => {
        const effective = (el: Element | null): number =>
          el ? Number(getComputedStyle(el).opacity) * effective(el.parentElement) : 1;
        const measured = [...root.querySelectorAll("[data-look]")].map((el) => [el.getAttribute("data-look"), el] as const);
        const inner = ["slider-track", "slider-thumb", "combobox-clear"].flatMap((slot) =>
          [...root.querySelectorAll(`[data-slot=${slot}]`)].map((el) => [slot, el] as const),
        );
        return Object.fromEntries([...measured, ...inner].map(([name, el]) => [name, Math.round(effective(el) * 1000) / 1000]));
      });

    await expect(frame.locator('[data-mode="enabled"]')).toBeVisible({ timeout: 20_000 });
    const enabled = await looks('[data-mode="enabled"]');
    const names = Object.keys(enabled);
    expect(names.length).toBeGreaterThan(40);
    const all = (value: number) => Object.fromEntries(names.map((name) => [name, value]));
    expect(enabled).toEqual(all(1));

    await frame.getByRole("button", { name: "own", exact: true }).click();
    await expect.poll(() => looks('[data-mode="own"]')).toEqual(all(0.6));

    // As a native disabled button, one that is a <span> ignores the pointer.
    // One that keeps focus must take the click, or the click would move focus.
    const pointer = (name: string) =>
      frame.locator(`[data-mode] [data-look="${name}"]`).evaluate((el) => {
        const { pointerEvents, cursor } = getComputedStyle(el);
        return pointerEvents === "none" ? "none" : cursor;
      });
    for (const name of ["button", "span button", "span trigger", "toggle", "span toggle", "span toggle item"])
      expect(await pointer(name), name).toBe("none");
    for (const name of ["focusable button", "focusable span button"]) expect(await pointer(name), name).not.toBe("none");
    for (const name of ["checkbox", "label after checkbox", "single radio", "switch", "select"]) expect(await pointer(name), name).toBe("not-allowed");

    await frame.getByRole("button", { name: "fieldset", exact: true }).click();
    await expect
      .poll(() => looks('[data-mode="fieldset"]'))
      .toEqual({ ...all(0.6), ...Object.fromEntries(FIELD_TEXT.map((name) => [name, 1])) });

    // Nothing that is enabled is dimmed by a disabled neighbour.
    expect(await looks('section[aria-label="Enabled"]')).toEqual({
      "input beside a disabled button": 1,
      "lone disabled button": 0.6,
      "checkbox beside a disabled input": 1,
      "label of a disabled radio": 0.6,
      "radio after a disabled one": 1,
      "its label": 1,
      "trigger of a disabled tooltip": 1,
    });
  });
}

test("a disabled submenu trigger is dimmed", async ({ page }) => {
  const frame = await open(
    page,
    `import { DropdownMenu, DropdownMenuContent, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@ctrl-k/lapis"
export default function App() {
  return (
    <DropdownMenu defaultOpen>
      <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuSub><DropdownMenuSubTrigger disabled>Share</DropdownMenuSubTrigger></DropdownMenuSub>
        <DropdownMenuSub><DropdownMenuSubTrigger>Move</DropdownMenuSubTrigger></DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}`,
    "light",
  );
  await expect(frame.getByRole("menuitem", { name: "Share" })).toHaveCSS("opacity", "0.6", { timeout: 20_000 });
  await expect(frame.getByRole("menuitem", { name: "Move" })).toHaveCSS("opacity", "1");
});
