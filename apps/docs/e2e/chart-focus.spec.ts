import { expect, test } from "./fixtures";
import { gotoReady } from "./helpers";

// Needs a real browser: the outline comes from :focus-visible, and the
// chart library decides which SVG elements take a tab stop.
for (const path of ["bar", "line", "area", "donut"].map((type) => `${type}-chart/default`)) {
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

test("dashboard example: both charts are named", async ({ page }) => {
  await gotoReady(page, "/examples/dashboard");
  await expect(page.getByRole("application", { name: "Revenue by channel" })).toBeVisible();
  await expect(page.getByRole("application", { name: "Weekly active customers" })).toBeVisible();
});
