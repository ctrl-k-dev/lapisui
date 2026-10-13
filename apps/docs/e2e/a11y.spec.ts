import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { gotoReady } from "./helpers";
import { THEMES, loadScenarios, previewUrl } from "./manifest";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
// Keep empty: do not silence rules. Add an id here only with a written justification.
const disableRules: string[] = [];

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(TAGS)
    .disableRules(disableRules)
    .analyze();
  const summary = violations
    .map(
      (v) =>
        `[${v.impact}] ${v.id}: ${v.help}\n` +
        v.nodes.map((n) => `    ${n.html}\n      ${n.failureSummary?.replace(/\n/g, "\n      ")}`).join("\n"),
    )
    .join("\n");
  expect(summary, "axe violations").toBe("");
}

for (const scenario of loadScenarios()) {
  for (const theme of THEMES) {
    test(`a11y: ${scenario.slug}/${scenario.scenarioId} (${theme})`, async ({ page }) => {
      await gotoReady(page, previewUrl(scenario, theme));
      await expectNoViolations(page);
    });
  }
}

for (const path of ["/", "/components", "/components/button", "/foundations/colors"]) {
  test(`a11y page: ${path}`, async ({ page }) => {
    await gotoReady(page, path);
    await expectNoViolations(page);
  });
}
