import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { gotoReady } from "./helpers";
import { THEMES, loadScenarios, previewUrl } from "./manifest";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
// Keep empty: do not silence rules. Add an id here only with a written justification.
const disableRules: string[] = [];

async function expectNoViolations(page: Page, include?: string) {
  const axe = new AxeBuilder({ page }).withTags(TAGS).disableRules(disableRules);
  if (include) axe.include(include);
  const { violations } = await axe.analyze();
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

// Docs pages. The routes come from the sidebar's source (read as text, since it
// imports app modules), so a new page is scanned without being listed here.
// The full-screen example apps have their own axe tests in examples.spec.ts.
const site = readFileSync(fileURLToPath(new URL("../src/lib/site.ts", import.meta.url)), "utf8");
const routes = [...site.matchAll(/^\s*to: "(\/[^"]*)"/gm)].map((match) => match[1]);
if (routes.length < 18) throw new Error(`Found only ${routes.length} routes in src/lib/site.ts`);
const slugs = [...new Set(loadScenarios().map((scenario) => scenario.slug))];

/** Docs routes are lazy: wait for the page itself, not just the layout shell. */
async function gotoDocs(page: Page, path: string) {
  await gotoReady(page, path);
  await page.locator("#main-content > *").first().waitFor();
}

for (const width of [1280, 375]) {
  test.describe(`a11y pages @${width}`, () => {
    test.use({ viewport: { width, height: 800 }, colorScheme: "light" });

    for (const path of routes) {
      test(path, async ({ page }) => {
        await gotoDocs(page, path);
        await expectNoViolations(page);
      });
    }

    // One load per component: the whole page once, then only the panel of each
    // other tab, since the rest of the page stays the same.
    for (const slug of slugs) {
      test(`/components/${slug} and its tabs`, async ({ page }) => {
        test.setTimeout(60_000); // four axe runs
        await gotoDocs(page, `/components/${slug}`);
        await page.getByTestId("playground").waitFor();
        await expectNoViolations(page);
        const tabs = page.getByRole("tablist", { name: /documentation$/ });
        for (const [name, tab] of [["API reference", "api"], ["Accessibility", "a11y"], ["Examples", "examples"]]) {
          await tabs.getByRole("tab", { name }).click();
          await expect(page).toHaveURL(new RegExp(`tab=${tab}`));
          // The panel gets its name a moment after the URL changes.
          const panel = `[role="tabpanel"][aria-labelledby="${await tabs.getByRole("tab", { name }).getAttribute("id")}"]`;
          await page.locator(panel).waitFor();
          await expectNoViolations(page, panel);
        }
      });
    }
  });
}

test.describe("a11y pages (dark)", () => {
  test.use({ colorScheme: "dark" });
  for (const path of routes) {
    test(path, async ({ page }) => {
      await gotoDocs(page, path);
      await expect(page.locator("html")).toHaveClass(/\bdark\b/);
      await expectNoViolations(page);
    });
  }
});
