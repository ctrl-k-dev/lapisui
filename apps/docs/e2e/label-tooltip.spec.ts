import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { gotoReady } from "./helpers";

/** The tooltip an icon-only control shows by itself, where jsdom can't tell: real focus, hover and layout. */

const tooltip = (page: Page) => page.locator("[data-slot=tooltip-content]");

test("shows on hover, lets the pointer cross onto it, and goes when it leaves", async ({ page }) => {
  await gotoReady(page, "/preview/button/icon-button");
  const button = page.getByRole("button", { name: "Settings" });
  await button.hover();
  await expect(tooltip(page)).toHaveText("Settings");
  const box = (await button.boundingBox())!;
  const tip = (await tooltip(page).boundingBox())!;
  expect(tip.y).toBeGreaterThan(box.y + box.height);
  // It neither fades nor moves in or out.
  expect(await tooltip(page).evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  await page.mouse.move(tip.x + tip.width / 2, tip.y + tip.height / 2, { steps: 20 });
  await page.waitForTimeout(300);
  await expect(tooltip(page)).toBeVisible();
  await page.mouse.move(tip.x + tip.width / 2, tip.y + tip.height + 40, { steps: 5 });
  await expect(tooltip(page)).toHaveCount(0);
});

test("shows on Tab, and Escape closes it without moving focus", async ({ page }) => {
  await gotoReady(page, "/preview/button/icon-button");
  await page.keyboard.press("Tab");
  await expect(tooltip(page)).toHaveText("Settings");
  await page.keyboard.press("Escape");
  await expect(tooltip(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Settings" })).toBeFocused();
});

for (const by of ["hover", "keyboard"] as const) {
  test(`one Escape closes a dialog whose close button shows its tooltip (${by})`, async ({ page }) => {
    await gotoReady(page, "/preview/dialog/default");
    await page.getByRole("button").first().click();
    const dialog = page.getByRole("dialog");
    const close = dialog.getByRole("button", { name: "Close" }).last();
    if (by === "hover") await close.hover();
    else for (let i = 0; i < 10 && !(await close.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
    await expect(tooltip(page)).toHaveText("Close");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(tooltip(page)).toHaveCount(0);
  });

  test(`gives way to the menu its button opens (${by})`, async ({ page }) => {
    await gotoReady(page, "/preview/button-group/split-button");
    const trigger = page.getByRole("button", { name: "More merge options" });
    if (by === "hover") await trigger.hover();
    else await trigger.press("Shift");
    if (by === "keyboard") {
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
    }
    await expect(tooltip(page)).toHaveText("More merge options");
    if (by === "hover") await trigger.click();
    else await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menu")).toBeVisible();
    await expect(tooltip(page)).toHaveCount(0);
  });
}

test("shows above the toast its button is in", async ({ page }) => {
  await gotoReady(page, "/preview/toast/default");
  await page.getByRole("button", { name: "Show toast" }).click();
  await page.locator("[data-slot=toast-close]").hover();
  await expect(tooltip(page)).toHaveText("Close toast");
  await expect
    .poll(() =>
      tooltip(page).evaluate((tip) => {
        const { left, right, bottom } = tip.getBoundingClientRect();
        return tip.contains(document.elementFromPoint((left + right) / 2, bottom - 6));
      }),
    )
    .toBe(true);
});

test("follows the arrow keys through a toggle group", async ({ page }) => {
  await gotoReady(page, "/preview/toggle-group/default");
  await page.keyboard.press("Tab");
  await expect(tooltip(page)).toHaveText("Toggle bold");
  await page.keyboard.press("ArrowRight");
  await expect(tooltip(page)).toHaveText("Toggle italic");
  await page.keyboard.press("Space");
  await expect(tooltip(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Toggle italic" })).toBeFocused();
});

test("names the LogViewer's toggles", async ({ page }) => {
  await gotoReady(page, "/preview/log-viewer/default");
  for (const name of ["Compact rows", "Follow new lines"]) {
    await page.getByRole("button", { name }).first().hover();
    // The last one takes a frame to go.
    await expect(tooltip(page).filter({ hasText: name })).toBeVisible();
  }
  await page.getByRole("button", { name: "Search log" }).first().click();
  const matchCase = page.getByRole("button", { name: "Match case" });
  await expect(matchCase).not.toHaveAttribute("title");
  await matchCase.hover();
  await expect(tooltip(page)).toHaveText("Match case");
});
