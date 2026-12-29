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

/**
 * Options are only highlighted while a popup is open and the arrow keys move
 * through it, which the audit above doesn't do. `open` runs with the trigger
 * focused; `steps` is how many options to walk.
 */
const HIGHLIGHT_CASES = [
  { slug: "select", scenarioId: "default", trigger: "[data-slot=select-trigger]", open: "Enter", steps: 3 },
  { slug: "combobox", scenarioId: "default", trigger: "[data-slot=combobox-input], input[role=combobox]", open: "ArrowDown", steps: 3 },
  { slug: "command", scenarioId: "default", trigger: "[data-slot=command-input]", open: null, steps: 3 },
  { slug: "dropdown-menu", scenarioId: "default", trigger: "[data-slot=dropdown-menu-trigger]", open: "Enter", steps: 8 },
  { slug: "dropdown-menu", scenarioId: "checkbox-items", trigger: "[data-slot=dropdown-menu-trigger]", open: "Enter", steps: 3 },
  { slug: "dropdown-menu", scenarioId: "radio-items", trigger: "[data-slot=dropdown-menu-trigger]", open: "Enter", steps: 3 },
  { slug: "dropdown-menu", scenarioId: "submenu", trigger: "[data-slot=dropdown-menu-trigger]", open: "Enter", steps: 4 },
];

for (const { trigger, open, steps, ...scenario } of HIGHLIGHT_CASES) {
  for (const theme of THEMES) {
    test(`contrast: highlighted option in ${scenario.slug}/${scenario.scenarioId} (${theme})`, async ({ page }) => {
      await gotoReady(page, previewUrl(scenario, theme));
      await page.addStyleTag({ content: NO_MOTION_CSS });
      await page.locator(trigger).first().focus();
      if (open) await page.keyboard.press(open);
      const seen = new Set<string>();
      for (let i = 0; i < steps; i++) {
        await page.keyboard.press("ArrowDown");
        const highlighted = async () =>
          (await page.evaluate(measureContrast, { scope: null, focusRing: false })).filter((f) =>
            f.note?.startsWith("highlighted"),
          );
        await expect.poll(async () => (await highlighted()).length).toBe(1);
        const [f] = await highlighted();
        seen.add(f.text);
        if (f.disabled) continue; // focusable, but 1.4.11 exempts inactive controls
        expect(f.ratio, `"${f.text}" ${f.fg} on ${f.bg} {${f.note}}`).toBeGreaterThanOrEqual(f.required);
      }
      expect(seen.size, "the arrow keys should move the highlight").toBeGreaterThan(1);
      if (scenario.slug === "dropdown-menu" && scenario.scenarioId === "default")
        expect([...seen].join(), "the destructive item should be covered").toContain("Log out");
    });
  }
}

test("F6 shows a focus ring on the toast region", async ({ page }) => {
  await gotoReady(page, previewUrl({ slug: "toast", scenarioId: "default" }, "light"));
  await page.addStyleTag({ content: NO_MOTION_CSS });
  await page.locator("[data-testid=preview-stage] button").first().click();
  const toast = page.locator("[data-slot=toast]").first();
  const shadow = () => toast.evaluate((el) => getComputedStyle(el).boxShadow);
  await expect(toast).toBeVisible();
  const rest = await shadow();
  await page.keyboard.press("F6");
  await expect(page.locator("[data-slot=toast-viewport]")).toBeFocused();
  expect(await shadow()).not.toBe(rest);
  expect(await shadow()).toMatch(/ 0px 0px 0px 3px/);
});

// The border also turns to --ring here, but on a filled bubble or a bordered
// choice that is close to the resting color, so the ring must reach 3:1 alone.
for (const { slot, ...scenario } of [
  { slug: "bubble", scenarioId: "as-button", slot: "bubble-content" },
  { slug: "questionnaire", scenarioId: "primitive", slot: "questionnaire-choice-input" },
]) {
  for (const theme of THEMES) {
    test(`contrast: focus ring alone on ${slot} (${theme})`, async ({ page }) => {
      await gotoReady(page, previewUrl(scenario, theme));
      const focus = (await auditPage(page, { states: ["focus"] })).filter((f) => f.kind === "focus" && f.slot === slot);
      expect(focus.length).toBeGreaterThan(0);
      for (const f of focus) expect(Number(/ring alone=([\d.]+)/.exec(f.note ?? "")?.[1]), f.note ?? "").toBeGreaterThanOrEqual(3);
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
