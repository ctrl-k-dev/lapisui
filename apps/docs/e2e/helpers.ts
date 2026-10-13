import type { Page } from "@playwright/test";

/** Navigate and wait until the page has rendered content and fonts are loaded. */
export async function gotoReady(page: Page, url: string) {
  await page.goto(url);
  await page.locator("#root > *").first().waitFor();
  if (url.startsWith("/preview/")) {
    await page.locator('[data-testid="preview-stage"][data-ready="true"]').waitFor();
  }
  await page.evaluate(() => document.fonts.ready);
}
