/**
 * Mobile audit checks shared by `e2e/mobile.spec.ts` and `scripts/audit-mobile.mjs`.
 *
 * Kept to erasable TypeScript (type-only imports, no enums) so Node can load it
 * directly with type stripping from the audit script.
 */
import type { Page, Request } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

export type Viewport = { name: string; width: number; height: number; touch: boolean };

export const VIEWPORTS = {
  se: { name: "320", width: 320, height: 568, touch: true },
  phone: { name: "375", width: 375, height: 812, touch: true },
  tablet: { name: "768", width: 768, height: 1024, touch: true },
} as const satisfies Record<string, Viewport>;

/** Context options for a touch phone at the given viewport (mirrors `devices['iPhone 13']`). */
export function mobileContextOptions(vp: Viewport) {
  return {
    viewport: { width: vp.width, height: vp.height },
    hasTouch: vp.touch,
    isMobile: vp.width < 768,
    deviceScaleFactor: 1,
    reducedMotion: "reduce" as const,
  };
}

export const OVERLAY_SLUGS = [
  "dialog",
  "alert-dialog",
  "sheet",
  "dropdown-menu",
  "popover",
  "select",
  "combobox",
  "color-picker",
  "command",
  "tooltip",
  "toast",
  // The problems popover (or, with no problems, the shortcuts dialog, or the "More log tools" menu when narrow).
  "log-viewer",
] as const;

export const DOCS_PAGES = [
  "/",
  "/components",
  "/components/button",
  "/components/form",
  "/components/table",
  "/components/chart",
  "/components/bar-chart",
  "/components/line-chart",
  "/components/area-chart",
  "/components/donut-chart",
  "/foundations/colors",
  "/foundations/typography",
  "/foundations/spacing-and-radius",
  "/foundations/elevation",
  "/foundations/motion",
  "/foundations/iconography",
  "/guides/installation",
  "/guides/theming",
  "/guides/forms",
  "/guides/accessibility",
  "/guides/contributing",
  "/guides/mcp",
  "/playground",
  "/examples",
  "/examples/dashboard",
  "/examples/settings",
  "/examples/assistant",
  "/examples/onboarding",
  "/examples/auth",
];

export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/* -------------------------------------------------------------------------- */
/* Navigation                                                                 */
/* -------------------------------------------------------------------------- */

export async function gotoReady(page: Page, url: string) {
  // Collect image requests so previews (e.g. Avatar, whose <img> mounts only
  // after the image loads) are screenshotted with their images, not fallbacks.
  const images: Promise<unknown>[] = [];
  const onRequest = (req: Request) => {
    if (req.resourceType() === "image") images.push(req.response());
  };
  page.on("request", onRequest);
  await page.goto(url);
  await page.locator("#root > *").first().waitFor();
  if (url.includes("/preview/")) {
    await page.locator('[data-testid="preview-stage"][data-ready="true"]').waitFor();
    await Promise.all(images);
    // Two frames for components to swap in the loaded image, then let it decode.
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    await page.waitForFunction(() => [...document.images].every((img) => img.complete));
  } else {
    // Docs routes are lazy: wait for the page itself, not just the layout shell.
    await page.locator("#main-content > *").first().waitFor();
    if (/^\/components\/[^/?]+/.test(url)) await page.getByTestId("playground").waitFor();
    await page.waitForLoadState("networkidle");
  }
  page.off("request", onRequest);
  await page.evaluate(() => document.fonts.ready);
}

export const previewPath = (slug: string, scenarioId: string, theme = "light") =>
  `/preview/${slug}/${scenarioId}?theme=${theme}`;

/* -------------------------------------------------------------------------- */
/* 1. Overflow                                                                */
/* -------------------------------------------------------------------------- */

export type Offender = { selector: string; right: number; width: number };
export type OverflowResult = {
  scrollWidth: number;
  viewportWidth: number;
  overflows: boolean;
  offenders: Offender[];
};

/**
 * Page-level horizontal overflow. Offenders are the outermost elements that
 * extend past the viewport and are not clipped by a scrolling/hidden ancestor.
 *
 * Compares against the layout viewport, not `window.innerWidth`: under mobile
 * emulation the page zooms out to fit wide content, so innerWidth grows with it
 * and the check could never fail.
 */
export async function checkOverflow(page: Page): Promise<OverflowResult> {
  return page.evaluate(() => {
    const iw = document.documentElement.clientWidth;
    const describe = (el: Element) => {
      const slot = el.getAttribute("data-slot");
      const tid = el.getAttribute("data-testid");
      const cls = (el.getAttribute("class") ?? "").split(/\s+/).slice(0, 4).join(".");
      return `${el.tagName.toLowerCase()}${slot ? `[data-slot=${slot}]` : ""}${tid ? `[data-testid=${tid}]` : ""}${cls ? `.${cls}` : ""}`;
    };
    const clippedByAncestor = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox !== "visible" && p.getBoundingClientRect().right <= iw + 1) return true;
      }
      return false;
    };
    const offenders: { selector: string; right: number; width: number }[] = [];
    for (const el of Array.from(document.body.querySelectorAll("*"))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.right <= iw + 1) continue;
      const cs = getComputedStyle(el);
      if (cs.position === "fixed" || cs.visibility === "hidden") continue;
      if (clippedByAncestor(el)) continue;
      // Only report the outermost overflowing element of a subtree.
      const parent = el.parentElement;
      if (parent && parent !== document.body && parent.getBoundingClientRect().right > iw + 1) continue;
      offenders.push({ selector: describe(el), right: Math.round(r.right), width: Math.round(r.width) });
      if (offenders.length >= 10) break;
    }
    const sw = document.documentElement.scrollWidth;
    return { scrollWidth: sw, viewportWidth: iw, overflows: sw > iw, offenders };
  });
}

/* -------------------------------------------------------------------------- */
/* 2. Touch target size (WCAG 2.2 SC 2.5.8)                                   */
/* -------------------------------------------------------------------------- */

export const INTERACTIVE_SELECTOR = [
  "button",
  "a[href]",
  "input:not([type=hidden])",
  "textarea",
  "select",
  "[role=button]",
  "[role=tab]",
  "[role=menuitem]",
  "[role=menuitemcheckbox]",
  "[role=menuitemradio]",
  "[role=option]",
  "[role=switch]",
  "[role=checkbox]",
  "[role=radio]",
  "[role=slider]",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export type Target = {
  name: string;
  slot: string | null;
  width: number;
  height: number;
  /** Effective size after unioning `<label>`s and pseudo-element hit areas. */
  effWidth: number;
  effHeight: number;
  reason?: string;
};
export type TargetResult = { fails: Target[]; warns: Target[]; total: number };

/**
 * Every visible, enabled interactive element must be >= 24x24 CSS px, unless it
 * is an inline text link or satisfies the 2.5.8 spacing exception. Anything
 * under 44x44 is reported as a warning (AAA 2.5.5 / platform guidance).
 */
export async function checkTouchTargets(
  page: Page,
  opts: { scope?: string; min?: number; recommended?: number } = {},
): Promise<TargetResult> {
  return page.evaluate(
    ({ selector, scope, min, recommended }) => {
      type R = { left: number; top: number; right: number; bottom: number };
      const root: ParentNode = (scope && document.querySelector(scope)) || document;
      const union = (a: R, b: R): R => ({
        left: Math.min(a.left, b.left),
        top: Math.min(a.top, b.top),
        right: Math.max(a.right, b.right),
        bottom: Math.max(a.bottom, b.bottom),
      });
      const toR = (d: DOMRect): R => ({ left: d.left, top: d.top, right: d.right, bottom: d.bottom });
      const isVisible = (el: Element) => {
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1) return false;
        // aria-hidden does not stop pointer use (e.g. Base UI's toast close), so only inert/hidden count.
        if (el.closest("[inert],[hidden]")) return false;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.display === "none" || cs.pointerEvents === "none") return false;
        if (cs.clip && cs.clip !== "auto") return false;
        if (cs.clipPath && cs.clipPath.startsWith("inset(50%")) return false;
        for (let p: Element | null = el; p; p = p.parentElement) {
          if (Number(getComputedStyle(p).opacity) === 0) return false;
        }
        return true;
      };
      const isDisabled = (el: Element) =>
        (el as HTMLButtonElement).disabled === true ||
        el.getAttribute("aria-disabled") === "true" ||
        el.hasAttribute("data-disabled");
      const name = (el: Element) => {
        const label =
          el.getAttribute("aria-label") ||
          (el as HTMLElement).innerText?.trim() ||
          el.getAttribute("placeholder") ||
          el.getAttribute("title") ||
          "";
        const role = el.getAttribute("role") ?? el.tagName.toLowerCase();
        return `${role}${label ? ` "${label.replace(/\s+/g, " ").slice(0, 40)}"` : ""}`;
      };
      /** Rect expanded by labels that activate the control and by ::before/::after hit areas. */
      const effective = (el: Element): R => {
        let r = toR(el.getBoundingClientRect());
        const labels = new Set<Element>();
        const wrap = el.closest("label");
        if (wrap) labels.add(wrap);
        const ids = [el.id, ...Array.from(el.querySelectorAll("input[id]")).map((i) => i.id)].filter(Boolean);
        // Base UI checkbox/radio/switch: a sibling hidden <input> may carry the id.
        const sib = el.parentElement?.querySelector(":scope > input[id]");
        if (sib) ids.push(sib.id);
        for (const id of ids) {
          for (const l of Array.from(document.querySelectorAll(`label[for="${CSS.escape(id)}"]`))) labels.add(l);
        }
        for (const l of labels) {
          const lr = l.getBoundingClientRect();
          // Only count labels adjacent to the control (same row / within 16px) so
          // a far-away label does not inflate the box into the whole form.
          const gap = Math.max(lr.left - r.right, r.left - lr.right, lr.top - r.bottom, r.top - lr.bottom, 0);
          if (gap <= 16) r = union(r, toR(lr));
        }
        for (const pseudo of ["::before", "::after"]) {
          const ps = getComputedStyle(el, pseudo);
          if (ps.content === "none" || ps.position !== "absolute") continue;
          const px = (v: string) => (v.endsWith("px") ? parseFloat(v) : 0);
          const base = el.getBoundingClientRect();
          const t = px(ps.top), l = px(ps.left), b = px(ps.bottom), rt = px(ps.right);
          if (t < 0 || l < 0 || b < 0 || rt < 0) {
            r = union(r, { left: base.left + Math.min(l, 0), top: base.top + Math.min(t, 0), right: base.right - Math.min(rt, 0), bottom: base.bottom - Math.min(b, 0) });
          }
        }
        return r;
      };
      const isInlineLink = (el: Element) => {
        if (el.tagName !== "A") return false;
        if (getComputedStyle(el).display !== "inline") return false;
        const p = el.parentElement;
        if (!p) return false;
        return Array.from(p.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim().length > 0);
      };

      const els = Array.from(root.querySelectorAll(selector)).filter((el) => isVisible(el) && !isDisabled(el));
      // Drop elements nested in another counted target (e.g. focusable child of a button).
      // Generic focusable containers (e.g. a toast root with tabindex=0) keep their inner controls.
      const buttonLike = "button,a[href],[role=button],[role=option],[role=menuitem],[role=tab],[role=switch],[role=checkbox],[role=radio]";
      const targets = els.filter((el) => !els.some((o) => o !== el && o.contains(el) && o.matches(buttonLike)));
      const items = targets.map((el) => {
        const raw = el.getBoundingClientRect();
        const eff = effective(el);
        return {
          el,
          raw,
          eff,
          w: eff.right - eff.left,
          h: eff.bottom - eff.top,
          cx: (eff.left + eff.right) / 2,
          cy: (eff.top + eff.bottom) / 2,
        };
      });
      const distToRect = (x: number, y: number, r: R) => {
        const dx = Math.max(r.left - x, 0, x - r.right);
        const dy = Math.max(r.top - y, 0, y - r.bottom);
        return Math.hypot(dx, dy);
      };
      const fails: Target[] = [];
      const warns: Target[] = [];
      const round = (n: number) => Math.round(n * 10) / 10;
      for (const it of items) {
        const t: Target = {
          name: name(it.el),
          slot: it.el.getAttribute("data-slot"),
          width: round(it.raw.width),
          height: round(it.raw.height),
          effWidth: round(it.w),
          effHeight: round(it.h),
        };
        const under = it.w < min - 0.5 || it.h < min - 0.5;
        if (under) {
          if (isInlineLink(it.el)) {
            t.reason = "inline-link exception";
            warns.push(t);
            continue;
          }
          // Spacing exception: a 24px circle on this target's centre must not
          // intersect another target, nor another undersized target's circle.
          const half = min / 2;
          const clash = items.find((o) => {
            if (o === it) return false;
            if (distToRect(it.cx, it.cy, o.eff) < half) return true;
            const oUnder = o.w < min - 0.5 || o.h < min - 0.5;
            return oUnder && Math.hypot(it.cx - o.cx, it.cy - o.cy) < min;
          });
          if (!clash) {
            t.reason = "spacing exception";
            warns.push(t);
            continue;
          }
          t.reason = `< ${min}px and within ${min}px circle of ${name(clash.el)}`;
          fails.push(t);
        } else if (it.w < recommended - 0.5 || it.h < recommended - 0.5) {
          t.reason = `< ${recommended}px recommended`;
          warns.push(t);
        }
      }
      return { fails, warns, total: items.length };
    },
    { selector: INTERACTIVE_SELECTOR, scope: opts.scope ?? null, min: opts.min ?? 24, recommended: opts.recommended ?? 44 },
  );
}

/**
 * iOS Safari zooms the page when focusing a text field whose font-size is
 * below 16px. Returns every visible text-entry control under that size.
 */
export async function checkInputFontSize(page: Page, scope?: string) {
  return page.evaluate((scope) => {
    const root: ParentNode = (scope && document.querySelector(scope)) || document;
    const sel = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]),textarea,select,[contenteditable=""],[contenteditable=true]';
    return Array.from(root.querySelectorAll<HTMLElement>(sel))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== "hidden";
      })
      .map((el) => ({
        name: `${el.tagName.toLowerCase()}${el.getAttribute("data-slot") ? `[data-slot=${el.getAttribute("data-slot")}]` : ""}`,
        fontSize: parseFloat(getComputedStyle(el).fontSize),
      }))
      .filter((x) => x.fontSize < 16);
  }, scope ?? null);
}

/* -------------------------------------------------------------------------- */
/* 3. Overlays                                                                */
/* -------------------------------------------------------------------------- */

const POPUP_SELECTOR = [
  "[data-slot=dialog-content]",
  "[data-slot=alert-dialog-content]",
  "[data-slot=sheet-content]",
  "[data-slot=dropdown-menu-content]",
  "[data-slot=popover-content]",
  "[data-slot=select-content]",
  "[data-slot=combobox-content]",
  "[data-slot=tooltip-content]",
  "[data-slot=toast]",
].join(",");

export type Box = { x: number; y: number; width: number; height: number };
export type OverlayResult = {
  opened: boolean;
  note?: string;
  popupSlot?: string;
  box?: Box;
  fits?: boolean;
  docOverflow?: boolean;
  escapeCloses?: boolean;
  outsideTapCloses?: boolean;
  /** Dialog/Sheet only: after injecting 2000px of content. */
  tall?: { height: number; overflowY: string; scrollable: boolean; fits: boolean; region: string };
  /** Tooltip only: is it still visible 1.5s after a tap? */
  tooltipPersists?: boolean;
  /** Touch targets inside the open popup (menu items, options, close buttons). */
  targets?: TargetResult;
  issues: string[];
};

async function popupState(page: Page) {
  return page.evaluate((sel) => {
    const els = Array.from(document.querySelectorAll(sel)).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && !el.hasAttribute("data-ending-style") && !el.hasAttribute("data-closed");
    });
    const el = els[els.length - 1];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      slot: el.getAttribute("data-slot") ?? "",
      box: { x: r.x, y: r.y, width: r.width, height: r.height },
      // Layout viewport: innerWidth/innerHeight grow with overflowing content (see checkOverflow).
      iw: document.documentElement.clientWidth,
      ih: document.documentElement.clientHeight,
      sw: document.documentElement.scrollWidth,
    };
  }, POPUP_SELECTOR);
}

async function waitPopup(page: Page, open: boolean, timeout = 1500) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const s = await popupState(page);
    if (open && s) {
      await page.waitForTimeout(250); // let enter transitions settle
      return popupState(page);
    }
    if (!open && !s) return s;
    await page.waitForTimeout(100);
  }
  return popupState(page);
}

async function tapTrigger(page: Page) {
  const stage = page.locator('[data-testid="preview-stage"]');
  // Prefer a combobox input, then a popup trigger, then any button (chip "Remove" buttons come first in DOM order).
  // Disabled triggers are skipped (e.g. LogViewer's problems button with no problems), and so are hidden
  // ones (LogViewer's shortcuts button, which a narrow toolbar moves into its "More log tools" menu).
  for (const sel of ["[role=combobox]", "[aria-haspopup]:not(:disabled)", "button:not(:disabled)"]) {
    const t = stage.locator(sel).filter({ visible: true }).first();
    if ((await t.count()) > 0) {
      await t.tap();
      return true;
    }
  }
  return false;
}

/**
 * Taps the first trigger in a preview and verifies the popup fits the viewport,
 * dismisses with Escape and with an outside tap, and (dialog/sheet) scrolls
 * rather than overflowing when its content is taller than the viewport.
 */
export async function checkOverlay(page: Page, slug: string): Promise<OverlayResult> {
  const issues: string[] = [];
  // Some scenarios (e.g. popover/placement) open on mount; tapping would close them.
  const openOnMount = !!(await waitPopup(page, true, 300));
  if (!openOnMount && !(await tapTrigger(page))) return { opened: false, note: "no trigger in preview", issues };
  const s = await waitPopup(page, true);
  if (!s) {
    const note =
      slug === "tooltip"
        ? "tooltip does not open on tap (Base UI tooltips are hover/focus only on touch)"
        : slug === "command"
          ? "inline command (no popup)"
          : "popup did not open on tap";
    if (slug !== "tooltip" && slug !== "command") issues.push(note);
    return { opened: false, note, issues };
  }
  const tol = 1;
  const fits =
    s.box.x >= -tol && s.box.y >= -tol && s.box.x + s.box.width <= s.iw + tol && s.box.y + s.box.height <= s.ih + tol;
  if (!fits) issues.push(`popup ${s.slot} ${Math.round(s.box.width)}x${Math.round(s.box.height)} at (${Math.round(s.box.x)},${Math.round(s.box.y)}) exceeds ${s.iw}x${s.ih}`);
  const docOverflow = s.sw > s.iw;
  if (docOverflow) issues.push(`document scrollWidth ${s.sw} > ${s.iw} while open`);
  const modal = /^(dialog|alert-dialog)-content$/.test(s.slot);
  const edge = Math.min(s.box.x, s.iw - (s.box.x + s.box.width));
  if (modal && edge < 8) issues.push(`${s.slot} has ${Math.round(edge)}px side margin at ${s.iw}px (edge-to-edge)`);
  const targets = await checkTouchTargets(page, { scope: `[data-slot=${s.slot}]` });
  for (const t of targets.fails) issues.push(`target ${t.name} ${t.effWidth}x${t.effHeight} (${t.reason})`);
  const result: OverlayResult = { opened: true, note: openOnMount ? "open on mount" : undefined, popupSlot: s.slot, box: s.box, fits, docOverflow, targets, issues };

  if (slug === "tooltip") {
    await page.waitForTimeout(1500);
    result.tooltipPersists = !!(await popupState(page));
  }

  if (slug === "dialog" || slug === "sheet" || slug === "alert-dialog") {
    result.tall = await page.evaluate((sel) => {
      const el = Array.from(document.querySelectorAll(sel)).pop() as HTMLElement;
      const filler = document.createElement("div");
      filler.setAttribute("data-audit-filler", "");
      filler.style.cssText = "height:2000px;flex-shrink:0;";
      // Put the filler where body content goes: an existing scroll region if the
      // scenario has one (ScrollArea viewport / overflow-y:auto), else the popup.
      const region =
        el.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]") ??
        Array.from(el.querySelectorAll<HTMLElement>("*")).find(
          (n) => !n.matches("textarea,input,select,pre,code") && /auto|scroll/.test(getComputedStyle(n).overflowY),
        ) ??
        el;
      region.appendChild(filler);
      const r = el.getBoundingClientRect();
      // Content may scroll on the popup itself or on a descendant scroll container.
      const scrollers = [el, ...Array.from(el.querySelectorAll<HTMLElement>("*"))].filter((n) => {
        const oy = getComputedStyle(n).overflowY;
        return (oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight + 1;
      });
      const out = {
        height: Math.round(r.height),
        overflowY: getComputedStyle(el).overflowY,
        scrollable: scrollers.some((n) => n.contains(filler)),
        region: region === el ? "popup" : (region.getAttribute("data-slot") ?? region.tagName.toLowerCase()),
        fits: r.top >= -1 && r.bottom <= document.documentElement.clientHeight + 1,
      };
      filler.remove();
      return out;
    }, POPUP_SELECTOR);
    if (!result.tall.fits || !result.tall.scrollable) {
      issues.push(
        `tall content in ${result.tall.region}: popup height ${result.tall.height}px (viewport ${s.ih}), overflow-y ${result.tall.overflowY}, scrollable=${result.tall.scrollable}`,
      );
    }
  }

  if (slug === "toast") {
    // Toasts are not dismissed by Escape/outside tap; check the close button size instead.
    const close = await page.evaluate(() => {
      const c = document.querySelector("[data-slot=toast-close]");
      if (!c) return null;
      const r = c.getBoundingClientRect();
      return { w: r.width, h: r.height };
    });
    if (close && (close.w < 24 || close.h < 24)) issues.push(`toast close ${close.w}x${close.h} < 24`);
    return result;
  }

  await page.keyboard.press("Escape");
  result.escapeCloses = !(await waitPopup(page, false));
  if (!result.escapeCloses) issues.push("Escape does not close");

  // Re-open, then tap a point outside the popup.
  if (!(await popupState(page))) {
    await tapTrigger(page);
    await waitPopup(page, true);
  }
  const open = await popupState(page);
  if (open) {
    const { x, y, width, height } = open.box;
    const candidates = [
      [4, 4],
      [open.iw - 4, 4],
      [4, open.ih - 4],
      [open.iw - 4, open.ih - 4],
    ];
    const pt = candidates.find(([px, py]) => px < x || px > x + width || py < y || py > y + height);
    if (pt) {
      await page.touchscreen.tap(pt[0], pt[1]);
      result.outsideTapCloses = !(await waitPopup(page, false));
      // Alert dialogs must not close on outside tap; everything else should.
      if (slug === "alert-dialog") {
        if (result.outsideTapCloses) issues.push("alert-dialog closes on outside tap (should require an explicit choice)");
      } else if (!result.outsideTapCloses && slug !== "tooltip") {
        issues.push("outside tap does not close");
      }
    } else {
      result.outsideTapCloses = undefined;
      result.note = "popup covers the whole viewport; no outside point to tap";
    }
  }
  return result;
}

/* -------------------------------------------------------------------------- */
/* 4. Text resize                                                             */
/* -------------------------------------------------------------------------- */

/** Bumps the root font size (text-only zoom; Tailwind spacing is rem-based so it scales too). */
export async function setRootFontSize(page: Page, px = 20) {
  await page.evaluate((v) => {
    document.documentElement.style.fontSize = `${v}px`;
  }, px);
  // Sizes animate where a component has `transition-all`, and popups and charts
  // re-measure after that: wait for the settled layout.
  await page.evaluate(async () => {
    const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await frames();
    const transitions = document.getAnimations().filter((a) => a instanceof CSSTransition);
    await Promise.allSettled(transitions.map((a) => a.finished));
    await frames();
  });
}

/* -------------------------------------------------------------------------- */
/* 5. Docs-site mobile UX                                                     */
/* -------------------------------------------------------------------------- */

export type UxCheck = { name: string; pass: boolean; detail?: string; severity?: "error" | "warn" };

async function step(name: string, fn: () => Promise<string | void>, severity: "error" | "warn" = "error"): Promise<UxCheck> {
  try {
    const detail = await fn();
    return { name, pass: true, detail: detail ?? undefined };
  } catch (e) {
    return { name, pass: false, severity, detail: (e as Error).message.split("\n")[0] };
  }
}

/** Bounding box once enter transitions have settled. */
export async function stableBox(page: Page, selector: string) {
  let prev = "";
  for (let i = 0; i < 20; i++) {
    const b = await page.locator(selector).first().boundingBox();
    const k = JSON.stringify(b);
    if (b && k === prev) return b;
    prev = k;
    await page.waitForTimeout(100);
  }
  return page.locator(selector).first().boundingBox();
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

export async function checkDocsMobileUX(page: Page): Promise<UxCheck[]> {
  const out: UxCheck[] = [];

  out.push(
    await step("viewport meta present", async () => {
      await gotoReady(page, "/");
      const content = await page.locator('meta[name="viewport"]').getAttribute("content");
      assert(content && content.includes("width=device-width"), `viewport meta: ${content}`);
      assert(!/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/.test(content), "viewport meta blocks zoom");
      return content;
    }),
  );

  out.push(
    await step("hamburger opens nav sheet; link navigates and closes it", async () => {
      await gotoReady(page, "/");
      const trigger = page.getByTestId("mobile-nav-trigger");
      assert(await trigger.isVisible(), "mobile-nav-trigger not visible");
      await trigger.tap();
      const nav = page.getByTestId("mobile-nav");
      await nav.waitFor({ state: "visible", timeout: 2000 });
      const box = await stableBox(page, '[data-testid="mobile-nav"]');
      const vp = page.viewportSize()!;
      assert(box && box.x >= -1 && box.x + box.width <= vp.width + 1, `nav sheet out of viewport: ${JSON.stringify(box)}`);
      const link = nav.locator('a[href="/components/button"]').first();
      await link.scrollIntoViewIfNeeded();
      await link.tap();
      await page.waitForURL("**/components/button");
      await nav.waitFor({ state: "hidden", timeout: 2000 });
      return `sheet ${Math.round(box.width)}px wide`;
    }),
  );

  out.push(
    await step("nav sheet dismisses with Escape and backdrop tap", async () => {
      await gotoReady(page, "/");
      const nav = page.getByTestId("mobile-nav");
      await page.getByTestId("mobile-nav-trigger").tap();
      await nav.waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await nav.waitFor({ state: "hidden", timeout: 2000 });
      await page.getByTestId("mobile-nav-trigger").tap();
      await nav.waitFor({ state: "visible" });
      const vp = page.viewportSize()!;
      await page.touchscreen.tap(vp.width - 8, vp.height / 2);
      await nav.waitFor({ state: "hidden", timeout: 2000 });
    }),
  );

  out.push(
    await step("component detail stacks; controls toggle reachable", async () => {
      await gotoReady(page, "/components/button");
      const playground = page.getByTestId("playground");
      const pb = await playground.boundingBox();
      const vp = page.viewportSize()!;
      assert(pb && pb.x + pb.width <= vp.width + 1, `playground ${JSON.stringify(pb)} wider than viewport`);
      const toggle = page.getByTestId("playground-sidebar-toggle");
      await toggle.scrollIntoViewIfNeeded();
      const controls = page.getByTestId("playground-controls");
      const wasOpen = await controls.isVisible();
      await toggle.tap();
      if (wasOpen) await controls.waitFor({ state: "hidden" });
      else await controls.waitFor({ state: "visible" });
      await toggle.tap();
      const ov = await checkOverflow(page);
      assert(!ov.overflows, `page overflows: ${ov.scrollWidth} > ${ov.viewportWidth}`);
      // The preview must remain on screen (not pushed off by a side-by-side controls column).
      const prev = await page.getByTestId("playground-preview").boundingBox();
      assert(prev && prev.width >= vp.width * 0.5, `preview squeezed to ${prev?.width}px`);
      return `controls default ${wasOpen ? "open" : "closed"}; preview ${Math.round(prev.width)}px wide`;
    }),
  );

  out.push(
    await step("component search filters on mobile", async () => {
      await gotoReady(page, "/components");
      const search = page.getByTestId("component-search");
      await search.tap();
      await search.fill("butt");
      await page.locator('[data-testid="component-card"][data-slug="button"]').waitFor();
      const fs = await search.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      // iOS Safari zooms the page when focusing inputs with font-size < 16px.
      assert(fs >= 16, `search input font-size ${fs}px < 16px triggers iOS focus zoom`);
    }, "warn"),
  );

  out.push(
    await step("search button opens command palette; usable", async () => {
      await gotoReady(page, "/");
      const btn = page.getByRole("button", { name: "Search documentation" });
      await btn.tap();
      const input = page.getByRole("dialog").locator("input").first();
      await input.waitFor({ state: "visible", timeout: 2000 });
      const dlg = await page.getByRole("dialog").first().boundingBox();
      const vp = page.viewportSize()!;
      assert(dlg && dlg.x >= -1 && dlg.x + dlg.width <= vp.width + 1, `palette out of viewport ${JSON.stringify(dlg)}`);
      const fs = await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      if (fs < 16) out.push({ name: "command palette input >= 16px (iOS focus zoom)", pass: false, severity: "warn", detail: `font-size ${fs}px` });
      await input.fill("button");
      const option = page.getByRole("option").first();
      await option.waitFor({ timeout: 2000 });
      const label = (await option.innerText()).trim();
      const before = page.url();
      await option.tap();
      await page.waitForURL((u) => u.toString() !== before, { timeout: 3000 });
      await page.getByRole("dialog").first().waitFor({ state: "hidden", timeout: 2000 });
      return `palette ${Math.round(dlg.width)}x${Math.round(dlg.height)}; tapped "${label}" -> ${new URL(page.url()).pathname}`;
    }),
  );

  out.push(
    await step("theme toggle reachable and works by tap", async () => {
      await gotoReady(page, "/");
      const html = page.locator("html");
      const wasDark = await html.evaluate((el) => el.classList.contains("dark"));
      await page.getByTestId("theme-toggle").tap();
      await page.getByRole("menuitemradio", { name: wasDark ? "Light" : "Dark" }).tap();
      const isDark = await html.evaluate((el) => el.classList.contains("dark"));
      assert(isDark !== wasDark, "theme did not change");
    }),
  );

  out.push(
    await step("no fixed/sticky element covers content beyond header", async () => {
      await gotoReady(page, "/components/button");
      await page.mouse.wheel(0, 600);
      await page.evaluate(() => window.scrollBy(0, 600));
      const covering = await page.evaluate(() => {
        const ih = window.innerHeight;
        return Array.from(document.querySelectorAll("body *"))
          .filter((el) => {
            const p = getComputedStyle(el).position;
            if (p !== "fixed" && p !== "sticky") return false;
            const r = el.getBoundingClientRect();
            return r.height > 0 && r.width > 0 && r.bottom > 0 && r.top < ih && r.height > 64;
          })
          .map((el) => `${el.tagName.toLowerCase()}.${(el.getAttribute("class") ?? "").split(" ").slice(0, 3).join(".")} h=${Math.round(el.getBoundingClientRect().height)}`);
      });
      assert(covering.length === 0, `tall fixed/sticky elements: ${covering.join("; ")}`);
    }),
  );

  out.push(
    await step(
      "header tap targets >= 44px",
      async () => {
        await gotoReady(page, "/");
        const res = await checkTouchTargets(page, { scope: "header" });
        assert(res.fails.length === 0, `header targets < 24: ${res.fails.map((t) => t.name).join(", ")}`);
        assert(
          res.warns.length === 0,
          `header targets < 44: ${res.warns.map((t) => `${t.name} ${t.effWidth}x${t.effHeight}`).join(", ")}`,
        );
      },
      "warn",
    ),
  );

  return out;
}

/* -------------------------------------------------------------------------- */
/* 7. Axe                                                                     */
/* -------------------------------------------------------------------------- */

export type AxeSummary = { id: string; impact: string | null | undefined; help: string; nodes: string[] }[];

export async function runAxe(page: Page): Promise<AxeSummary> {
  const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  return violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.slice(0, 5).map((n) => n.target.join(" ")),
  }));
}

export async function openMobileNav(page: Page) {
  await page.getByTestId("mobile-nav-trigger").tap();
  await page.getByTestId("mobile-nav").waitFor({ state: "visible" });
  await page.waitForTimeout(250);
}

/* -------------------------------------------------------------------------- */
/* 6. Hover-only affordances (static)                                         */
/* -------------------------------------------------------------------------- */

/** Class patterns that hide content until hover; matched against source by the audit script. */
export const HOVER_REVEAL_PATTERNS = [
  /group-hover(?:\/[\w-]+)?:(?:opacity-\d+|visible|block|flex|inline-flex)/,
  /(?<![\w-])hover:(?:opacity-\d+|visible|block|flex|inline-flex)/,
];
