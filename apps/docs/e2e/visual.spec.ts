import { expect, test } from "./fixtures";
import { componentClip, gotoReady } from "./helpers";
import { VIEWPORTS, mobileContextOptions } from "./lib/mobile";
import { THEMES, VISUAL, loadScenarios, previewUrl } from "./manifest";

/**
 * Screenshot baselines for every scenario in both themes, at desktop (1280)
 * and phone (375) widths. Every test here is tagged `@visual`, so
 * `--grep @visual` runs only screenshots and `--grep-invert @visual` skips them.
 * Each shot is cropped to the rendered component and any open overlay
 * (see componentClip), so small changes stay above the diff threshold.
 * Snapshot names: `<slug>--<scenario>--<theme>.png` (desktop) and
 * `<slug>--<scenario>--mobile-<theme>.png` (375).
 */

const scenarios = loadScenarios();

for (const scenario of scenarios) {
  for (const theme of THEMES) {
    const name = `${scenario.slug}--${scenario.scenarioId}--${theme}`;
    test(`visual: ${name}`, VISUAL, async ({ page }) => {
      await gotoReady(page, previewUrl(scenario, theme));
      await expect(page).toHaveScreenshot(`${name}.png`, { clip: await componentClip(page), fullPage: true });
    });
  }
}

test.describe("visual-mobile @375", () => {
  const { viewport, hasTouch, isMobile, deviceScaleFactor, reducedMotion } = mobileContextOptions(VIEWPORTS.phone);
  test.use({ viewport, hasTouch, isMobile, deviceScaleFactor, reducedMotion });

  for (const scenario of scenarios) {
    for (const theme of THEMES) {
      const name = `${scenario.slug}--${scenario.scenarioId}--mobile-${theme}`;
      test(`visual-mobile: ${name}`, VISUAL, async ({ page }) => {
        await gotoReady(page, previewUrl(scenario, theme));
        await expect(page).toHaveScreenshot(`${name}.png`, { clip: await componentClip(page), fullPage: true });
      });
    }
  }
});

// Scenarios show the picker closed, and most of it is in the popover.
for (const [scenarioId, tab] of [
  ["everything", "Palette"],
  ["everything", "Spectrum"],
  ["everything", "Sliders"],
  ["p3", "Spectrum"],
  ["srgb-line", "Spectrum"],
  ["p3", "Sliders"],
] as const) {
  for (const theme of THEMES) {
    const name = `color-picker--${scenarioId}--open-${tab.toLowerCase()}--${theme}`;
    test(`visual: ${name}`, VISUAL, async ({ page }) => {
      await gotoReady(page, previewUrl({ slug: "color-picker", scenarioId }, theme));
      await page.locator("[data-slot=color-picker-trigger]").click();
      const button = page.getByRole("tab", { name: tab });
      await button.click();
      await expect(button).toHaveAttribute("aria-selected", "true");
      await expect(page).toHaveScreenshot(`${name}.png`, { clip: await componentClip(page), fullPage: true });
    });
  }
}
