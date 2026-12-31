import LZString from "lz-string";
import { expect, test, type Page } from "./fixtures";

/**
 * The picker's outer element is exactly as tall as its button, so it lines up
 * with an input beside it. jsdom has no layout, and no docs page needs this
 * row, so it runs in the playground's frame.
 */
const CODE = `
import { ColorPicker, Field, FieldLabel, Input } from "@ctrl-k/lapis"

const long = () => "A very long color name that can never fit in a narrow column"

const Row = ({ name, ...props }) => (
  <div role="group" aria-label={name} className="flex w-80 items-end gap-4">
    <Field className="w-32">
      <FieldLabel htmlFor={name + "-color"}>Color</FieldLabel>
      <ColorPicker id={name + "-color"} defaultValue="#1048e6" {...props} />
    </Field>
    <Field className="w-32">
      <FieldLabel htmlFor={name + "-text"}>Text</FieldLabel>
      <Input id={name + "-text"} />
    </Field>
  </div>
)

export default function App() {
  return (
    <form className="flex flex-col gap-6">
      <Row name="icon" />
      <Row name="value" showValue="name" />
      <Row name="long" showValue={long} />
      <Row name="required" required />
    </form>
  )
}
`;

async function open(page: Page) {
  // A share link, as in src/lib/share.ts, which Playwright can't import.
  const share = JSON.stringify({ v: 1, kind: "playground", code: CODE, theme: "light" });
  await page.goto(`/playground#s=${LZString.compressToEncodedURIComponent(share)}`);
  const frame = page.frameLocator('[data-testid="playground-iframe"]');
  await expect(frame.getByRole("group", { name: "icon" })).toBeVisible({ timeout: 20_000 });
  return frame;
}

for (const name of ["icon", "value", "long", "required"]) {
  test(`a ColorPicker lines up with an input beside it, closed and open: ${name}`, async ({ page }) => {
    const frame = await open(page);
    const row = frame.getByRole("group", { name, exact: true });
    const measure = () =>
      row.evaluate((el) => {
        const box = (selector: string) => {
          const { top, left, width, height } = el.querySelector(selector)!.getBoundingClientRect();
          return { top, left, width, height };
        };
        const [colorLabel, textLabel] = [...el.querySelectorAll("label")].map((label) => label.getBoundingClientRect().top);
        const text = el.querySelector("[data-slot=color-picker-trigger] .truncate");
        return {
          root: box("[data-slot=color-picker]"),
          trigger: box("[data-slot=color-picker-trigger]"),
          input: box("[data-slot=input]"),
          colorLabel,
          textLabel,
          column: el.querySelector("[data-slot=field]")!.getBoundingClientRect().width,
          truncated: !!text && text.scrollWidth > text.clientWidth,
        };
      });

    const closed = await measure();
    // In a Field the outer element fills the column, and the button doesn't.
    expect(closed.root).toEqual({ ...closed.trigger, width: closed.column });
    expect(closed.trigger.top).toBe(closed.input.top);
    expect(closed.trigger.height).toBe(closed.input.height);
    expect(closed.colorLabel).toBe(closed.textLabel);
    expect(closed.truncated).toBe(name === "long");
    if (name === "long") expect(closed.trigger.width).toBe(closed.column);
    else expect(closed.trigger.width).toBeLessThan(closed.column);

    // Base UI puts focus guards beside the button while the popover is open.
    await row.locator("[data-slot=color-picker-trigger]").click();
    await expect(frame.getByRole("dialog")).toBeVisible();
    await expect(row.locator("[data-base-ui-focus-guard]").first()).toBeAttached();
    expect(await measure()).toEqual(closed);
  });
}
