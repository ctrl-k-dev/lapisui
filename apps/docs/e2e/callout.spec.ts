import LZString from "lz-string";
import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { gotoReady } from "./helpers";

/** What only a browser shows about callouts: real Tab order, positions and scrolling. Runs in Firefox too. */

const callout = (page: Pick<Page, "locator">) => page.locator("[data-slot=callout]");
const beacons = (page: Pick<Page, "locator">) => page.locator("[data-slot=callout-beacon]");
const box = async (locator: Locator) => (await locator.boundingBox())!;
/** Where the popup ends up, once it has stopped sliding. */
const settled = (popup: Locator) =>
  popup.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((animation) => animation.finished)));

/** A callout between two other buttons, below a menu and a dialog. */
const CODE = `
import * as React from "react"
import {
  Button, Callout, CalloutActions, CalloutClose, CalloutDescription, Dialog, DialogContent, DialogTitle, DialogTrigger,
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger,
} from "@ctrl-k/lapis"

export default function App() {
  const ref = React.useRef(null)
  const [seen, setSeen] = React.useState(false)
  return (
    <main className="flex h-72 flex-col gap-4">
      <h1>Logs</h1>
      <div className="flex gap-4">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button />}>Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuGroup><DropdownMenuItem>Copy</DropdownMenuItem></DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <Dialog>
          <DialogTrigger render={<Button />}>Settings</DialogTrigger>
          <DialogContent><DialogTitle>Settings</DialogTitle></DialogContent>
        </Dialog>
      </div>
      <div className="flex gap-4">
        <Button>Before</Button>
        <Button ref={ref}>Search</Button>
        <Callout anchor={ref} title="Search your logs" active={!seen} onDismiss={() => setSeen(true)}>
          <CalloutDescription>Find a line in any run.</CalloutDescription>
          <CalloutActions>
            <a href="#more">Learn more</a>
            <CalloutClose />
          </CalloutActions>
        </Callout>
        <Button>After</Button>
      </div>
    </main>
  )
}
`;

async function openPage(page: Page, code: string) {
  // A share link, as in src/lib/share.ts, which Playwright can't import.
  const share = JSON.stringify({ v: 1, kind: "playground", code, theme: "light" });
  await page.goto(`/playground#s=${LZString.compressToEncodedURIComponent(share)}`);
  const frame = page.frameLocator('[data-testid="playground-iframe"]');
  await expect(callout(frame).or(beacons(frame))).toBeVisible({ timeout: 20_000 });
  return frame;
}

test("opens without moving focus, and comes right after its control in the tab order", async ({ page }) => {
  const frame = await openPage(page, CODE);
  await settled(callout(frame));
  expect(await frame.locator("body").evaluate((body) => document.activeElement === body)).toBe(true);
  const button = (name: string) => frame.getByRole("button", { name, exact: true });
  const stops = [
    button("Before"),
    button("Search"),
    frame.getByRole("link", { name: "Learn more" }),
    button("Got it"),
    button("After"),
  ];
  await stops[0].focus();
  for (const stop of stops.slice(1)) {
    await page.keyboard.press("Tab");
    await expect(stop).toBeFocused();
  }
  for (const stop of stops.slice(0, -1).reverse()) {
    await page.keyboard.press("Shift+Tab");
    await expect(stop).toBeFocused();
  }
  await expect(callout(frame)).toBeVisible();
});

test("Escape closes an open menu or dialog first, and then the callout", async ({ page }) => {
  const frame = await openPage(page, CODE);
  await settled(callout(frame));
  for (const [trigger, role] of [["Menu", "menu"], ["Settings", "dialog"]] as const) {
    const opened = role === "menu" ? frame.getByRole("menu") : frame.getByRole("dialog", { name: "Settings" });
    await frame.getByRole("button", { name: trigger }).click();
    await expect(opened).toBeVisible();
    await expect.poll(() => opened.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    if (role === "dialog") {
      // The dialog's scrim is over the callout.
      const { x, y } = await callout(frame).evaluate((el) => el.getBoundingClientRect());
      const covered = await callout(frame).evaluate((el, [x, y]) => !el.contains(document.elementFromPoint(x, y)), [x + 20, y + 20]);
      expect(covered).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(opened).toHaveCount(0);
    await expect(callout(frame)).toBeVisible();
  }
  await expect(frame.getByRole("button", { name: "Settings" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(callout(frame)).toHaveCount(0);
  await expect(frame.getByRole("button", { name: "Settings" })).toBeFocused();
});

test("the popup is next to its control and doesn't cover it", async ({ page }) => {
  await gotoReady(page, "/preview/callout/default");
  await expect(callout(page)).toBeVisible();
  await settled(callout(page));
  const control = await box(page.getByRole("button", { name: "Search logs" }));
  const popup = await box(callout(page));
  expect(popup.y - (control.y + control.height)).toBeGreaterThan(5);
  expect(popup.y - (control.y + control.height)).toBeLessThan(15);
});

for (const dir of ["ltr", "rtl"]) {
  test(`a beacon is on the bottom corner at the inline end (${dir})`, async ({ page }) => {
    await page.addInitScript((value) => {
      document.addEventListener("DOMContentLoaded", () => (document.documentElement.dir = value));
    }, dir);
    await gotoReady(page, "/preview/callout/beacons");
    await expect(beacons(page)).toHaveCount(3);
    for (const [name, beacon] of [["Filter", "New: Saved filters"], ["Compare", "Beta: Compare two runs"], ["Export", "New: CSV export"]]) {
      const control = await box(page.getByRole("button", { name, exact: true }));
      const dot = await box(page.getByRole("button", { name: beacon }));
      const corner = dir === "ltr" ? control.x + control.width : control.x;
      expect(Math.abs(dot.x + dot.width / 2 - corner), name).toBeLessThanOrEqual(2);
      expect(Math.abs(dot.y + dot.height / 2 - (control.y + control.height)), name).toBeLessThanOrEqual(2);
    }
  });
}

test("opening another beacon keeps one popup open, which covers neither control nor beacon", async ({ page }) => {
  await gotoReady(page, "/preview/callout/beacons");
  for (const title of ["Saved filters", "Compare two runs", "CSV export"]) {
    const beacon = beacons(page).and(page.getByRole("button", { name: title }));
    await beacon.click();
    await expect(callout(page)).toHaveCount(1);
    await expect(callout(page)).toContainText(title);
    await settled(callout(page));
    const dot = await box(beacon);
    expect((await box(callout(page))).y).toBeGreaterThanOrEqual(dot.y + dot.height - 4);
  }
  await expect(beacons(page)).toHaveCount(3);
});

test("a popup for beside the beacon goes above the whole control when only that has room", async ({ page }) => {
  const frame = await openPage(page, `
import * as React from "react"
import { Button, CalloutActions, CalloutBeacon, CalloutClose } from "@ctrl-k/lapis"

export default function App() {
  const ref = React.useRef(null)
  return (
    <div style={{ position: "fixed", bottom: 4, left: "calc(50% - 40px)" }}>
      <h1 className="sr-only">Runs</h1>
      <Button ref={ref}>Compare</Button>
      <CalloutBeacon side="inline-end" anchor={ref} title="Compare two runs" active>
        <CalloutActions><CalloutClose /></CalloutActions>
      </CalloutBeacon>
    </div>
  )
}
`);
  await beacons(frame).click();
  await expect(callout(frame)).toBeVisible();
  await settled(callout(frame));
  const popup = await box(callout(frame));
  expect(popup.y + popup.height).toBeLessThan((await box(frame.getByRole("button", { name: "Compare", exact: true }))).y);
});

test("hides while its control is scrolled out of view", async ({ page }) => {
  await gotoReady(page, "/preview/callout/scrolling");
  await expect(callout(page)).toBeVisible();
  const list = page.locator("[data-slot=scroll-area-viewport]");
  const scrollTo = (top: number) => list.evaluate((el, value) => el.scrollTo(0, value), top);
  await scrollTo(1000);
  await expect(callout(page)).toBeHidden();
  // It isn't dismissed by an Escape for something else.
  await page.keyboard.press("Escape");
  await scrollTo(0);
  await expect(callout(page)).toBeVisible();
});

test("in a dialog, Escape closes only the callout and then the dialog", async ({ page }) => {
  await gotoReady(page, "/preview/callout/in-dialog");
  await page.getByRole("button", { name: "Share report" }).click();
  const dialog = page.getByRole("dialog", { name: "Share report" });
  await expect(callout(page)).toBeVisible();
  await settled(callout(page));
  // Above the dialog and not cut off by it.
  const reachable = await callout(page).evaluate((el) => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint((left + right) / 2, bottom - 8)) && el.contains(document.elementFromPoint((left + right) / 2, top + 8));
  });
  expect(reachable).toBe(true);
  await page.keyboard.press("Escape");
  await expect(callout(page)).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("in a dialog, a callout on something that can't take focus comes last in the tab order", async ({ page }) => {
  const frame = await openPage(page, `
import * as React from "react"
import { Button, Callout, CalloutActions, CalloutClose, Dialog, DialogContent, DialogTitle } from "@ctrl-k/lapis"

export default function App() {
  const ref = React.useRef(null)
  return (
    <Dialog defaultOpen>
      <DialogContent>
        <DialogTitle>Settings</DialogTitle>
        <p ref={ref}>5 GB of storage</p>
        <Button>Save</Button>
        <Callout anchor={ref} title="More storage" active>
          <CalloutActions><a href="#more">Learn more</a><CalloutClose /></CalloutActions>
        </Callout>
      </DialogContent>
    </Dialog>
  )
}
`);
  await settled(callout(frame));
  const button = (name: string) => frame.getByRole("button", { name, exact: true });
  const stops = [button("Save"), button("Close"), frame.getByRole("link", { name: "Learn more" }), button("Got it")];
  await expect(stops[0]).toBeFocused();
  // Around the dialog and back to where it started, both ways.
  for (const stop of [...stops.slice(1), stops[0]]) {
    await page.keyboard.press("Tab");
    await expect(stop).toBeFocused();
  }
  for (const stop of stops.reverse()) {
    await page.keyboard.press("Shift+Tab");
    await expect(stop).toBeFocused();
  }
});
