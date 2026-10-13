import { expect, test } from "@playwright/test";
import { gotoReady } from "./helpers";
import { auditPage, failuresOf, formatFailures } from "./lib/contrast";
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
