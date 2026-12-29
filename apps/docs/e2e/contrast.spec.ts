import { expect, test, type Page } from "./fixtures";
import { gotoReady } from "./helpers";
import { NO_MOTION_CSS, auditPage, failuresOf, formatFailures, measureContrast, snapshotFocusStyles } from "./lib/contrast";
import { THEMES, loadScenarios, previewUrl } from "./manifest";

/**
 * WCAG contrast (1.4.3 text, 1.4.11 non-text, focus indicators) for every
 * scenario × theme, at rest and while each interactive element is hovered and
 * focused. Disabled controls are exempt; see scripts/audit-contrast.mjs for
 * the full report including informational numbers.
 */
for (const scenario of loadScenarios()) {
  for (const theme of THEMES) {
    test(`contrast: ${scenario.slug}/${scenario.scenarioId} (${theme})`, async ({ page }) => {
      await gotoReady(page, previewUrl(scenario, theme));
      const failures = failuresOf(await auditPage(page));
      expect(
        failures.length,
        `${failures.length} contrast failure(s) in ${scenario.slug}/${scenario.scenarioId} (${theme}):\n${formatFailures(failures)}`,
      ).toBe(0);
    });
  }
}

/** Contrast of the indicator that keyboard focus adds to `selector`. */
async function expectFocusRing(page: Page, selector: string) {
  await page.addStyleTag({ content: NO_MOTION_CSS });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.evaluate(snapshotFocusStyles, selector);
  // A key press first, so the script focus below counts as :focus-visible.
  await page.keyboard.press("Shift");
  await page.locator(selector).first().focus();
  const found = await page.evaluate(measureContrast, { scope: null, focusRing: true });
  const ring = found.find((f) => f.kind === "focus");
  expect(ring?.note, selector).toContain("ring");
  expect(ring?.ratio, `${selector}: ${ring?.note}`).toBeGreaterThanOrEqual(3);
}

for (const theme of THEMES) {
  test.describe(`docs focus rings (${theme})`, () => {
    test.beforeEach(({ page }) => page.addInitScript((value) => localStorage.setItem("lapis-theme", value), theme));

    test("sidebar section and component card", async ({ page }) => {
      await gotoReady(page, "/components");
      await expect(page.getByTestId("component-list")).toBeVisible();
      await expectFocusRing(page, "#site-nav h2 button");
      await expectFocusRing(page, "[data-testid=component-card] a");
    });

    test("code editor and console", async ({ page }) => {
      await page.addInitScript(() =>
        localStorage.setItem("lapis-playground-code", 'console.log("hi")\nexport default () => null\n'),
      );
      await gotoReady(page, "/playground");
      await expect(page.getByTestId("playground-status")).toHaveAttribute("data-status", "ok", { timeout: 20_000 });
      await expectFocusRing(page, ".cm-content");
      await page.getByTestId("playground-console-toggle").click();
      await expectFocusRing(page, "[data-testid=playground-console]");
    });

    for (const [url, label] of [
      ["/preview/dialog/scrollable", "Terms of service"],
      ["/preview/sheet/scrollable", "Changelog entries"],
    ]) {
      test(`scroll region: ${url}`, async ({ page }) => {
        await gotoReady(page, `${url}?theme=${theme}`);
        await page.addStyleTag({ content: NO_MOTION_CSS });
        await page.getByTestId("preview-stage").getByRole("button").click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await expectFocusRing(page, `[role=dialog] [aria-label="${label}"]`);
      });
    }
  });
}
