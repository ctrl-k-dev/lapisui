import { expect, test, type Page } from "./fixtures";
import { gotoReady } from "./helpers";

/** LogViewer behaviour that needs a real browser: scrolling, layout and native focus. */

const grid = (page: Page) => page.getByRole("grid");

for (const width of [640, 320]) {
  test(`json grid @${width}: arrow keys bring every column into view (WCAG 2.1.1)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await gotoReady(page, "/preview/log-viewer/json-grid?theme=light");
    await expect(page.getByRole("columnheader")).toHaveCount(8);
    // The header can show before the first rows are indexed.
    await expect(page.locator('[data-line="1"] > [role="gridcell"]')).toHaveCount(8);
    await grid(page).focus();
    await page.keyboard.press("ArrowDown");

    /** The active cell against the part of the grid the sticky gutter leaves free. */
    const active = () =>
      page.evaluate(() => {
        const g = document.querySelector<HTMLElement>('[data-slot="log-viewer-grid"]')!;
        const cell = document.getElementById(g.getAttribute("aria-activedescendant")!)!;
        const gutter = cell.closest('[role="row"]')!.querySelector('[data-slot="log-viewer-gutter"]')!.getBoundingClientRect();
        const box = g.getBoundingClientRect();
        const r = cell.getBoundingClientRect();
        const free = box.left + g.clientWidth - gutter.right;
        return {
          id: cell.id,
          scrollLeft: g.scrollLeft,
          gutterAt: Math.round(gutter.left - box.left),
          startHidden: Math.round(Math.max(0, gutter.right - r.left)),
          // A cell wider than the free space shows from its start.
          endHidden: r.width > free ? 0 : Math.round(Math.max(0, r.right - (box.left + g.clientWidth))),
        };
      });

    for (const key of ["ArrowRight", "ArrowLeft"]) {
      for (let i = 0; i < 7; i++) {
        await page.keyboard.press(key);
        const a = await active();
        if (key === "ArrowLeft" && i === 6) {
          expect(a.scrollLeft).toBe(0);
          break;
        }
        expect(a, `${key} ${i + 1}`).toMatchObject({ gutterAt: 0, startHidden: 0, endHidden: 0 });
        if (key === "ArrowRight" && i === 6) expect(a.scrollLeft).toBeGreaterThan(0);
      }
    }
  });
}
