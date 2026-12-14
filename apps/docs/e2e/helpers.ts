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
  await page.evaluate(() => document.fonts.ready);
}
