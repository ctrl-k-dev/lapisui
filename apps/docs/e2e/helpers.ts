import type { Page, Request } from "@playwright/test";

/** Navigate and wait until the page has rendered content and fonts are loaded. */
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
  if (url.startsWith("/preview/")) {
    await page.locator('[data-testid="preview-stage"][data-ready="true"]').waitFor();
    await Promise.all(images);
    // Two frames for components to swap in the loaded image, then let it decode.
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    await page.waitForFunction(() => [...document.images].every((img) => img.complete));
  }
  page.off("request", onRequest);
  await highlighted(page);
  await page.evaluate(() => document.fonts.ready);
}

/** Code is plain until its highlighter loads, so wait for the colors. */
async function highlighted(page: Page) {
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-slot="code"][data-lang]')].every(
      (code) =>
        code.hasAttribute("data-highlighted") &&
        // A large file lexes in the background after that.
        (!code.querySelector("[data-virtual]") || code.querySelector('[data-slot="code-token"]')),
    ),
  );
}

/**
 * Page-coordinate box around what a preview actually renders: every visible
 * element inside the stage or portalled to <body> (dialogs, popovers, toasts),
 * plus `pad` px. Full-viewport layers such as backdrops are skipped so they
 * don't stretch the crop; whatever they tint inside the box is still captured.
 * Crops keep `maxDiffPixelRatio` meaningful for small components.
 */
export async function componentClip(page: Page, pad = 16) {
  // Floating UI mounts popups at 0,0 and then moves them, so measure until
  // the box holds still across a couple of frames.
  // Settle animations the way toHaveScreenshot's `animations: "disabled"`
  // does (finish finite ones, cancel infinite ones) so a spinning or
  // fading element is measured in the state it will be captured in.
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      if (a.effect?.getComputedTiming().endTime === Infinity) a.cancel();
      else a.finish();
    }
  });
  let prev = "";
  for (let i = 0; i < 20; i++) {
    const clip = await measureClip(page, pad);
    const key = JSON.stringify(clip);
    if (key === prev) return clip;
    prev = key;
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
  return JSON.parse(prev) as Awaited<ReturnType<typeof measureClip>>;
}

function measureClip(page: Page, pad: number) {
  return page.evaluate((pad) => {
    const stage = document.querySelector('[data-testid="preview-stage"]');
    const root = document.getElementById("root");
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    // What a scroll container or `overflow: hidden` box hides does not show in the
    // screenshot, so it must not stretch the crop either (a virtualized list's
    // spacer is 100,000+ px tall, and its first-paint rows overflow the viewer).
    const clips = new Map<Element, DOMRect | null>();
    const clipOf = (el: Element): DOMRect | null => {
      if (clips.has(el)) return clips.get(el) ?? null;
      const style = getComputedStyle(el);
      const clipped = style.overflowX !== "visible" || style.overflowY !== "visible";
      const own = clipped && el !== document.body && el !== document.documentElement ? el.getBoundingClientRect() : null;
      clips.set(el, own);
      return own;
    };
    for (const el of document.body.querySelectorAll("*")) {
      if (el === stage || el === root || el.contains(stage)) continue;
      if (!stage?.contains(el) && root?.contains(el)) continue;
      if (el instanceof HTMLScriptElement || el instanceof HTMLStyleElement) continue;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") continue;
      const r = el.getBoundingClientRect();
      // Empty boxes, and 1px sr-only text / focus guards that can sit at 0,0.
      if (r.width < 1 || r.height < 1 || (r.width <= 2 && r.height <= 2)) continue;
      if (r.width >= vw && r.height >= vh) continue;
      let left = r.left, top = r.top, right = r.right, bottom = r.bottom;
      for (let a = el.parentElement; a && a !== stage && a !== root; a = a.parentElement) {
        const c = clipOf(a);
        if (!c) continue;
        left = Math.max(left, c.left);
        top = Math.max(top, c.top);
        right = Math.min(right, c.right);
        bottom = Math.min(bottom, c.bottom);
      }
      if (right <= left || bottom <= top) continue;
      x0 = Math.min(x0, left);
      y0 = Math.min(y0, top);
      x1 = Math.max(x1, right);
      y1 = Math.max(y1, bottom);
    }
    const docW = document.documentElement.scrollWidth;
    const docH = document.documentElement.scrollHeight;
    if (!Number.isFinite(x0)) return { x: 0, y: 0, width: vw, height: vh };
    const left = Math.max(0, Math.floor(x0 + window.scrollX - pad));
    const top = Math.max(0, Math.floor(y0 + window.scrollY - pad));
    const right = Math.min(docW, Math.ceil(x1 + window.scrollX + pad));
    const bottom = Math.min(docH, Math.ceil(y1 + window.scrollY + pad));
    return { x: left, y: top, width: right - left, height: bottom - top };
  }, pad);
}
