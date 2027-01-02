import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { gotoReady } from "./helpers";
import { auditPage, failuresOf, formatFailures } from "./lib/contrast";
import { THEMES, previewUrl } from "./manifest";

/**
 * Code with a generated file on /perf/code (src/pages/perf-code.tsx), where
 * only the lines in view are mounted. The `@perf` test is left out of the audit
 * run: its timings only mean something with the machine to themselves.
 */
const LINES = 100_000;
const LONG_TASK_MS = 50;
/** The 512 px viewport fits 23 lines, plus 20 on either side. */
const MAX_MOUNTED = 70;

const region = (page: Page) => page.getByRole("region", { name: "client.ts" });
const mounted = (page: Page) => page.locator('[data-slot="code-line"]').count();
const lastLine = (page: Page, lines: number) => page.locator(`[data-slot="code-line"][data-index="${lines - 1}"]`);
const highlighted = (page: Page) => page.locator('[data-slot="code-token"]').first();
/** Two frames, so scrolling and the render it causes have both run. */
const settle = (page: Page) =>
  page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

/** Presses Ctrl/Cmd+C and resolves to what the page put on the clipboard. */
async function copy(page: Page) {
  type CopyWindow = Window & { __copied?: string };
  await page.evaluate(() =>
    document.addEventListener("copy", (e) => ((window as CopyWindow).__copied = e.clipboardData!.getData("text/plain")), { once: true }),
  );
  await page.keyboard.press("ControlOrMeta+c");
  await page.waitForFunction(() => (window as CopyWindow).__copied !== undefined);
  return page.evaluate(() => (window as CopyWindow).__copied!);
}

for (const wrap of ["", "&wrap"]) {
  test(`reaches both ends of a large file${wrap && ", wrapped"}`, async ({ page }) => {
    await page.goto(`/perf/code?lines=${LINES}&numbers${wrap}`);
    await expect(highlighted(page)).toBeVisible({ timeout: 15_000 });
    const pre = region(page);
    const width = await pre.evaluate((el) => el.scrollWidth);

    await pre.focus();
    await page.keyboard.press("End");
    const last = lastLine(page, LINES);
    await expect(last).toBeInViewport();
    await expect(last).toHaveAttribute("data-line", String(LINES));
    // The end of the file is at the end of the scroll area, with its padding.
    await expect
      .poll(() => last.evaluate((el) => Math.round(el.closest("pre")!.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom)))
      .toBeLessThanOrEqual(18 + 16);
    // Plain until lexing has caught up with the jump.
    await expect(highlighted(page)).toBeAttached();
    expect(await mounted(page)).toBeLessThanOrEqual(MAX_MOUNTED);
    expect(await pre.evaluate((el) => el.scrollWidth)).toBe(width);

    await page.keyboard.press("Home");
    await expect(lastLine(page, 1)).toBeInViewport();
  });
}

test("scrolls a million lines, past the browser's element height limit", async ({ page }) => {
  await page.goto("/perf/code?lines=1000000");
  await expect(highlighted(page)).toBeVisible({ timeout: 30_000 });
  await region(page).focus();
  await page.keyboard.press("End");
  await expect(lastLine(page, 1_000_000)).toBeInViewport();
  await expect(highlighted(page)).toBeAttached({ timeout: 15_000 });
});

test("copies a selection whose lines have scrolled away", async ({ page }) => {
  await page.goto(`/perf/code?lines=${LINES}&numbers`);
  const line = (n: number) => lastLine(page, n);
  await expect(line(2)).toBeVisible();
  // From the start of line 2, scroll on, then extend to the start of line 2,000.
  await line(2).evaluate((el) => document.getSelection()!.setBaseAndExtent(el, 0, el, 0));
  await region(page).evaluate((el) => el.scrollTo(0, 16 + 22.75 * 1990));
  await expect(line(2000)).toBeVisible();
  await line(2000).click({ position: { x: 300, y: 11 }, modifiers: ["Shift"] });
  const text = await copy(page);
  const lines = text.split("\n");
  expect(lines).toHaveLength(1999);
  expect(lines[0]).toBe('import { request } from "./request"');
  expect(lines[2]).toBe("/*");
});

for (const lines of [40, LINES]) {
  test(`keeps a selection made before the colors arrive, ${lines} lines`, async ({ page }) => {
    let load = () => {};
    const held = new Promise<void>((resolve) => (load = resolve));
    // The highlighter's own files, as the dev server and the build name them.
    await page.route(/pierre_highlights|\/(code-highlight-all|core|typescript)-[^/]*\.js/, async (route) => {
      await held;
      await route.continue();
    });
    // The load event would wait for the highlighter.
    await page.goto(`/perf/code?lines=${lines}`, { waitUntil: "commit" });
    const text = page.locator('[data-index="0"]');
    await expect(text).toBeVisible();
    // Part of the line's text, and the line itself, as a triple click selects it.
    const selected = await text.evaluate((el, whole) => {
      if (whole) document.getSelection()!.setBaseAndExtent(el, 0, el, 1);
      else document.getSelection()!.setBaseAndExtent(el.firstChild!, 9, el.firstChild!, 2);
      return document.getSelection()!.toString();
    }, lines === 40);
    expect(selected.length).toBeGreaterThan(6);
    await settle(page);
    await expect(highlighted(page)).toHaveCount(0);
    load();
    await expect(highlighted(page)).toBeVisible({ timeout: 30_000 });
    expect(await page.evaluate(() => document.getSelection()!.toString())).toBe(selected);
  });
}

test("keeps the line at the top when a wrapped block gets wider", async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 800 });
  await page.goto(`/perf/code?lines=${LINES}&wrap`);
  await settle(page);
  const top = () =>
    region(page).evaluate((el) => {
      const edge = el.getBoundingClientRect().top + 1;
      const line = [...el.querySelectorAll<HTMLElement>("[data-index]")].find((l) => l.getBoundingClientRect().bottom > edge)!;
      return Number(line.dataset.index);
    });
  // The last row of a line that takes several.
  const index = await region(page).evaluate((el) => {
    const line = [...el.querySelectorAll<HTMLElement>("[data-index]")].find((l) => Number(l.dataset.index) > 2 && l.offsetHeight > 40)!;
    el.scrollTop += line.getBoundingClientRect().bottom - el.getBoundingClientRect().top - 10;
    return Number(line.dataset.index);
  });
  await settle(page);
  expect(await top()).toBe(index);
  await page.setViewportSize({ width: 1200, height: 800 });
  await settle(page);
  expect(await top()).toBe(index);
});

test("selects and copies the whole file with the keyboard", async ({ page }) => {
  await page.goto(`/perf/code?lines=${LINES}`);
  await region(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("PageDown");
  await settle(page);
  const text = await copy(page);
  expect(text.split("\n")).toHaveLength(LINES);
});

for (const lines of [400, LINES]) {
  test(`changes theme and mode without losing color or place, ${lines} lines`, async ({ page }) => {
    await page.goto(`/perf/code?lines=${lines}&numbers`);
    await expect(highlighted(page)).toBeVisible({ timeout: 15_000 });
    const button = page.getByRole("button", { name: /^Theme/ });
    const code = page.locator('[data-slot="code"]');
    const scrollTop = () =>
      page.evaluate(() => [document.querySelector("pre")!.scrollTop, document.scrollingElement!.scrollTop]);
    await region(page)
      .or(page.locator("pre"))
      .first()
      .evaluate((el) => el.scrollTo(0, 16 + 22.75 * 5000));
    await settle(page);
    await expect(highlighted(page)).toBeAttached();
    const before = await scrollTop();
    // Counts the frames in which the code has no colored tokens.
    await page.evaluate(() => {
      const w = window as unknown as { __plain: number };
      w.__plain = 0;
      const check = () => {
        if (!document.querySelector('[data-slot="code-token"]')) w.__plain++;
        requestAnimationFrame(check);
      };
      check();
    });
    const color = () =>
      page.locator('[data-slot="code-token"]', { hasText: /^export/ }).first().evaluate((el) => getComputedStyle(el).color);
    await button.evaluate((el) => (el as HTMLElement).click());
    await expect(button).toHaveText("Theme: Custom");
    await expect.poll(color).toBe("rgb(160, 50, 60)");
    await expect(code).toHaveCSS("background-color", "rgb(251, 247, 239)");
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await expect.poll(color).toBe("rgb(255, 154, 146)");
    await expect(code).toHaveCSS("background-color", "rgb(31, 27, 24)");
    expect(await scrollTop()).toEqual(before);
    await button.evaluate((el) => (el as HTMLElement).click());
    await expect.poll(color).not.toBe("rgb(255, 154, 146)");
    expect(await scrollTop()).toEqual(before);
    expect(await page.evaluate(() => (window as unknown as { __plain: number }).__plain)).toBe(0);
  });
}

/** The colors of every part of the block, the copy button's hover and the focus ring included. */
async function look(page: Page) {
  const button = page.getByRole("button", { name: "Copy code" });
  await button.hover();
  const hover = await button.evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.mouse.move(0, 0);
  await page.keyboard.press("Shift");
  await page.locator("pre").focus();
  const parts = await page.locator('[data-slot="code"]').evaluate((figure) => {
    const style = (selector: string, pseudo?: string) => getComputedStyle(figure.querySelector(selector)!, pseudo);
    const pre = style("pre");
    return {
      scheme: pre.colorScheme,
      text: getComputedStyle(figure).color,
      border: getComputedStyle(figure).borderTopColor,
      tokens: [...figure.querySelectorAll('[data-slot="code-token"]')].map((el) => getComputedStyle(el).color).join(),
      title: style('[data-slot="code-title"]').color,
      badge: [style('[data-slot="badge"]').color, style('[data-slot="badge"]').borderTopColor],
      button: style("button").color,
      number: style('[data-slot="code-line"]', "::before").color,
      selection: style("pre", "::selection").backgroundColor,
      ring: pre.boxShadow,
    };
  });
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  return { ...parts, hover };
}

// 40 lines render in full, 600 only those in view.
for (const lines of [40, 600]) {
  for (const colors of ["lapis", "custom"]) {
    for (const mode of THEMES) {
      test(`mode ${mode} has the whole block's colors on either page, ${colors}, ${lines} lines`, async ({ page }) => {
        await page.setViewportSize({ width: 700, height: 800 });
        const open = async (value: string) => {
          await gotoReady(page, `/perf/code?lines=${lines}&numbers&theme=${colors}&mode=${value}`);
          await expect(highlighted(page)).toBeAttached();
          await page.addStyleTag({ content: "*, *::before { transition: none !important }" });
        };
        const setPage = (theme: string) =>
          page.evaluate((value) => {
            document.documentElement.classList.remove("light", "dark");
            document.documentElement.classList.add(value);
          }, theme);
        await open("auto");
        await setPage(mode);
        const expected = await look(page);
        expect(expected.scheme).toBe(mode);
        await open(mode);
        for (const pageMode of THEMES) {
          await setPage(pageMode);
          expect(await look(page), `on a ${pageMode} page`).toEqual(expected);
          const failures = failuresOf(await auditPage(page));
          expect(failures.length, `on a ${pageMode} page:\n${formatFailures(failures)}`).toBe(0);
        }
      });
    }
  }
}

for (const pageMode of THEMES) {
  for (const mode of THEMES) {
    test(`mode ${mode} is readable in the user's bubble on a ${pageMode} page`, async ({ page }) => {
      await gotoReady(page, "/perf/code?lines=1");
      await page.evaluate((value) => localStorage.setItem("lapis-theme", value), pageMode);
      await gotoReady(page, `/perf/code?lines=40&numbers&bubble&mode=${mode}`);
      await expect(page.locator('[data-slot="chat-message-content"] [data-slot="code"]')).toHaveCSS("color-scheme", mode);
      expect(new Set(await page.locator('[data-slot="code-token"]').evaluateAll((els) => els.map((el) => getComputedStyle(el).color))).size).toBeGreaterThan(3);
      const failures = failuresOf(await auditPage(page));
      expect(failures.length, formatFailures(failures)).toBe(0);
    });
  }
}

test("mode changes without moving the scroll position", async ({ page }) => {
  await page.goto(`/perf/code?lines=${LINES}&numbers`);
  await expect(highlighted(page)).toBeVisible({ timeout: 15_000 });
  await region(page).evaluate((el) => el.scrollTo(0, 16 + 22.75 * 5000));
  await settle(page);
  const at = () => region(page).evaluate((el) => [el.scrollTop, el.querySelectorAll('[data-slot="code-token"]').length]);
  await expect(highlighted(page)).toBeAttached();
  const before = await at();
  const button = page.getByRole("button", { name: /^Mode/ });
  for (const mode of ["light", "dark", "auto"]) {
    await button.evaluate((el) => (el as HTMLElement).click());
    await expect(button).toHaveText(`Mode: ${mode}`);
    expect(await at()).toEqual(before);
  }
});

for (const [width, scenario] of [
  [390, { slug: "markdown", scenarioId: "default" }],
  [640, { slug: "markdown", scenarioId: "default" }],
  // The bubble shrinks to fit.
  [320, { slug: "chat-message", scenarioId: "rich-content" }],
] as const) {
  test(`Markdown code in ${scenario.slug}/${scenario.scenarioId} @${width}: in the order it is seen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await gotoReady(page, previewUrl(scenario, "light"));
    const figure = page.locator('[data-slot="code"]').first();
    const button = figure.getByRole("button", { name: "Copy code" });
    await expect(button).toHaveCount(1);
    const body = figure.locator('[data-slot="code-body"]');
    const pre = figure.locator("pre");
    const [f, b, p] = await Promise.all([figure.boundingBox(), button.boundingBox(), pre.boundingBox()]);
    const buttonFirst = await button.evaluate(
      (el, text) => !!(el.compareDocumentPosition(text!) & Node.DOCUMENT_POSITION_FOLLOWING),
      await pre.elementHandle(),
    );
    if (width < 640) {
      expect(buttonFirst).toBe(true);
      expect(b!.y + b!.height).toBeLessThanOrEqual(p!.y);
      // All of the width, inside the border.
      expect(p!.width).toBeCloseTo(f!.width - 2, 0);
    } else {
      expect(buttonFirst).toBe(false);
      expect(b!.x).toBeGreaterThanOrEqual(p!.x + p!.width - 1);
      await expect(body.getByRole("button")).toHaveCount(1);
    }
    // Nothing sticks out of the figure, or of the page.
    expect(b!.x + b!.width).toBeLessThanOrEqual(f!.x + f!.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test("100,000 lines without long tasks", { tag: "@perf" }, async ({ page }, testInfo) => {
  type PerfWindow = Window & { __longTasks: { start: number; duration: number }[] };
  await page.addInitScript(() => {
    const w = window as unknown as PerfWindow;
    w.__longTasks = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__longTasks.push({ start: e.startTime, duration: e.duration });
    }).observe({ type: "longtask", buffered: true });
  });
  const summary: Record<string, unknown> = {};
  for (const mode of ["", "&wrap"]) {
    await page.goto(`/perf/code?lines=${LINES}&numbers${mode}`);
    await region(page).waitFor();
    // Mounting includes generating the file, which isn't under test. Loading the highlighter is.
    const t0 = await page.evaluate(() => performance.now());
    await expect(highlighted(page)).toBeVisible({ timeout: 15_000 });
    const highlightedAt = await page.evaluate(() => performance.now());
    await region(page).focus();
    const counts: number[] = [];
    let caughtUp = 0;
    for (const key of ["End", "Home", ...Array<string>(10).fill("PageDown"), "End"]) {
      const start = await page.evaluate(() => performance.now());
      await page.keyboard.press(key);
      await settle(page);
      counts.push(await mounted(page));
      if (key === "End" && !caughtUp) {
        await expect(highlighted(page)).toBeAttached();
        caughtUp = (await page.evaluate(() => performance.now())) - start;
      }
    }
    const tasks = await page.evaluate((t) => (window as unknown as PerfWindow).__longTasks.filter((x) => x.start >= t), t0);
    summary[mode || "unwrapped"] = {
      highlightedMs: Math.round(highlightedAt - t0),
      endHighlightedMs: Math.round(caughtUp),
      longTasks: tasks.map((t) => Math.round(t.duration)),
      maxMounted: Math.max(...counts),
    };
    expect(Math.max(...counts)).toBeLessThanOrEqual(MAX_MOUNTED);
    expect(Math.max(0, ...tasks.map((t) => t.duration)), JSON.stringify(tasks)).toBeLessThanOrEqual(LONG_TASK_MS);
  }
  console.log(`code-perf ${JSON.stringify(summary)}`);
  await testInfo.attach("perf-summary", { body: JSON.stringify(summary, null, 2), contentType: "application/json" });
});
