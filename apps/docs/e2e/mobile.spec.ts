import { expect, test } from "@playwright/test";
import { loadScenarios, previewUrl } from "./manifest";
import {
  OVERLAY_SLUGS,
  VIEWPORTS,
  checkDocsMobileUX,
  checkOverflow,
  checkOverlay,
  checkTouchTargets,
  gotoReady,
  mobileContextOptions,
  openMobileNav,
  runAxe,
  type Viewport,
} from "./lib/mobile";

/**
 * Mobile checks. Viewports are set per describe block with `test.use` so the
 * shared `playwright.config.ts` (desktop chromium project) needs no changes.
 * Shared logic lives in e2e/lib/mobile.ts and is also used by
 * scripts/audit-mobile.mjs for the full report.
 */

const scenarios = loadScenarios();
const overlayScenarios = scenarios.filter((s) => (OVERLAY_SLUGS as readonly string[]).includes(s.slug));

function useViewport(vp: Viewport) {
  const { viewport, hasTouch, isMobile, deviceScaleFactor, reducedMotion } = mobileContextOptions(vp);
  test.use({ viewport, hasTouch, isMobile, deviceScaleFactor, reducedMotion });
}

for (const vp of [VIEWPORTS.se, VIEWPORTS.phone]) {
  test.describe(`mobile @${vp.name}`, () => {
    useViewport(vp);

    for (const s of scenarios) {
      const id = `${s.slug}/${s.scenarioId}`;

      test(`overflow: ${id}`, async ({ page }) => {
        await gotoReady(page, previewUrl(s, "light"));
        const r = await checkOverflow(page);
        expect(r.overflows, `scrollWidth ${r.scrollWidth} > ${r.innerWidth}: ${JSON.stringify(r.offenders)}`).toBe(false);
      });

      test(`touch targets >= 24px: ${id}`, async ({ page }) => {
        await gotoReady(page, previewUrl(s, "light"));
        const r = await checkTouchTargets(page);
        expect(r.fails.map((t) => `${t.name} ${t.effWidth}x${t.effHeight} (${t.reason})`)).toEqual([]);
      });
    }

    for (const s of overlayScenarios) {
      test(`overlay fits and dismisses: ${s.slug}/${s.scenarioId}`, async ({ page }) => {
        await gotoReady(page, previewUrl(s, "light"));
        const r = await checkOverlay(page, s.slug);
        expect(r.issues).toEqual([]);
      });
    }
  });
}

test.describe("mobile text resize @375", () => {
  useViewport(VIEWPORTS.phone);
  for (const s of scenarios) {
    test(`reflow at 20px root: ${s.slug}/${s.scenarioId}`, async ({ page }) => {
      await gotoReady(page, previewUrl(s, "light"));
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "20px";
      });
      const r = await checkOverflow(page);
      expect(r.overflows, JSON.stringify(r.offenders)).toBe(false);
    });
  }
});

test.describe("docs mobile UX @375", () => {
  useViewport(VIEWPORTS.phone);

  test("smoke", async ({ page }) => {
    const checks = await checkDocsMobileUX(page);
    const failed = checks.filter((c) => !c.pass && c.severity !== "warn");
    for (const c of checks.filter((c) => !c.pass && c.severity === "warn")) {
      test.info().annotations.push({ type: "warning", description: `${c.name}: ${c.detail}` });
    }
    expect(failed.map((c) => `${c.name}: ${c.detail}`)).toEqual([]);
  });

  for (const path of ["/", "/components", "/components/button", "/components/form"]) {
    for (const navOpen of [false, true]) {
      test(`axe ${path} (nav ${navOpen ? "open" : "closed"})`, async ({ page }) => {
        await gotoReady(page, path);
        if (navOpen) await openMobileNav(page);
        const violations = await runAxe(page);
        expect(violations.map((v) => `[${v.impact}] ${v.id}: ${v.nodes.join(", ")}`)).toEqual([]);
      });
    }

    test(`no horizontal overflow at 320: ${path}`, async ({ browser }) => {
      const ctx = await browser.newContext({ ...mobileContextOptions(VIEWPORTS.se), baseURL: test.info().project.use.baseURL });
      const page = await ctx.newPage();
      await gotoReady(page, path);
      const r = await checkOverflow(page);
      await ctx.close();
      expect(r.overflows, JSON.stringify(r.offenders)).toBe(false);
    });
  }
});

test.describe("visual-mobile @375", () => {
  useViewport(VIEWPORTS.phone);
  for (const s of scenarios) {
    const name = `${s.slug}--${s.scenarioId}--mobile`;
    test(`visual-mobile: ${name}`, async ({ page }) => {
      await gotoReady(page, previewUrl(s, "light"));
      await expect(page.locator("#root")).toHaveScreenshot(`${name}.png`);
    });
  }
});
