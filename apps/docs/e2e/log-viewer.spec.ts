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

/** Rows whose text lays out taller than the row, so it would run over the next one. */
const overlaps = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    let wrapped = 0;
    for (const row of document.querySelectorAll<HTMLElement>('[data-slot="log-viewer-row"]')) {
      const text = row.querySelector('[data-slot="log-viewer-text"]') ?? row.lastElementChild!;
      const range = document.createRange();
      range.selectNodeContents(text);
      const need = range.getBoundingClientRect().height;
      const have = row.getBoundingClientRect().height;
      if (have > 30) wrapped++;
      if (need > have) out.push(`line ${row.dataset.line}: text ${need}px in a ${have}px row`);
    }
    return { wrapped, out };
  });

/** The text spacing of WCAG 1.4.12, applied after the page has loaded. */
const TEXT_SPACING =
  "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }";

const settle = (page: Page) => page.waitForTimeout(300);

for (const wrap of ["char", "word"]) {
  // 300 and 337 px left JSON lines one row short with `word-break: break-all`.
  for (const width of [300, 337, 560]) {
    test(`wrap=${wrap} @${width}: rows hold their text, also with text spacing (WCAG 1.4.10, 1.4.12)`, async ({ page }) => {
      await gotoReady(page, `/perf/log-viewer?fixture=wrap&wrap=${wrap}&width=${width}`);
      await expect(page.locator('[data-slot="log-viewer-row"]').first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      await settle(page);
      await expect.poll(async () => (await overlaps(page)).wrapped).toBeGreaterThan(3);
      await expect.poll(async () => (await overlaps(page)).out).toEqual([]);

      await page.addStyleTag({ content: TEXT_SPACING });
      await settle(page);
      await expect.poll(async () => (await overlaps(page)).out).toEqual([]);
      // Rows that scroll in are right too.
      await grid(page).focus();
      await page.keyboard.press("End");
      await settle(page);
      await expect.poll(async () => (await overlaps(page)).out).toEqual([]);
    });
  }
}

test("json grid: text spacing cuts no cell (WCAG 1.4.12)", async ({ page }) => {
  await gotoReady(page, "/preview/log-viewer/json-grid?theme=light");
  await expect(page.getByRole("columnheader")).toHaveCount(8);
  await settle(page);
  /** Fixed-width cells with more text than fits. The last column takes what is left. */
  const cut = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-slot="log-viewer-row"] > [role="gridcell"]:not(:first-child, :last-child)')]
        .filter((c) => c.scrollWidth > c.clientWidth)
        .map((c) => c.textContent),
    );
  const before = await cut();
  await page.addStyleTag({ content: TEXT_SPACING });
  await settle(page);
  await expect.poll(async () => (await cut()).filter((text) => !before.includes(text))).toEqual([]);
});

test("toolbar @320: every control is inside the viewer (WCAG 1.4.10)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoReady(page, "/preview/log-viewer/default?theme=light");
  const clipped = await page.evaluate(() => {
    const root = document.querySelector('[data-slot="log-viewer"]')!.getBoundingClientRect();
    return [...document.querySelectorAll('[data-slot="log-viewer-toolbar"] button')]
      .filter((b) => b.getBoundingClientRect().right > root.right)
      .map((b) => b.getAttribute("aria-label") ?? b.textContent);
  });
  expect(clipped).toEqual([]);
});
