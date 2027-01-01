import { expect, test, type Page } from "./fixtures";
import { gotoReady } from "./helpers";

/** LogViewer behaviour that needs a real browser: scrolling, layout and native focus. */

/** What /perf/log-viewer puts on the window. */
type PerfWindow = Window & {
  __logPerf?: { viewer: { scrollToLine(line: number, align?: string): void } | null };
};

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

for (const { name, scroll, busyMs, min, max } of [
  { name: "stays centred when the page is too busy to report the scroll", scroll: 0, busyMs: 300, min: -2, max: 2 },
  // The first visible line stays put, and the seven lines from there to the target each get a row (20px) taller.
  { name: "gives way to a user scroll right after it", scroll: -200, busyMs: 0, min: 200, max: 350 },
]) {
  test(`a jump under word wrap ${name}`, async ({ page }) => {
    await gotoReady(page, "/perf/log-viewer?fixture=words&wrap=word&width=400");
    await expect(grid(page)).toHaveAttribute("aria-rowcount", "20000");
    const height = (selector: string) => page.locator(selector).evaluate((el) => el.getBoundingClientRect().height);
    const row = await height('[data-line="2"]');
    // The first line has its five rows, so the word wrapper has loaded.
    await expect.poll(() => height('[data-line="1"]')).toBe(5 * row);
    // The long lines around the target are too far away to have theirs.
    const total = () => height('[data-slot="log-viewer-rows"]');
    const refined = (20_000 + 401 * 4) * row;
    expect(await total()).toBeLessThanOrEqual(refined - 400 * row);

    await page.evaluate(({ scroll, busyMs }) => {
      (window as PerfWindow).__logPerf!.viewer!.scrollToLine(10_000, "center");
      document.querySelector('[data-slot="log-viewer-grid"]')!.scrollTop += scroll;
      const until = performance.now() + busyMs;
      while (performance.now() < until);
    }, { scroll, busyMs });
    await expect.poll(total).toBe(refined);
    /** How far the middle of the row is below the middle of the viewport. */
    const off = () =>
      page.evaluate(() => {
        const r = document.querySelector('[data-line="10000"]')?.getBoundingClientRect();
        const g = document.querySelector('[data-slot="log-viewer-grid"]')!;
        return r ? r.top + r.height / 2 - (g.getBoundingClientRect().top + g.clientHeight / 2) : Infinity;
      });
    // The last height update can be a frame ahead of its scroll.
    await settle(page);
    const at = await off();
    expect(at).toBeGreaterThanOrEqual(min);
    expect(at).toBeLessThanOrEqual(max);
  });
}

test("scrolling up without a wheel pauses follow while lines stream in", async ({ page }) => {
  await gotoReady(page, "/preview/log-viewer/streaming");
  const follow = page.getByRole("button", { name: "Follow new lines" });
  await page.getByRole("button", { name: "Start stream" }).click();
  await expect.poll(() => grid(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(500);
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  // What a touch or scrollbar drag does: a scroll event, and no wheel or key.
  await grid(page).evaluate((el) => {
    el.scrollTop -= 60;
  });
  await expect(follow).toHaveAttribute("aria-pressed", "false");
});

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

/** The default toolbar's visible buttons, how many rows they sit on, and any that overflow or are too small. */
const toolbarLayout = (page: Page) =>
  page.evaluate(() => {
    const bar = document.querySelector('[data-slot="log-viewer-toolbar"]')!;
    const box = bar.getBoundingClientRect();
    const shown = [...bar.querySelectorAll("button")].filter((b) => b.getClientRects().length > 0);
    const name = (b: Element) => b.getAttribute("aria-label") ?? b.textContent?.trim() ?? "";
    const rects = shown.map((b) => b.getBoundingClientRect());
    return {
      names: shown.map(name),
      rows: new Set(rects.map((r) => Math.round(r.top + r.height / 2))).size,
      height: Math.round(box.height),
      outside: shown.filter((_, i) => rects[i].left < box.left || rects[i].right > box.right).map(name),
      small: shown.filter((_, i) => rects[i].width < 24 || rects[i].height < 24).map(name),
      overlapping: shown.filter((_, i) => i > 0 && rects[i].left < rects[i - 1].right - 0.5).map(name),
      // A label cut off with an ellipsis.
      truncated: shown.filter((b) => [...b.querySelectorAll("span")].some((el) => el.scrollWidth > el.clientWidth + 1)).map(name),
    };
  });

const NARROW_SET = [/ problems?$/, /^Previous problem/, /^Next problem/, "Search log", "Copy selected lines", /^More log tools/];

for (const width of [320, 390]) {
  test(`default toolbar @${width}: one row with problems, search, copy and More`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await gotoReady(page, "/preview/log-viewer/default?theme=light");
    await expect(page.getByRole("button", { name: /^[1-9][\d,]* problems?$/ })).toBeEnabled();
    const layout = await toolbarLayout(page);
    expect(layout.rows).toBe(1);
    expect(layout.height).toBeLessThanOrEqual(41);
    expect(layout.outside).toEqual([]);
    expect(layout.overlapping).toEqual([]);
    expect(layout.truncated).toEqual([]);
    expect(layout.small).toEqual([]);
    expect(layout.names).toHaveLength(NARROW_SET.length);
    NARROW_SET.forEach((want, i) => expect(layout.names[i]).toMatch(want));
  });
}

for (const { lines, shown } of [
  { lines: 100_000, shown: /^\d,\d{3}$/ },
  // Five digits and up shorten to "25K".
  { lines: 1_000_000, shown: /^\d+(\.\d)?K$/ },
]) {
  test(`default toolbar @240 with ${lines} lines of problems: still one row`, async ({ page }) => {
    test.slow();
    await gotoReady(page, `/perf/log-viewer?lines=${lines}&width=240`);
    await expect(grid(page)).toHaveAttribute("aria-rowcount", String(lines), { timeout: 30_000 });
    const problems = page.getByRole("button", { name: /^\d{1,3}(,\d{3})+ problems$/ });
    await expect(problems).toBeVisible();
    // The word goes; the count shows and the accessible name keeps both.
    await expect.poll(() => problems.evaluate((b: HTMLElement) => b.innerText.trim())).toMatch(shown);
    const layout = await toolbarLayout(page);
    expect(layout.rows).toBe(1);
    expect(layout.outside).toEqual([]);
    expect(layout.overlapping).toEqual([]);
    expect(layout.truncated).toEqual([]);
    expect(layout.small).toEqual([]);
  });
}

test("default toolbar @1280: the full set, and no More button", async ({ page }) => {
  await gotoReady(page, "/preview/log-viewer/default?theme=light");
  await expect(page.getByRole("button", { name: /^[1-9][\d,]* problems?$/ })).toBeEnabled();
  const layout = await toolbarLayout(page);
  expect(layout.rows).toBe(1);
  const want = [/^Errors/, /^Warnings/, /^Info/, /^Debug/, / problems?$/, /^Previous problem/, /^Next problem/, /^Wrap lines/,
    "Compact rows", "Follow new lines", "Search log", "Copy selected lines", "Keyboard shortcuts"];
  expect(layout.names).toHaveLength(want.length);
  want.forEach((w, i) => expect(layout.names[i]).toMatch(w));
});

test.describe("touch", () => {
  // Lapis grows icon buttons to 44px on coarse pointers; the narrow toolbar moves Copy into the menu there.
  test.use({ hasTouch: true, isMobile: true });
  const TOUCH_SET = [/ problems?$/, /^Previous problem/, /^Next problem/, "Search log", /^More log tools/];

  for (const width of [320, 390]) {
    test(`default toolbar @${width}: one row of 44px targets`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await gotoReady(page, "/preview/log-viewer/default?theme=light");
      await expect(page.getByRole("button", { name: /^[1-9][\d,]* problems?$/ })).toBeEnabled();
      const layout = await toolbarLayout(page);
      expect(layout.rows).toBe(1);
      expect(layout.outside).toEqual([]);
      expect(layout.overlapping).toEqual([]);
      expect(layout.truncated).toEqual([]);
      expect(layout.small).toEqual([]);
      expect(layout.names).toHaveLength(TOUCH_SET.length);
      TOUCH_SET.forEach((want, i) => expect(layout.names[i]).toMatch(want));
      await page.getByRole("button", { name: /^More log tools/ }).tap();
      await expect(page.getByRole("menu", { name: "More log tools" }).getByRole("menuitem", { name: "Copy selected lines" })).toBeVisible();
    });
  }

  test("default toolbar @240 with tens of thousands of problems: one row", async ({ page }) => {
    test.slow();
    await gotoReady(page, "/perf/log-viewer?lines=1000000&width=240");
    await expect(grid(page)).toHaveAttribute("aria-rowcount", "1000000", { timeout: 30_000 });
    await expect(page.getByRole("button", { name: /^\d{1,3}(,\d{3})+ problems$/ })).toBeVisible();
    const layout = await toolbarLayout(page);
    expect(layout.rows).toBe(1);
    expect(layout.outside).toEqual([]);
    expect(layout.overlapping).toEqual([]);
    expect(layout.truncated).toEqual([]);
    expect(layout.small).toEqual([]);
  });
});

test("narrow toolbar: the More menu works from the keyboard and focus comes back", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await gotoReady(page, "/preview/log-viewer/default?theme=light");
  await expect(page.locator('[data-slot="log-viewer-row"]').first()).toBeVisible();
  const more = page.getByRole("button", { name: /^More log tools/ });
  await more.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: "More log tools" });
  await expect(menu.getByRole("menuitemcheckbox", { name: /^Errors/ })).toBeFocused();
  // Turn Debug off: the menu stays open and the button says a level is filtered.
  await menu.getByRole("menuitemcheckbox", { name: "Debug" }).press("Enter");
  await expect(menu.getByRole("menuitemcheckbox", { name: "Debug" })).toHaveAttribute("aria-checked", "false");
  await expect(more).toHaveAccessibleName("More log tools, levels filtered");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(more).toBeFocused();
  // Keyboard shortcuts from the menu: closing the dialog returns focus to More.
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await page.keyboard.press("End");
  await expect(menu.getByRole("menuitem", { name: "Keyboard shortcuts" })).toBeFocused();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(more).toBeFocused();
});

test("narrow toolbar: Tab closes the More menu and returns focus to its button", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await gotoReady(page, "/preview/log-viewer/default?theme=light");
  const more = page.getByRole("button", { name: /^More log tools/ });
  for (const key of ["Tab", "Shift+Tab"]) {
    await more.press("Enter");
    await expect(page.getByRole("menuitemcheckbox").first()).toBeFocused();
    await page.keyboard.press(key);
    await expect(page.getByRole("menu")).toBeHidden();
    await expect(more).toBeFocused();
  }
});

test("default toolbar: widening with the menu open closes it and keeps focus in the toolbar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await gotoReady(page, "/preview/log-viewer/default?theme=light");
  await page.getByRole("button", { name: /^More log tools/ }).press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(page.getByRole("button", { name: "Search log" })).toBeFocused();
});

test("default toolbar: a shrink-to-fit parent keeps the full toolbar", async ({ page }) => {
  await gotoReady(page, "/preview/log-viewer/default?theme=light");
  const viewer = page.locator('[data-slot="log-viewer"]');
  await viewer.evaluate((el: HTMLElement) => {
    el.parentElement!.style.display = "flex";
    el.parentElement!.style.width = "1000px";
  });
  await expect(page.getByRole("button", { name: "Keyboard shortcuts" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^More log tools/ })).toBeHidden();
});
