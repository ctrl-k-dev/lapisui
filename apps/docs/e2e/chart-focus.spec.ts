import { expect, test } from "./fixtures";
import { gotoReady } from "./helpers";

// Needs a real browser: the outline comes from :focus-visible and Recharts
// decides which SVG elements take a tab stop.
for (const path of [
  "chart/custom", // composed with ChartContainer
  ...["bar", "line", "area", "donut"].map((type) => `${type}-chart/default`),
]) {
  test(`${path}: one named tab stop, outlined even after Escape`, async ({ page }) => {
    await gotoReady(page, `/preview/${path}?theme=light`);
    const surface = page.getByRole("application");
    await expect(surface).toHaveAccessibleName(/\w/);

    await page.keyboard.press("Tab");
    await expect(surface).toBeFocused();
    await expect(surface).toHaveCSS("outline-style", "solid");
    await expect(surface).toHaveCSS("outline-width", "2px");
    await page.keyboard.press("Escape");
    await expect(surface).toBeFocused();
    await expect(surface).toHaveCSS("outline-style", "solid");

    await page.keyboard.press("Tab");
    await expect(page.locator('[data-slot="chart"] :focus')).toHaveCount(0);
  });
}

test("chart/custom: a table holds the plotted values", async ({ page }) => {
  await gotoReady(page, "/preview/chart/custom?theme=light");
  const table = page.getByRole("table");
  await expect(table.getByRole("rowheader")).toHaveCount(6);
  for (const cell of ["320", "300", "538", "500"]) {
    await expect(table.getByRole("cell", { name: cell, exact: true }).first()).toBeAttached();
  }
});

test("dashboard example: both charts are named", async ({ page }) => {
  await gotoReady(page, "/examples/dashboard");
  await expect(page.getByRole("application", { name: "Revenue by channel" })).toBeVisible();
  await expect(page.getByRole("application", { name: "Weekly active customers" })).toBeVisible();
});
