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
  setRootFontSize,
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

test.describe("overflow checks fail on a wide page", () => {
  useViewport(VIEWPORTS.se);
  // Without this, a check that can't fail (e.g. one based on `innerWidth`) goes unnoticed.
  const widen = `[data-testid="preview-stage"]::after { content: ""; position: absolute; top: 0; left: 0; width: 600px; height: 1px; }`;

  test("page", async ({ page }) => {
    await gotoReady(page, previewUrl({ slug: "separator", scenarioId: "default" }, "light"));
    expect((await checkOverflow(page)).overflows).toBe(false);
    await page.addStyleTag({ content: widen });
    expect(await checkOverflow(page)).toMatchObject({ overflows: true, viewportWidth: VIEWPORTS.se.width });
  });

  test("open overlay", async ({ page }) => {
    await gotoReady(page, previewUrl({ slug: "popover", scenarioId: "default" }, "light"));
    await page.addStyleTag({ content: widen });
    const r = await checkOverlay(page, "popover");
    expect(r.docOverflow).toBe(true);
    expect(r.issues.join()).toContain(`> ${VIEWPORTS.se.width} while open`);
  });
});

for (const vp of [VIEWPORTS.se, VIEWPORTS.phone]) {
  test.describe(`mobile @${vp.name}`, () => {
    useViewport(vp);

    for (const s of scenarios) {
      const id = `${s.slug}/${s.scenarioId}`;

      test(`overflow: ${id}`, async ({ page }) => {
        await gotoReady(page, previewUrl(s, "light"));
        const r = await checkOverflow(page);
        expect(r.overflows, `scrollWidth ${r.scrollWidth} > ${r.viewportWidth}: ${JSON.stringify(r.offenders)}`).toBe(false);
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
      await setRootFontSize(page, 20);
      const r = await checkOverflow(page);
      expect(r.overflows, JSON.stringify(r.offenders)).toBe(false);
    });
  }
});

test.describe("text spacing @320 (WCAG 1.4.12)", () => {
  useViewport(VIEWPORTS.se);
  for (const scenarioId of ["default", "with-icons"]) {
    test(`tabs stay inside their container: tabs/${scenarioId}`, async ({ page }) => {
      await gotoReady(page, previewUrl({ slug: "tabs", scenarioId }, "light"));
      await page.addStyleTag({
        content: `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; transition: none !important; }
          p { margin-bottom: 2em !important; }`,
      });
      const outside = await page.locator("[data-slot=tabs]").evaluate((root) => {
        const list = root.querySelector("[data-slot=tabs-list]")!;
        const within = (el: Element, box: Element, text = false) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const a = text ? range.getBoundingClientRect() : el.getBoundingClientRect();
          const b = box.getBoundingClientRect();
          return a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
        };
        const tabs = [...list.querySelectorAll("[role=tab]")];
        return [
          ...(within(list, root) ? [] : ["list"]),
          ...tabs.filter((tab) => !within(tab, list) || !within(tab, tab, true)).map((tab) => tab.textContent),
        ];
      });
      expect(outside).toEqual([]);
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
