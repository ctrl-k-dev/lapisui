import { expect, test } from "@playwright/test";
import { gotoReady } from "./helpers";

test("component list shows every component", async ({ page }) => {
  await gotoReady(page, "/components");
  await expect(page.getByTestId("component-list")).toBeVisible();
  expect(await page.getByTestId("component-card").count()).toBeGreaterThanOrEqual(39);
});

test("search filters cards", async ({ page }) => {
  await gotoReady(page, "/components");
  const total = await page.getByTestId("component-card").count();
  await page.getByTestId("component-search").fill("butt");
  const cards = page.getByTestId("component-card");
  await expect(cards.first()).toContainText(/button/i);
  const n = await cards.count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(total);
  await expect(page.locator('[data-testid="component-card"][data-slug="button"]')).toBeVisible();
});

test("component page has tabs and a preview", async ({ page }) => {
  await gotoReady(page, "/components/button");
  await expect(page.getByRole("tablist").first()).toBeVisible();
  await expect(page.getByTestId("playground-preview")).toBeVisible();
});

test("scenario select changes the preview", async ({ page }) => {
  await gotoReady(page, "/components/button");
  const preview = page.getByTestId("playground-preview");
  const before = await preview.innerHTML();
  const select = page.getByTestId("scenario-select");
  await select.click();
  const options = page.getByRole("option");
  await expect(options.nth(1)).toBeVisible();
  await options.nth(1).click();
  await expect(async () => {
    expect(await preview.innerHTML()).not.toBe(before);
  }).toPass();
});

test("sidebar toggle hides and shows controls", async ({ page }) => {
  await gotoReady(page, "/components/button");
  const toggle = page.getByTestId("playground-sidebar-toggle");
  const controls = page.getByTestId("playground-controls");
  await expect(controls).toBeVisible();
  await toggle.click();
  await expect(controls).toBeHidden();
  await toggle.click();
  await expect(controls).toBeVisible();
});

test("keyboard: skip link leads to main nav", async ({ page }) => {
  await gotoReady(page, "/");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Skip to content")).toBeFocused();
  await page.keyboard.press("Tab");
  // Next tab stops must eventually land inside the primary navigation.
  const nav = page.getByRole("navigation", { name: "Documentation" }).first();
  for (let i = 0; i < 10; i++) {
    if ((await nav.locator(":focus").count()) > 0) return;
    await page.keyboard.press("Tab");
  }
  await expect(nav.locator(":focus")).toHaveCount(1);
});

test("theme toggle switches .dark on <html>", async ({ page }) => {
  await gotoReady(page, "/");
  const html = page.locator("html");
  const wasDark = await html.evaluate((el) => el.classList.contains("dark"));
  await page.getByTestId("theme-toggle").click();
  await page.getByRole("menuitemradio", { name: wasDark ? "Light" : "Dark" }).click();
  if (wasDark) await expect(html).not.toHaveClass(/\bdark\b/);
  else await expect(html).toHaveClass(/\bdark\b/);
});

test("command menu ranks component names first", async ({ page }) => {
  await gotoReady(page, "/");
  await page.getByRole("button", { name: "Search documentation" }).click();
  const input = page.getByRole("dialog").getByRole("combobox");
  await input.fill("button");
  await expect(page.getByRole("option").first()).toContainText("Button");
  await expect(page.getByRole("option").first()).not.toContainText("Group");
  await input.fill("dialog");
  await expect(page.getByRole("option").first()).toContainText("Dialog");
});
