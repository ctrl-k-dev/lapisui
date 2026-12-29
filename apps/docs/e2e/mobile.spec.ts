import { expect, test } from "./fixtures";
import { loadScenarios, previewUrl } from "./manifest";
import {
  DOCS_PAGES,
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
 * scripts/audit-mobile.mjs for the full report. Phone screenshots (375, both
 * themes) live in visual.spec.ts with the other baselines.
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

test.describe("docs pages reflow @320", () => {
  useViewport(VIEWPORTS.se);
  // DOCS_PAGES holds every static route but these two; component pages are sampled.
  for (const path of [...DOCS_PAGES, "/guides/ai", "/guides/linting"]) {
    test(`fits: ${path}`, async ({ page }) => {
      await gotoReady(page, path);
      const { scrollWidth, offenders } = await checkOverflow(page);
      // Not `overflows`: with `isMobile`, innerWidth grows to fit wide content.
      expect(scrollWidth, JSON.stringify(offenders)).toBeLessThanOrEqual(VIEWPORTS.se.width);
      // Controls cut off by an `overflow: hidden` ancestor, which can't be scrolled to.
      const clipped = await page.evaluate(() =>
        [...document.querySelectorAll("button, a[href], input, [role=tab]")]
          .filter((el) => {
            const { left, right, width } = el.getBoundingClientRect();
            if (width <= 1 || el.closest("[inert], [aria-hidden=true]")) return false;
            for (let p = el.parentElement; p; p = p.parentElement) {
              const { overflowX } = getComputedStyle(p);
              if (overflowX === "auto" || overflowX === "scroll") return false;
              const box = p.getBoundingClientRect();
              if (overflowX !== "visible" && (right > box.right + 1 || left < box.left - 1)) return true;
            }
            return false;
          })
          .map((el) => el.textContent),
      );
      expect(clipped).toEqual([]);
    });
  }
});
