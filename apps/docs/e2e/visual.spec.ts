import { expect, test } from "@playwright/test";
import { gotoReady } from "./helpers";
import { THEMES, loadScenarios, previewUrl } from "./manifest";

for (const scenario of loadScenarios()) {
  for (const theme of THEMES) {
    const name = `${scenario.slug}--${scenario.scenarioId}--${theme}`;
    test(`visual: ${name}`, async ({ page }) => {
      await gotoReady(page, previewUrl(scenario, theme));
      await expect(page.locator("#root")).toHaveScreenshot(`${name}.png`);
    });
  }
}
