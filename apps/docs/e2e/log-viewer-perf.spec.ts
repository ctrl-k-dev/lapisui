import { expect, test, type Page } from "./fixtures";

/**
 * LogViewer performance (design doc section 9), run against a generated
 * 1,000,000-line log on /perf/log-viewer (src/pages/perf-log-viewer.tsx).
 *
 * Tagged `@perf` and left out of the audit and visual runs: the timings only
 * mean something with the machine to themselves. Run with
 * `pnpm test:perf`. The `longtask` observer exists in Chromium only, so this
 * file is not part of the firefox project.
 */
const PERF = { tag: "@perf" } as const;
const LINES = 1_000_000;
const LONG_TASK_MS = 50;
const MAX_ROWS = 150;

test.describe.configure({ mode: "serial" });
test.describe.configure({ timeout: 120_000 });

type PerfWindow = Window & {
  __longTasks: { start: number; duration: number }[];
  __logPerf?: {
    store: {
      mirror: { lineCount: number; matchCount: number; search: { gen: number; count: number; done: boolean; capped: boolean } };
    };
    viewer: {
      scrollToLine(line: number, align?: string): void;
      search(query: string, options?: object): void;
    } | null;
    ingestMs: number | null;
  };
};

/** Starts collecting long tasks before any page script runs. */
async function observeLongTasks(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as PerfWindow;
    w.__longTasks = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__longTasks.push({ start: e.startTime, duration: e.duration });
    }).observe({ type: "longtask", buffered: true });
  });
}

const rowCount = (page: Page) => page.locator('[data-slot="log-viewer-row"]').count();

/** Two frames, so scrolling and the render it triggers have both run. */
const settle = (page: Page) =>
  page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

test("1M lines: ingest, keyboard scrolling, jump and search without long tasks", PERF, async ({ page }, testInfo) => {
  await observeLongTasks(page);
  await page.goto(`/perf/log-viewer?lines=${LINES}`);

  // Ingest: generation, transfer to the worker and indexing.
  await page.waitForFunction(() => (window as unknown as PerfWindow).__logPerf?.ingestMs != null, undefined, {
    timeout: 90_000,
  });
  const ingest = await page.evaluate(() => {
    const p = (window as unknown as PerfWindow).__logPerf!;
    return { ms: p.ingestMs!, lines: p.store.mirror.lineCount };
  });
  expect(ingest.lines).toBe(LINES);
  await expect(page.getByRole("grid")).toHaveAttribute("aria-rowcount", /\d/);

  // Measure only after the page has been idle: generation and ingest tasks are not under test.
  let quiet = 0;
  let last = -1;
  while (quiet < 5) {
    await page.waitForTimeout(100);
    const n = await page.evaluate(() => (window as unknown as PerfWindow).__longTasks.length);
    quiet = n === last ? quiet + 1 : 0;
    last = n;
  }
  const t0 = await page.evaluate(() => performance.now());
  const rowsSeen: number[] = [await rowCount(page)];

  // Keyboard: End, Home, PageDown x10, End again.
  await page.getByRole("grid").focus();
  for (const key of ["End", "Home", ...Array<string>(10).fill("PageDown"), "End"]) {
    await page.keyboard.press(key);
    await settle(page);
    rowsSeen.push(await rowCount(page));
  }
  await expect(page.locator(`[data-slot="log-viewer-row"][data-line="${LINES}"]`)).toHaveCount(1);

  // Jump to the middle with the handle.
  await page.evaluate(() => (window as unknown as PerfWindow).__logPerf!.viewer!.scrollToLine(500_000, "center"));
  await settle(page);
  await expect(page.locator('[data-slot="log-viewer-row"][data-line="500000"]')).toHaveCount(1);
  rowsSeen.push(await rowCount(page));

  // Search for a literal: how long until it is done, and what it reports.
  const search = await page.evaluate(async () => {
    const p = (window as unknown as PerfWindow).__logPerf!;
    const gen = p.store.mirror.search.gen;
    const start = performance.now();
    p.viewer!.search("timeout", { caseSensitive: true });
    let first = -1;
    // The previous state says `done` until the engine starts the new scan.
    while (p.store.mirror.search.gen === gen || !p.store.mirror.search.done) {
      if (first < 0 && p.store.mirror.search.gen !== gen && p.store.mirror.search.count > 0) first = performance.now() - start;
      await new Promise((r) => setTimeout(r, 5));
    }
    return {
      doneMs: performance.now() - start,
      firstMs: first,
      count: p.store.mirror.search.count,
    };
  });
  await settle(page);
  rowsSeen.push(await rowCount(page));
  const countText = await page.locator('[data-slot="log-viewer-search-count"]').innerText();

  const long = await page.evaluate((t0) => (window as unknown as PerfWindow).__longTasks.filter((t) => t.start >= t0), t0);
  const maxLong = long.reduce((m, t) => Math.max(m, t.duration), 0);
  const maxRows = Math.max(...rowsSeen);

  const summary = {
    ingestMs: Math.round(ingest.ms),
    searchFirstMs: Math.round(search.firstMs),
    searchDoneMs: Math.round(search.doneMs),
    searchCount: search.count,
    searchCountText: countText,
    maxLongTaskMs: Math.round(maxLong),
    longTasks: long.length,
    maxDomRows: maxRows,
  };
  console.log(`log-viewer-perf ${JSON.stringify(summary)}`);
  await testInfo.attach("perf-summary", { body: JSON.stringify(summary, null, 2), contentType: "application/json" });

  expect(search.count, "search finds the literal").toBeGreaterThan(0);
  expect(countText, "search reports a count").toMatch(/\d/);
  expect(maxRows, "virtualized DOM rows").toBeLessThanOrEqual(MAX_ROWS);
  expect(long, `long tasks after idle: ${JSON.stringify(long)}`).toEqual([]);
  expect(maxLong).toBeLessThanOrEqual(LONG_TASK_MS);
});

/**
 * Predicted height against rendered height. Each row's box is sized from the
 * engine's prediction (`--log-h`), and its text must lay out to exactly that
 * height: if the text is taller, wrapping and the prediction disagree. The text
 * box is stretched to its row, so the text itself is measured, through a range.
 */
async function heightMismatches(page: Page) {
  return page.evaluate(() => {
    const out: { line: number; predicted: number; row: number; text: number }[] = [];
    let checked = 0;
    for (const row of document.querySelectorAll<HTMLElement>('[data-slot="log-viewer-row"]')) {
      const text = row.querySelector<HTMLElement>('[data-slot="log-viewer-text"]');
      if (!text) continue;
      const predicted = parseFloat(row.style.getPropertyValue("--log-h"));
      const rowH = row.getBoundingClientRect().height;
      const range = document.createRange();
      range.selectNodeContents(text);
      const textH = range.getBoundingClientRect().height;
      checked++;
      if (Math.abs(rowH - predicted) > 0.5 || textH - predicted > 0.5) {
        out.push({ line: Number(row.dataset.line), predicted, row: rowH, text: textH });
      }
    }
    return { checked, out };
  });
}

for (const wrap of ["char", "word"] as const) {
  test(`wrap=${wrap}: predicted row height equals rendered height`, PERF, async ({ page }) => {
    await page.goto(`/perf/log-viewer?fixture=wrap&wrap=${wrap}&width=560`);
    await expect(page.locator('[data-slot="log-viewer-row"]').first()).toBeVisible();
    // Word wrap measures with a lazily loaded module: wait for the first settled layout.
    await settle(page);
    await page.waitForLoadState("networkidle");
    await settle(page);

    const a = await heightMismatches(page);
    expect(a.checked).toBeGreaterThan(3);
    expect(a.out, "560 px wide").toEqual([]);

    // A narrower viewer wraps to more rows: predictions must follow.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/perf/log-viewer?fixture=wrap&wrap=${wrap}&width=340`);
    await expect(page.locator('[data-slot="log-viewer-row"]').first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await settle(page);
    const b = await heightMismatches(page);
    expect(b.checked).toBeGreaterThan(3);
    expect(b.out, "340 px wide").toEqual([]);
  });
}
