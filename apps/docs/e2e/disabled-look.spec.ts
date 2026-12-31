import LZString from "lz-string";
import { expect, test, type FrameLocator, type Page } from "./fixtures";
import { CELLS, cellsPage, NESTINGS } from "./lib/disabled-cases";

/**
 * Every component that takes `disabled`, disabled by that prop and by a FieldSet
 * around it: it is dimmed to 60%, once, Tab skips it, it is announced as
 * disabled and a click on it does nothing. lib/disabled-cases.ts has the
 * components and the exceptions; a new component goes there.
 *
 * Base UI renders some controls as a <span>, which `:disabled` never matches,
 * and only a browser applies the styles. Like fieldset.spec.ts, it runs in the
 * playground.
 */
type Mode = "enabled" | "own" | "fieldset";
const DISABLED_MODES = ["own", "fieldset"] as const;

const only = (test: (cell: (typeof CELLS)[string]) => unknown) => Object.fromEntries(Object.entries(CELLS).filter(([, cell]) => test(cell)));
const INLINE = only((cell) => !cell.popup);
const POPUPS = only((cell) => cell.popup);

/** What people operate. */
const CONTROL = [
  "button",
  "input:not([aria-hidden=true], [type=hidden], [hidden])",
  "textarea",
  "[role=button]",
  "[role=checkbox]",
  "[role=radio]",
  "[role=switch]",
  "[role=tab]",
  "[role=combobox]",
  "[role=option]",
  "[role^=menuitem]",
  "[data-slot=resizable-handle]",
].join();
/** Parts that show something without having text. */
const GRAPHIC = "svg, input, textarea, [data-slot=color-picker-swatch], [role=checkbox], [role=radio], [role=switch], [data-slot=slider-thumb], [data-slot=slider-track], [data-slot=resizable-handle]";

async function open(page: Page, code: string, theme = "light") {
  // A share link, as in src/lib/share.ts, which Playwright can't import.
  const share = JSON.stringify({ v: 1, kind: "playground", code, theme });
  await page.goto(`/playground#s=${LZString.compressToEncodedURIComponent(share)}`);
  const frame = page.frameLocator('[data-testid="playground-iframe"]');
  await expect(frame.getByRole("heading", { name: "Disabled" })).toBeVisible({ timeout: 20_000 });
  return frame;
}

/** Mounts the cells, or only the one named `cell`, anew. By events, as an open popup can cover or hide the buttons. */
async function setMode(frame: FrameLocator, mode: Mode, cell = "") {
  await frame.locator("[data-set-mode=none]").dispatchEvent("click");
  await expect(frame.locator("[data-mode]")).toHaveCount(0);
  await frame.locator("[data-only]").fill(cell, { force: true });
  await frame.locator(`[data-set-mode=${mode}]`).dispatchEvent("click");
  await expect(frame.locator("[data-mode]")).toHaveAttribute("data-mode", mode);
  // A toast mounts a moment later.
  await expect(frame.locator(`[data-cell]:not(:has(${CONTROL}))`)).toHaveCount(0);
}

/**
 * What is wrong in each cell: text or a graphic whose opacity, multiplied by
 * that of everything around it, isn't 0.6 (or is below 0.7 when enabled), or a
 * control that isn't announced as `mode` says.
 */
function problems(frame: FrameLocator, mode: Mode) {
  const notDimmed = Object.fromEntries(Object.entries(CELLS).map(([name, cell]) => [name, cell.notDimmed?.selector]));
  const spared = Object.keys(CELLS).filter((name) => CELLS[name].notInFieldSet);
  return frame.locator("body").evaluate(
    (body, { mode, notDimmed, spared, CONTROL, GRAPHIC }) => {
      const opacity = (el: Element | null): number => (el ? Number(getComputedStyle(el).opacity) * opacity(el.parentElement) : 1);
      const label = (el: Element) => `${el.closest("[data-slot]")?.getAttribute("data-slot")} <${el.tagName.toLowerCase()}>`;
      const found: string[] = [];
      for (const cell of body.querySelectorAll<HTMLElement>("[data-cell]")) {
        const name = cell.dataset.cell!;
        const component = name.replace(/ (as|in) .*/, "");
        const disabled = mode === "own" || (mode === "fieldset" && !spared.includes(component));
        const skip = notDimmed[name] ?? notDimmed[component];
        let seen = 0;
        for (const el of cell.querySelectorAll(`*`)) {
          const text = [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim());
          const { width, height } = el.getBoundingClientRect();
          // A visually hidden element is 1px by 1px.
          if ((!text && !el.matches(GRAPHIC)) || !el.checkVisibility() || Math.max(width, height) <= 1) continue;
          const value = Math.round(opacity(el) * 1000) / 1000;
          if (value === 0) continue;
          seen++;
          if (skip && el.matches(skip)) continue;
          if (disabled ? value !== 0.6 : value < 0.7) found.push(`${name}: ${label(el)} at ${value}`);
        }
        if (!seen) found.push(`${name}: shows nothing`);
        for (const el of cell.querySelectorAll(CONTROL)) {
          if (!el.checkVisibility()) continue;
          if ((el.matches(":disabled") || !!el.closest("[aria-disabled=true]")) !== disabled) found.push(`${name}: ${label(el)} announced as ${disabled ? "enabled" : "disabled"}`);
        }
      }
      return found;
    },
    { mode, notDimmed, spared, CONTROL, GRAPHIC },
  );
}

for (const theme of ["light", "dark"]) {
  test(`disabled controls are dimmed once and announced: ${theme}`, async ({ page }) => {
    const frame = await open(page, cellsPage(INLINE), theme);
    for (const mode of ["enabled", ...DISABLED_MODES] as const) {
      await setMode(frame, mode);
      await expect(frame.locator("[data-cell]")).toHaveCount(Object.keys(INLINE).length);
      await expect.poll(() => problems(frame, mode), mode).toEqual([]);
    }
  });
}

for (const [nesting, wrap] of Object.entries(NESTINGS)) {
  test(`disabled controls are dimmed once ${nesting}`, async ({ page }) => {
    const cells = Object.fromEntries(Object.entries(only((cell) => !cell.popup && !cell.notInFieldSet && !cell.notNested)).map(([name, cell]) => [`${name} ${nesting}`, { ...cell, jsx: wrap(cell.jsx) }]));
    const frame = await open(page, cellsPage(cells));
    for (const mode of DISABLED_MODES) {
      await setMode(frame, mode);
      await expect.poll(() => problems(frame, mode), mode).toEqual([]);
    }
  });
}

/** The cells that Tab reaches in each mode. */
const TAB_STOPS = {
  enabled: Object.keys(INLINE).filter((name) => !INLINE[name].noTabStop),
  // A disabled <button> can't take focus, whatever its tab index.
  own: Object.keys(INLINE).filter((name) => INLINE[name].tabStop && !name.endsWith("as button")),
  // As the docs say, a native fieldset wins over `focusableWhenDisabled` on a <button>.
  fieldset: Object.keys(INLINE).filter((name) => INLINE[name].notInFieldSet || name.endsWith("focusableWhenDisabled as span")),
};

for (const mode of ["enabled", ...DISABLED_MODES] as const) {
  test(`Tab reaches only enabled controls: ${mode}`, async ({ page }) => {
    const frame = await open(page, cellsPage(INLINE));
    await setMode(frame, mode);
    await frame.getByRole("button", { name: "Before" }).focus();
    const stops = new Set<string>();
    for (;;) {
      await page.keyboard.press("Tab");
      const stop = await frame.locator(":focus").evaluate(
        // A toast can take focus itself, and it isn't a control.
        (el, CONTROL) => (el.textContent === "After" ? "After" : el.matches(CONTROL) ? el.closest<HTMLElement>("[data-cell]")!.dataset.cell! : ""),
        CONTROL,
      );
      if (stop === "After") break;
      if (stop) stops.add(stop);
    }
    expect([...stops].sort()).toEqual(TAB_STOPS[mode].sort());
  });
}

/** What a click could change: the clicks counted, and the value and state of every control. */
const state = (frame: FrameLocator) =>
  frame.locator("body").evaluate((body, CONTROL) => {
    const cells = [...body.querySelectorAll<HTMLElement>("[data-cell]")];
    return Object.fromEntries(
      cells.map((cell) => {
        const clicks = cell.closest("[data-clicks]")?.getAttribute("data-clicks") ?? body.querySelector(`[data-mode] [data-clicks]`)!.getAttribute("data-clicks");
        const controls = [...cell.querySelectorAll<HTMLInputElement>(CONTROL)].map((el) =>
          [el.value, el.checked, ...["checked", "expanded", "pressed", "selected", "valuenow"].map((name) => el.getAttribute(`aria-${name}`))].join(),
        );
        return [cell.dataset.cell!, [clicks, ...controls].join(" | ")];
      }),
    );
  }, CONTROL);

/** Clicks every control in `cell`, or until `done`, where it is, whatever is on top. A handle is dragged. */
async function clickAll(page: Page, frame: FrameLocator, cell: string, done = async () => false) {
  const controls = frame.locator(`[data-cell="${cell}"]`).locator(`${CONTROL}, [data-slot=slider-track]`).filter({ visible: true });
  for (const control of await controls.all()) {
    await control.scrollIntoViewIfNeeded();
    const { x, y, width, height } = (await control.boundingBox())!;
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    if (cell.startsWith("Resizable")) await page.mouse.move(x + 40, y + height / 2);
    await page.mouse.up();
    if (await done()) return;
  }
}

const names = Object.keys(INLINE);
const PARTS = 16;
for (let part = 0; part < PARTS; part++) {
  test(`a click on a disabled control does nothing: ${part + 1} of ${PARTS}`, async ({ page }) => {
    const cells = Object.fromEntries(names.filter((_, i) => i % PARTS === part).map((name) => [name, CELLS[name]]));
    const frame = await open(page, cellsPage(cells));
    for (const mode of DISABLED_MODES) {
      await setMode(frame, mode);
      const before = await state(frame);
      for (const name of Object.keys(cells)) if (mode === "own" || !cells[name].notInFieldSet) await clickAll(page, frame, name);
      expect(await state(frame), mode).toEqual(before);
    }
    // The same click does something when it is enabled. One at a time, as it can open a dialog.
    for (const name of Object.keys(cells)) {
      await setMode(frame, "enabled", name);
      const before = await state(frame);
      const changed = async () => JSON.stringify(await state(frame)) !== JSON.stringify(before);
      await clickAll(page, frame, name, changed);
      await expect.poll(changed, name).toBe(true);
    }
  });
}

for (const name of Object.keys(POPUPS)) {
  test(`a disabled item in a popup is dimmed once, announced and does nothing: ${name}`, async ({ page }) => {
    const frame = await open(page, cellsPage({ [name]: POPUPS[name] }));
    for (const mode of ["enabled", "own"] as const) {
      await setMode(frame, mode);
      const popup = frame.locator("[data-cell]");
      await expect(popup).toBeVisible();
      await expect.poll(() => problems(frame, mode), mode).toEqual([]);
      const before = await state(frame);
      await popup.locator(CONTROL).first().click({ force: true });
      if (mode === "enabled") await expect.poll(() => state(frame)).not.toEqual(before);
      else expect(await state(frame)).toEqual(before);
    }
  });
}

test("a disabled button ignores the pointer unless it keeps focus", async ({ page }) => {
  const frame = await open(page, cellsPage(INLINE));
  await setMode(frame, "own");
  const pointer = (name: string) =>
    frame.locator(`[data-cell="${name}"]`).locator(CONTROL).first().evaluate((el) => {
      const { pointerEvents, cursor } = getComputedStyle(el);
      return pointerEvents === "none" ? "none" : cursor;
    });
  // As a native disabled button, one that is a <span> ignores the pointer.
  for (const component of ["Button", "Toggle", "ToggleGroup", "Collapsible", "CollapsibleTrigger", "DialogTrigger", "DialogClose", "DropdownMenu", "PopoverTrigger", "SheetTrigger", "TabsTrigger"])
    for (const name of names.filter((name) => name === component || name.startsWith(`${component} as `))) expect(await pointer(name), name).toBe("none");
  // One that keeps focus must take the click, or the click would move focus.
  for (const name of names.filter((name) => name.includes("focusableWhenDisabled"))) expect(await pointer(name), name).not.toBe("none");
  for (const name of ["Checkbox", "Checkbox before a Label", "RadioGroupItem", "Switch", "Select"]) expect(await pointer(name), name).toBe("not-allowed");
});

test("nothing that is enabled is dimmed by a disabled neighbour", async ({ page }) => {
  const frame = await open(
    page,
    `
import {
  Button, Checkbox, Field, FieldLabel, FieldSet, Input, InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput,
  Label, RadioGroup, RadioGroupItem, Tooltip, TooltipTrigger,
} from "@ctrl-k/lapis"

export default function App() {
  return (
    <main>
      <h1>Disabled</h1>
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
      <FieldSet disabled>
        <Field>
          <FieldLabel data-look="label in a Field without data-disabled">Name</FieldLabel>
        </Field>
      </FieldSet>
    </main>
  )
}`,
  );
  const looks = frame.locator("main main").evaluate((main) => {
    const opacity = (el: Element | null): number => (el ? Number(getComputedStyle(el).opacity) * opacity(el.parentElement) : 1);
    return Object.fromEntries([...main.querySelectorAll("[data-look]")].map((el) => [el.getAttribute("data-look"), Math.round(opacity(el) * 1000) / 1000]));
  });
  expect(await looks).toEqual({
    "input beside a disabled button": 1,
    "lone disabled button": 0.6,
    "checkbox beside a disabled input": 1,
    "label of a disabled radio": 0.6,
    "radio after a disabled one": 1,
    "its label": 1,
    "trigger of a disabled tooltip": 1,
    "label in a Field without data-disabled": 1,
  });
});
