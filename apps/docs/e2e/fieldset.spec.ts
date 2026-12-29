import AxeBuilder from "@axe-core/playwright";
import LZString from "lz-string";
import { expect, test, type FrameLocator, type Page } from "./fixtures";
import { AXE_TAGS } from "./lib/mobile";

/**
 * A disabled FieldSet around every kind of form control: real Tab, clicks and
 * form data, which jsdom doesn't reproduce. It runs in the playground's frame,
 * so no page has to exist only for this.
 */
const CODE = `
import * as React from "react"
import {
  Button, Checkbox, Combobox, ComboboxChip, ComboboxChips, ComboboxChipsInput, ComboboxInput, ComboboxValue,
  Field, FieldLabel, FieldLegend, FieldSet, Input, InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput,
  RadioGroup, RadioGroupItem, Select, SelectTrigger, SelectValue, Slider, Switch, Textarea, Toggle, ToggleGroup,
  ToggleGroupItem,
} from "@ctrl-k/lapis"

const FRUIT = ["Apple", "Pear"]

export default function App() {
  const [disabled, setDisabled] = React.useState(true)
  const [clicks, setClicks] = React.useState(0)
  const count = () => setClicks((n) => n + 1)
  return (
    <main className="flex w-full max-w-md flex-col gap-4">
      <h1>Settings</h1>
      <Button onClick={() => setDisabled((d) => !d)}>{disabled ? "Enable" : "Disable"}</Button>
      <form>
        <FieldSet disabled={disabled}>
          <FieldLegend>
            <Checkbox name="legend" aria-label="In the legend" defaultChecked /> Everything
          </FieldLegend>
          <Field orientation="horizontal">
            <Checkbox id="checkbox" name="checkbox" defaultChecked />
            <FieldLabel htmlFor="checkbox">Checkbox</FieldLabel>
          </Field>
          <RadioGroup name="radio" aria-label="Radios" defaultValue="Apple">
            {FRUIT.map((fruit) => <RadioGroupItem key={fruit} value={fruit} aria-label={"Radio " + fruit} />)}
          </RadioGroup>
          <Switch name="switch" aria-label="Switch" defaultChecked />
          <Slider name="slider" aria-label="Slider" defaultValue={40} />
          <Select name="select" items={FRUIT.map((value) => ({ value, label: value }))} defaultValue="Apple">
            <SelectTrigger aria-label="Select"><SelectValue /></SelectTrigger>
          </Select>
          <Combobox name="combobox" items={FRUIT} defaultValue="Apple">
            <ComboboxInput aria-label="Combobox" showClear />
          </Combobox>
          <Combobox items={FRUIT} multiple defaultValue={FRUIT}>
            <ComboboxChips>
              <ComboboxValue>
                {(values) => values.map((value) => <ComboboxChip key={value}>{value}</ComboboxChip>)}
              </ComboboxValue>
              <ComboboxChipsInput aria-label="Chips" />
            </ComboboxChips>
          </Combobox>
          <Input name="input" aria-label="Input" defaultValue="Ada" />
          <Textarea name="textarea" aria-label="Textarea" defaultValue="Hello" />
          <InputGroup>
            <InputGroupInput name="group" aria-label="Group" defaultValue="42" />
            <InputGroupAddon align="inline-end"><InputGroupButton onClick={count}>Copy</InputGroupButton></InputGroupAddon>
          </InputGroup>
          <Button type="button" onClick={count}>Button</Button>
          <Button nativeButton={false} render={<span />} onClick={count}>Span button</Button>
          <Toggle defaultPressed>Toggle</Toggle>
          <ToggleGroup aria-label="Toggles" defaultValue={["Apple"]}>
            {FRUIT.map((fruit) => <ToggleGroupItem key={fruit} value={fruit}>{"Toggle " + fruit}</ToggleGroupItem>)}
          </ToggleGroup>
        </FieldSet>
      </form>
      <output aria-label="Clicks">{clicks}</output>
      <Button>After</Button>
    </main>
  )
}
`;

/** The name of each tab stop from after "Enable"/"Disable" up to "After". */
const TAB_STOPS = [
  "In the legend",
  "Checkbox",
  "Radio Apple",
  "Switch",
  "Slider",
  "Select",
  "Combobox",
  "Chips",
  "Input",
  "Textarea",
  "Group",
  "Copy",
  "Button",
  "Span button",
  "Toggle",
  "Toggle Apple",
  "After",
];

const VALUES = [
  ["legend", "on"],
  ["checkbox", "on"],
  ["radio", "Apple"],
  ["switch", "on"],
  ["slider", "40"],
  ["select", "Apple"],
  ["combobox", "Apple"],
  ["input", "Ada"],
  ["textarea", "Hello"],
  ["group", "42"],
];

async function open(page: Page) {
  // A share link, as in src/lib/share.ts, which Playwright can't import.
  const share = JSON.stringify({ v: 1, kind: "playground", code: CODE, theme: "light" });
  await page.goto(`/playground#s=${LZString.compressToEncodedURIComponent(share)}`);
  const frame = page.frameLocator('[data-testid="playground-iframe"]');
  await expect(frame.getByRole("group", { name: "Everything" })).toBeVisible({ timeout: 20_000 });
  return frame;
}

/** Presses Tab from the button before the form until focus reaches "After". */
async function tabStops(page: Page, frame: FrameLocator, from: string) {
  await frame.getByRole("button", { name: from, exact: true }).focus();
  const stops: string[] = [];
  while (stops.at(-1) !== "After" && stops.length < 30) {
    await page.keyboard.press("Tab");
    stops.push(
      await frame.locator(":focus").evaluate((el) => {
        const label = (el as HTMLInputElement).labels?.[0] ?? document.querySelector(`label[id="${el.getAttribute("aria-labelledby")}"]`);
        return (el.getAttribute("aria-label") ?? label?.textContent ?? el.textContent ?? "").trim();
      }),
    );
  }
  return stops;
}

const values = (frame: FrameLocator) =>
  frame.locator("form").evaluate((form) => [...new FormData(form as HTMLFormElement)]);

test("a disabled FieldSet takes every control but its legend's out of use, until it is enabled", async ({ page }) => {
  const frame = await open(page);
  const fieldset = frame.locator("fieldset");

  expect(await tabStops(page, frame, "Enable")).toEqual(["In the legend", "After"]);
  expect(await values(frame)).toEqual([["legend", "on"]]);

  const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

  // Every control says it is disabled, and clicking it changes nothing.
  const controls = fieldset
    .locator("[role=checkbox], [role=radio], [role=switch], [role=button], input:not([aria-hidden]), textarea, button")
    .filter({ visible: true });
  const before = await fieldset.ariaSnapshot();
  let checked = 0;
  for (const control of await controls.all()) {
    if ((await control.getAttribute("aria-label")) === "In the legend") continue;
    await expect(control).toBeDisabled();
    await control.click({ force: true });
    checked++;
  }
  expect(checked).toBeGreaterThanOrEqual(TAB_STOPS.length);
  const track = (await fieldset.locator("[data-slot=slider-track]").boundingBox())!;
  await page.mouse.click(track.x + track.width * 0.9, track.y + track.height / 2);
  const chip = fieldset.locator("[data-slot=combobox-chip]");
  await chip.first().evaluate((el: HTMLElement) => el.focus());
  await page.keyboard.press("Backspace");
  expect(await fieldset.ariaSnapshot()).toBe(before);
  await expect(chip).toHaveText(["Apple", "Pear"]);
  await expect(frame.getByLabel("Clicks")).toHaveText("0");

  await frame.getByRole("button", { name: "Enable", exact: true }).click();
  expect(await values(frame)).toEqual(VALUES);
  expect(await tabStops(page, frame, "Disable")).toEqual(TAB_STOPS);
  await frame.getByRole("switch").click();
  await expect(frame.getByRole("switch")).not.toBeChecked();
  await frame.getByRole("button", { name: "Span button" }).press("Enter");
  await expect(frame.getByLabel("Clicks")).toHaveText("1");
});
