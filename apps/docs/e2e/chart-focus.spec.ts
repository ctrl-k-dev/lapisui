import { expect, test } from "./fixtures";
import { gotoReady } from "./helpers";

// Needs a real browser: the outline comes from :focus-visible and Recharts
// decides which SVG elements take a tab stop.
for (const path of [
  ...["default", "line", "area", "pie-donut", "cvd-safe", "horizontal-bar"].map((scenario) => `chart/${scenario}`),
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

for (const [scenario, rows, cells] of [
  ["default", 6, ["1,240", "860", "2,050", "1,420"]],
  ["line", 7, ["182", "240", "310", "264"]],
  ["area", 6, ["4.2", "6.1", "1.8", "2.9"]],
] as const) {
  test(`chart/${scenario}: a table holds the plotted values`, async ({ page }) => {
    await gotoReady(page, `/preview/chart/${scenario}?theme=light`);
    const table = page.getByRole("table");
    await expect(table.getByRole("rowheader")).toHaveCount(rows);
    for (const cell of cells) await expect(table.getByRole("cell", { name: cell, exact: true }).first()).toBeAttached();
  });
}

test("dashboard example: both charts are named", async ({ page }) => {
  await gotoReady(page, "/examples/dashboard");
  await expect(page.getByRole("application", { name: "Revenue by channel" })).toBeVisible();
  await expect(page.getByRole("application", { name: "Weekly active customers" })).toBeVisible();
});
