import lz from "lz-string";

import { expect, test, type Page } from "./fixtures";
import { gotoReady } from "./helpers";
import {
  BARS,
  LEADER_LINES,
  PIE,
  PLOT_AREA,
  SLICE,
  SURFACE,
  VALUE_LABELS,
  X_AXIS_LABELS,
  Y_AXIS,
  Y_AXIS_LABELS,
} from "./lib/chart-dom";

type Frame = NonNullable<ReturnType<Page["frame"]>>;

// The chart sizes the value axis from its labels. The labels must still fit
// after the web font replaces the fallback they were first measured in.
for (const scenario of ["line-chart/default", "area-chart/default", "bar-chart/horizontal", "bar-chart/long-names"]) {
  test(`axis labels fit when fonts load late: ${scenario}`, async ({ page }) => {
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\.woff2(\?|$)/, async (route) => {
      await released;
      await route.continue();
    });
    // A much narrower fallback on every OS: macOS' system font is as wide as Inter.
    await page.addInitScript(() => {
      document.addEventListener("readystatechange", () => {
        if (document.getElementById("narrow-fallback")) return;
        const style = document.createElement("style");
        style.id = "narrow-fallback";
        style.textContent = `svg text { font-family: "Inter Variable", serif !important }`;
        document.head.append(style);
      });
    });

    const labels = page.locator(Y_AXIS_LABELS);
    const widest = () =>
      labels.evaluateAll((all) => Math.max(...all.map((label) => label.getBoundingClientRect().width)));
    await page.goto(`/preview/${scenario}?theme=light`);
    await labels.first().waitFor();
    const fallback = await widest();

    release();
    await expect.poll(widest).toBeGreaterThan(fallback + 1);
    await expect
      .poll(() =>
        page.evaluate(
          ([surface, labels]) => {
            const left = document.querySelector(surface)!.getBoundingClientRect().left;
            return Math.min(...[...document.querySelectorAll(labels)].map((label) => label.getBoundingClientRect().left - left));
          },
          [SURFACE, Y_AXIS_LABELS] as const,
        ),
      )
      .toBeGreaterThanOrEqual(-0.5);
  });
}

test("axis labels stay beside the plot in a right-to-left page", async ({ page }) => {
  await gotoReady(page, "/preview/line-chart/default?theme=light");
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  const { labels, plot } = await page.evaluate(
    ([labels, plot]) => ({
      labels: Math.max(...[...document.querySelectorAll(labels)].map((label) => label.getBoundingClientRect().right)),
      plot: document.querySelector(plot)!.getBoundingClientRect().left,
    }),
    [Y_AXIS_LABELS, PLOT_AREA] as const,
  );
  expect(labels).toBeLessThan(plot);
});

/* ------------------------------------------------------------------ */
/* Live updates                                                         */
/* ------------------------------------------------------------------ */

// A chart whose props the test sets, run in the playground's frame.
const LIVE = `
import { useLayoutEffect, useState } from "react"
import { AreaChart, BarChart, DirectionProvider, DonutChart, LineChart } from "@ctrl-k/lapis"

const charts = { AreaChart, BarChart, DonutChart, LineChart }

export default function Live() {
  const [state, setState] = useState(null)
  useLayoutEffect(() => {
    window.update = setState
  }, [])
  const { chart, value, series, width = 460, direction = "ltr", ...props } = state ?? {}
  const Chart = charts[chart]
  const columns = chart === "DonutChart" ? { value } : { series }
  return (
    <div style={{ width }}>
      <button>Outside</button>
      <DirectionProvider direction={direction}>
        {Chart && <Chart title="Live" category="t" locale="en-US" {...columns} {...props} />}
      </DirectionProvider>
    </div>
  )
}`;

type LiveProps = { chart: string; data: object[]; [prop: string]: unknown };
declare global {
  interface Window {
    update: (props: (Omit<LiveProps, "data"> & { data: unknown }) | null) => void;
    announced: string[];
  }
}

async function openLive(page: Page, code = LIVE) {
  const share = { v: 1, kind: "playground", code, theme: "light" };
  await page.goto(`/playground#s=${lz.compressToEncodedURIComponent(JSON.stringify(share))}`);
  const iframe = await page.getByTestId("playground-iframe").elementHandle();
  const frame = (await iframe!.contentFrame())!;
  await frame.getByRole("button", { name: "Outside" }).waitFor({ timeout: 20_000 });
  await frame.evaluate(() => document.fonts.ready.then(() => undefined));
  const update = (props: LiveProps) =>
    frame.evaluate(async (next) => {
      window.update(next);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    }, props);
  return { frame, update };
}

const live = (values: number[], start = 0) => values.map((v, i) => ({ t: `t${start + i}`, v, w: v / 2 }));

const THREE = `
import { AreaChart, BarChart, LineChart } from "@ctrl-k/lapis"

const props = { data: [{ t: "a", v: 10 }, { t: "b", v: 20 }], category: "t", series: ["v"] }

export default function Three() {
  return (
    <div style={{ width: 460 }}>
      <button>Outside</button>
      <BarChart title="Bars" {...props} />
      <LineChart title="Lines" {...props} />
      <AreaChart title="Areas" {...props} />
    </div>
  )
}`;

// The first tooltip loads the monospace font for its numbers. No axis uses it,
// and measuring every axis on the page again froze pages with many charts.
test("the first tooltip leaves every chart's axis alone", async ({ page }) => {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(/jetbrains-mono.*\.woff2(\?|$)/, async (route) => {
    await released;
    await route.continue();
  });
  const { frame } = await openLive(page, THREE);
  const axes = frame.locator(Y_AXIS);
  await expect(axes).toHaveCount(3);
  const mono = () =>
    frame.evaluate(() =>
      [...document.fonts].filter((font) => font.family.includes("JetBrains")).map((font) => font.status),
    );
  expect(new Set(await mono())).toEqual(new Set(["unloaded"]));
  const before = await axes.elementHandles();

  await frame.getByRole("application", { name: "Bars" }).hover();
  await expect(frame.locator("[data-slot=chart-tooltip]")).toBeVisible();
  await expect.poll(mono).toContain("loading");
  release();
  await expect.poll(mono).toContain("loaded");
  await frame.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  for (const axis of before) expect(await axis.evaluate((node) => node.isConnected)).toBe(true);
});

/** Room left of the widest value axis label, and between the labels and the plot. */
const axisRoom = (frame: Frame) =>
  frame.evaluate(([surface, plotArea, axisLabels]) => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const labels = [...document.querySelectorAll(axisLabels)].map((label) => label.getBoundingClientRect());
    return {
      width: Math.max(...labels.map((label) => label.width)),
      outside: Math.min(...labels.map((label) => label.left)) - box(surface).left,
      inside: box(plotArea).left - Math.max(...labels.map((label) => label.right)),
    };
  }, [SURFACE, PLOT_AREA, Y_AXIS_LABELS] as const);

test.describe("live updates", () => {
  test("the axis grows and shrinks with its labels", async ({ page }) => {
    const { frame, update } = await openLive(page);
    const check = async (props: LiveProps, wide: boolean) => {
      await update(props);
      await expect.poll(async () => (await axisRoom(frame)).width > 40).toBe(wide);
      const { outside, inside } = await axisRoom(frame);
      expect(outside).toBeGreaterThanOrEqual(-1);
      expect(outside).toBeLessThan(8);
      expect(inside).toBeGreaterThan(0);
    };
    for (const chart of ["BarChart", "LineChart", "AreaChart"]) {
      const props = { chart, series: ["v"], valueFormat: { notation: "standard" } };
      for (const top of [9, 1_250_000, 9]) await check({ ...props, data: live([1, top, 3]) }, top > 9);
    }
    for (const t of ["a", "A much longer category", "b"]) {
      const data = [{ t, v: 3 }, { t: "x", v: 5 }];
      await check({ chart: "BarChart", orientation: "horizontal", series: ["v"], data }, t.length > 1);
    }
  });

  test("an open tooltip shows the row that is under the pointer after a window slides", async ({ page }) => {
    const { frame, update } = await openLive(page);
    const tooltip = frame.locator("[data-slot=chart-tooltip]");
    for (const chart of ["BarChart", "LineChart", "AreaChart", "DonutChart"]) {
      const props = { chart, series: ["v"], value: "v" };
      await update({ ...props, data: live([10, 20, 30, 40, 50]) });
      // The third of five rows is in the middle; the third slice is at the top of the ring.
      const box = (await frame.locator(chart === "DonutChart" ? PIE : PLOT_AREA).boundingBox())!;
      const x = box.x + box.width / 2;
      const y = box.y + box.height * (chart === "DonutChart" ? 0.1 : 0.5);
      await page.mouse.move(x - 2, y);
      await page.mouse.move(x, y);
      await expect(tooltip).toContainText("t2");
      await expect(tooltip).toContainText("30");
      await update({ ...props, data: live([11, 21, 31, 41, 51], 1) });
      await expect(tooltip).toContainText("t3");
      await expect(tooltip).toContainText("31");
      await expect(tooltip).toBeVisible();
      await page.mouse.move(2, 2);
    }
  });

  test("an update moves no focus and announces nothing", async ({ page }) => {
    const { frame, update } = await openLive(page);
    for (const chart of ["BarChart", "LineChart", "AreaChart", "DonutChart"]) {
      const props = { chart, series: ["v", "w"], value: "v" };
      await update({ ...props, data: [] });
      const outside = frame.getByRole("button", { name: "Outside" });
      await outside.focus();
      await frame.evaluate(() => {
        const live = "[aria-live], [role=status], [role=alert], [role=log]";
        window.announced = [];
        new MutationObserver((changes) => {
          for (const { target, addedNodes } of changes) {
            for (const node of [target, ...addedNodes]) {
              const element = node instanceof Element ? node : node.parentElement;
              if (element?.closest(live) || element?.querySelector(live)) window.announced.push(element.outerHTML);
            }
          }
        }).observe(document.querySelector("figure")!, { subtree: true, childList: true, characterData: true, attributes: true });
      });
      // Through the empty state, one row, and both sides of the marker limit.
      for (const count of [1, 5, 30, 31, 30, 0, 5]) {
        await update({ ...props, data: live(Array.from({ length: count }, (_, i) => i + 1), count) });
        if (chart === "LineChart") {
          await expect(frame.locator(`${SURFACE} [data-marker]`)).toHaveCount(count > 30 ? 0 : count * 2);
        }
      }
      await expect(outside).toBeFocused();
      expect(await frame.evaluate(() => window.announced)).toEqual([]);
    }
  });

  test("a resolved promise never paints the skeleton", async ({ page }) => {
    const { frame } = await openLive(page);
    const painted = await frame.evaluate(async () => {
      const seen = { skeleton: 0, chart: 0 };
      let watching = true;
      const watch = () => {
        if (document.querySelector("[data-slot=chart-loading]")) seen.skeleton++;
        if (document.querySelector("[data-slot=chart]")) seen.chart++;
        if (watching) requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
      for (let i = 0; i < 60; i++) {
        window.update(null);
        await new Promise((done) => setTimeout(done, 20 + (i % 17)));
        window.update({ chart: "LineChart", series: ["v"], data: Promise.resolve([{ t: "a", v: i }, { t: "b", v: 2 }]) });
        await new Promise((done) => setTimeout(done, 40));
      }
      watching = false;
      return seen;
    });
    expect(painted.chart).toBeGreaterThan(0);
    expect(painted.skeleton).toBe(0);
  });
});

/* ------------------------------------------------------------------ */
/* Long names beside horizontal bars                                    */
/* ------------------------------------------------------------------ */

/** The names from the top, whether any touches another one or leaves the chart, and the plot's share of the width. */
const sideNames = (page: Pick<Frame, "evaluate">) =>
  page.evaluate(([surface, plotArea, axisLabels]) => {
    const chart = document.querySelector(surface)!.getBoundingClientRect();
    const plot = document.querySelector(plotArea)!.getBoundingClientRect();
    const labels = [...document.querySelectorAll(axisLabels)];
    const boxes = labels.map((label) => label.getBoundingClientRect()).sort((a, b) => a.top - b.top);
    return {
      count: labels.length,
      overlap: boxes.some((box, index) => index > 0 && box.top < boxes[index - 1]!.bottom - 0.5),
      outside: boxes.some((box) => box.left < chart.left - 0.5 || box.right > plot.left || box.top < chart.top || box.bottom > chart.bottom),
      bars: plot.width / chart.width,
    };
  }, [SURFACE, PLOT_AREA, Y_AXIS_LABELS] as const);

test("long names leave room for the bars on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await gotoReady(page, "/preview/bar-chart/long-names?theme=light");
  await expect.poll(() => sideNames(page)).toMatchObject({ count: 6, overlap: false, outside: false });
  expect((await sideNames(page)).bars).toBeGreaterThan(0.4);
});

// How many lines a name gets depends on the height of the plot, which depends
// on the legend. They must settle, at any width.
test("long names fit with a legend on any side", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const { frame, update } = await openLive(page);
  const ends = ["too large", "too old", "type not allowed", "name too long", "already there", "is empty"];
  const data = ends.map((end, v) => ({ t: `Upload rejected by the server, file ${end}`, v: v + 1, w: 3 }));
  for (const legend of ["top", "bottom", "start", "end"]) {
    for (const width of [358, 576, 358]) {
      await update({ chart: "BarChart", orientation: "horizontal", series: ["v", "w"], data, legend, width });
      await expect
        .poll(async () => ({ legend, width, ...(await sideNames(frame)) }))
        .toMatchObject({ legend, width, count: 6, overlap: false, outside: false });
      const changes = await frame.evaluate(async (surface) => {
        let count = 0;
        const observer = new MutationObserver((records) => (count += records.length));
        observer.observe(document.querySelector(surface)!, { subtree: true, childList: true, characterData: true, attributes: true });
        for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame);
        observer.disconnect();
        return count;
      }, SURFACE);
      expect(changes).toBe(0);
    }
  }
  expect(errors).toEqual([]);
});

/* ------------------------------------------------------------------ */
/* Arrow keys in horizontal bars                                        */
/* ------------------------------------------------------------------ */

/** Which row the tooltip shows, the row it is beside, and how far the page has scrolled. */
const activeRow = (root: Page | Frame) =>
  root.evaluate(
    ([plotArea]) => {
      const names = [...document.querySelectorAll("[data-slot=chart-table] tbody th")].map((th) => th.textContent!);
      const tooltip = document.querySelector("[data-slot=chart-tooltip]");
      const plot = document.querySelector(plotArea)!.getBoundingClientRect();
      const box = tooltip?.getBoundingClientRect();
      const height = plot.height / names.length;
      return {
        shown: names.findIndex((name) => tooltip?.firstElementChild?.textContent === name),
        // The tooltip opens 10px from the middle of its row, below it or above.
        beside: names.flatMap((_, index) => {
          const middle = plot.top + (index + 0.5) * height;
          return box && Math.min(Math.abs(box.top - middle), Math.abs(box.bottom - middle)) < 12 ? [index] : [];
        }),
        inside: !!box && box.left >= plot.left && box.right <= window.innerWidth,
        scrolled: window.scrollY,
      };
    },
    [PLOT_AREA] as const,
  );

async function expectRow(root: Page | Frame, row: number) {
  await expect
    .poll(() => activeRow(root))
    .toEqual({ shown: row, beside: expect.arrayContaining([row]), inside: true, scrolled: 0 });
}

for (const scenario of ["horizontal", "long-names"]) {
  for (const dir of ["ltr", "rtl"]) {
    test(`arrow keys move the tooltip along horizontal bars: ${scenario}, ${dir}`, async ({ page }) => {
      await gotoReady(page, `/preview/bar-chart/${scenario}?theme=light`);
      await page.evaluate((dir) => {
        document.documentElement.dir = dir;
        document.body.style.minHeight = "3000px"; // so that the page can scroll
      }, dir);
      const last = (await page.locator("[data-slot=chart-table] tbody tr").count()) - 1;
      await page.keyboard.press("Tab");
      await expectRow(page, 0);
      for (let row = 1; row <= last; row++) {
        await page.keyboard.press("ArrowDown");
        await expectRow(page, row);
      }
      await page.keyboard.press("ArrowDown");
      await expectRow(page, last);
      await page.keyboard.press("ArrowUp");
      await expectRow(page, last - 1);
      await page.keyboard.press("ArrowRight");
      await expectRow(page, last);
      await page.keyboard.press("ArrowLeft");
      await expectRow(page, last - 1);

      await page.keyboard.press("Tab");
      await expect(page.getByRole("application")).not.toBeFocused();
    });
  }
}

test("arrow keys move the tooltip along grouped and stacked horizontal bars", async ({ page }) => {
  const { frame, update } = await openLive(page);
  const data = [
    { t: "Alpha", v: 30, w: 12 },
    { t: "Beta", v: null, w: 20 },
    { t: "Gamma", v: 8, w: 4 },
  ];
  for (const stacked of [false, true]) {
    await update({ chart: "BarChart", orientation: "horizontal", series: ["v", "w"], data, stacked, valueLabels: true, key: String(stacked) });
    await frame.getByRole("application").focus();
    await expectRow(frame, 0);
    await page.keyboard.press("ArrowDown");
    await expectRow(frame, 1);
    await page.keyboard.press("ArrowDown");
    await expectRow(frame, 2);
    await page.keyboard.press("ArrowUp");
    await expectRow(frame, 1);
    await frame.getByRole("button", { name: "Outside" }).focus();
  }
});

/* ------------------------------------------------------------------ */
/* Labels where there is little room                                    */
/* ------------------------------------------------------------------ */

type Box = { text: string; left: number; right: number; top: number; bottom: number };
const boxes = (frame: Pick<Frame, "evaluate">, selector: string) =>
  frame.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)].map((element): Box => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return { text: element.textContent, left, right, top, bottom };
      }),
    selector,
  );
/** The pairs that cover each other by more than half a pixel. */
const overlaps = (some: Box[], others = some) =>
  some.flatMap((a) =>
    others
      .filter(
        (b) =>
          (some !== others || some.indexOf(a) < some.indexOf(b)) &&
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5,
      )
      .map((b) => `${a.text} on ${b.text}`),
  );

test("value labels never overlap: a chart has all of them or none", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 800 }); // room for the widest chart
  const { frame, update } = await openLive(page);
  const data = [1240, 1380, 1610, 1470, 1820, 2050].map((v, i) => ({ t: `t${i}`, v, w: v - 40, x: v + 25 }));
  const columns = { chart: "BarChart", valueLabels: true, data };
  const cases = [
    { ...columns, series: ["v", "w"], width: 358, count: 0 },
    { ...columns, series: ["v", "w"], width: 640, count: 12 },
    { ...columns, series: ["v"], width: 358, count: 6 },
    { ...columns, series: ["v"], width: 200, count: 0 },
    { ...columns, series: ["v", "w"], stacked: true, width: 358, count: 6 },
    { ...columns, series: ["v", "w", "x"], orientation: "horizontal", width: 358, count: 18 },
    { ...columns, series: ["v", "w", "x"], orientation: "horizontal", chartClassName: "h-64", width: 358, count: 0 },
  ];
  for (const { count, ...props } of cases) {
    await update(props);
    await expect
      .poll(async () => {
        const labels = await boxes(frame, VALUE_LABELS);
        return { count: labels.length, overlaps: overlaps(labels), onBars: overlaps(labels, await boxes(frame, BARS)) };
      })
      .toEqual({ count, overlaps: [], onBars: [] });
  }
  // Whatever the values are, so that a chart with live data doesn't flicker.
  for (const values of [[10, 2000], [2000, 2000], [2000, 10]]) {
    const data = Array.from({ length: 6 }, (_, i) => ({ t: `t${i}`, v: values[0], w: values[1] }));
    await update({ ...columns, series: ["v", "w"], width: 358, data });
    await expect(frame.locator(VALUE_LABELS)).toHaveCount(0);
  }
});

test("every horizontal bar has a name", async ({ page }) => {
  const { frame, update } = await openLive(page);
  const rows = (count: number) => Array.from({ length: count }, (_, i) => ({ t: `Service with a name ${i}`, v: i + 1, w: 5 }));
  const chart = { chart: "BarChart", orientation: "horizontal" };
  for (const width of [358, 640]) {
    for (const count of [3, 6, 10, 15, 40]) {
      for (const series of [["v"], ["v", "w"]]) {
        await update({ ...chart, width, series, data: rows(count) });
        await expect
          .poll(async () => ({ width, series, ...(await sideNames(frame)) }))
          .toMatchObject({ width, series, count, overlap: false, outside: false });
      }
    }
  }
  const height = () => frame.locator("[data-slot=chart]").evaluate((plot) => plot.clientHeight);
  // The height of every other chart, until the rows need more.
  await update({ ...chart, series: ["v"], data: rows(8) });
  expect(await height()).toBe(256);
  await update({ ...chart, series: ["v"], data: rows(20) });
  expect(await height()).toBeGreaterThan(500);

  // A height from the caller stays, and still has room for a name per bar.
  await update({ ...chart, series: ["v"], data: rows(14), chartClassName: "h-64" });
  expect(await height()).toBe(256);
  await expect.poll(() => sideNames(frame)).toMatchObject({ count: 14, overlap: false, outside: false });
  // Without the room, every second or third name.
  await update({ ...chart, series: ["v"], data: rows(40), chartClassName: "h-64" });
  expect(await height()).toBe(256);
  await expect
    .poll(async () => (await boxes(frame, Y_AXIS_LABELS)).map(({ text }) => text.match(/\d+/)![0]))
    .toEqual(["0", "3", "6", "9", "12", "15", "18", "21", "24", "27", "30", "33", "36", "39"]);
  expect(await sideNames(frame)).toMatchObject({ overlap: false, outside: false });
});

test("the end of a horizontal value axis keeps its label", async ({ page }) => {
  const { frame, update } = await openLive(page);
  const formats = [
    [100, undefined],
    [48_000, { notation: "standard" }],
    [48_000, { style: "currency", currency: "CAD", currencyDisplay: "code", notation: "standard" }],
    [39_000, { style: "unit", unit: "kilometer-per-hour", notation: "standard" }],
    [600, { style: "duration", unit: "minute" }],
  ] as const;
  for (const [top, valueFormat] of formats) {
    for (const width of [200, 240, 280, 320, 358, 420]) {
      await update({
        chart: "BarChart", orientation: "horizontal", series: ["v"], width, valueFormat,
        data: [{ t: "One", v: top }, { t: "Two", v: top / 3 }],
      });
      await expect
        .poll(async () => {
          const labels = await boxes(frame, X_AXIS_LABELS);
          const [surface] = await boxes(frame, SURFACE);
          const [plot] = await boxes(frame, PLOT_AREA);
          const last = labels.at(-1)!;
          return {
            top, width, overlaps: overlaps(labels),
            atEnd: Math.abs((last.left + last.right) / 2 - plot!.right) < 1,
            cut: last.right > surface!.right + 0.5,
          };
        })
        .toEqual({ top, width, overlaps: [], atEnd: true, cut: false });
    }
  }
});

test("category labels are evenly spaced", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 800 });
  const { frame, update } = await openLive(page);
  const names = {
    days: (i: number) => `Jan ${i + 1}`,
    months: (i: number) => `${["September", "October", "November", "December"][i % 4]} ${2020 + i}`,
  };
  for (const [kind, name] of Object.entries(names)) {
    for (const chart of ["AreaChart", "LineChart", "BarChart"]) {
      for (const count of [1, 2, 7, 14, 20, 31]) {
        for (const width of [240, 358, 640]) {
          const data = Array.from({ length: count }, (_, i) => ({ t: name(i), v: 1000 + i }));
          await update({ chart, series: ["v"], width, data });
          await expect
            .poll(async () => {
              const labels = await boxes(frame, X_AXIS_LABELS);
              const [surface] = await boxes(frame, SURFACE);
              const steps = labels.slice(1).map(({ text }, i) => data.findIndex(({ t }) => t === text) - data.findIndex(({ t }) => t === labels[i]!.text));
              return {
                chart, kind, count, width,
                even: new Set(steps).size < 2,
                first: labels[0]?.text,
                overlaps: overlaps(labels),
                cut: labels.filter(({ left, right }) => left < surface!.left - 0.5 || right > surface!.right + 0.5).map(({ text }) => text),
              };
            })
            .toEqual({ chart, kind, count, width, even: true, first: name(0), overlaps: [], cut: [] });
        }
      }
    }
  }
  // All of them, where they fit: the last one has room beside the plot.
  await update({ chart: "LineChart", series: ["v"], width: 700, data: Array.from({ length: 12 }, (_, i) => ({ t: names.days(i), v: i })) });
  await expect(frame.locator(X_AXIS_LABELS)).toHaveCount(12);
});

test("only a labeled slice has a leader line", async ({ page }) => {
  const { frame, update } = await openLive(page);
  const data = [500, 300, 150, 5].map((v, i) => ({ t: `t${i}`, v }));
  for (const [legend, count] of [["bottom", 3], [false, 4]] as const) {
    await update({ chart: "DonutChart", value: "v", data, legend, width: 460 });
    await expect(frame.locator("[data-slot=chart-slice-label]")).toHaveCount(count);
    await expect(frame.locator(LEADER_LINES)).toHaveCount(count);
  }
});

/* ------------------------------------------------------------------ */
/* Width of the tooltip                                                 */
/* ------------------------------------------------------------------ */

const LONG_NAMES = {
  words: "Connection lost before the upload of the attachment finished",
  word: "ConnectionLostBeforeTheUploadOfTheAttachmentFinishedCompletely",
};

/** What is wrong with the open tooltip: parts of it off the screen, or text past its edge. */
const tooltipFaults = (frame: Frame) =>
  frame.evaluate(() => {
    const tooltip = document.querySelector("[data-slot=chart-tooltip]");
    if (!tooltip) return ["closed"];
    const box = tooltip.getBoundingClientRect();
    const faults: string[] = [];
    if (box.left < 0 || box.right > document.documentElement.clientWidth) faults.push(`off screen: ${box.left} to ${box.right}`);
    const range = document.createRange();
    range.selectNodeContents(tooltip);
    for (const text of range.getClientRects()) {
      if (text.left < box.left - 0.5 || text.right > box.right + 0.5) faults.push("cut off");
    }
    const value = [...tooltip.querySelectorAll("span")].find((span) => span.textContent === "1,240 ms");
    if (!value) faults.push("no value");
    else if (value.getBoundingClientRect().height > 20) faults.push("broken value");
    return faults;
  });

for (const [kind, name] of Object.entries(LONG_NAMES)) {
  for (const dir of ["ltr", "rtl"]) {
    test(`the tooltip of long names stays on a narrow screen: ${kind}, ${dir}`, async ({ page }) => {
      test.slow();
      const { frame, update } = await openLive(page);
      const iframe = page.getByTestId("playground-iframe");
      await frame.evaluate((dir) => (document.documentElement.dir = dir), dir);
      const valueFormat = { style: "unit", unit: "millisecond" };
      const data = [1, 2, 3].map((n) => ({ t: `${name} ${n}`, short: `t${n}`, v: 1240, w: 1240 }));
      const long = { label: name };
      const charts: LiveProps[] = [
        { chart: "BarChart", series: ["v"], data },
        { chart: "BarChart", series: [{ key: "v", ...long }, "w"], data, orientation: "horizontal" },
        { chart: "BarChart", series: ["v", "w"], data, orientation: "horizontal", legend: "start" },
        { chart: "LineChart", series: ["v"], data },
        { chart: "LineChart", series: [{ key: "v", ...long }], data, category: "short" },
        { chart: "AreaChart", series: [{ key: "v", ...long }, "w"], data, legend: "end" },
        { chart: "DonutChart", value: "v", data },
        { chart: "DonutChart", value: "v", data, legend: "start" },
      ];
      for (const screen of [320, 390, 768]) {
        await iframe.evaluate((element, width) => (element.style.cssText = `width:${width}px;min-width:0;max-width:none`), screen);
        for (const [index, props] of charts.entries()) {
          const where = `${screen}px, chart ${index}`;
          await update({ ...props, valueFormat, width: "100%", key: where });
          const donut = props.chart === "DonutChart";
          const targets = donut ? await frame.locator(SLICE).all() : [frame.locator(PLOT_AREA)];
          for (const target of targets) {
            for (const x of donut ? [0.5] : [0.05, 0.5, 0.95]) {
              // Dispatched, as another mark or the last tooltip can be over the point.
              await target.evaluate(
                (element, { x, donut }) => {
                  const box = element.getBoundingClientRect();
                  const at = { bubbles: true, clientX: box.left + box.width * x, clientY: box.top + box.height / 2 };
                  element.dispatchEvent(new MouseEvent(donut ? "mouseover" : "mousemove", at));
                },
                { x, donut },
              );
              await expect.poll(() => tooltipFaults(frame), `${where}, at ${x}`).toEqual([]);
            }
          }
          if (donut) continue;
          await frame.locator(PLOT_AREA).evaluate((element) => {
            element.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }));
          });
          await frame.getByRole("application").focus();
          await page.keyboard.press("ArrowRight");
          await expect.poll(() => tooltipFaults(frame), `${where}, keyboard`).toEqual([]);
        }
      }
    });
  }
}

/* ------------------------------------------------------------------ */
/* Long names in the legend                                             */
/* ------------------------------------------------------------------ */

/** What is wrong with the legend: parts of it outside the chart or over the plot, a lost swatch, or a page that scrolls sideways. */
const legendFaults = (frame: Frame) =>
  frame.evaluate(([plotArea, pie, axisLabels]) => {
    const faults: string[] = [];
    const page = document.documentElement;
    if (page.scrollWidth > page.clientWidth) faults.push(`page is ${page.scrollWidth}px wide`);
    const legend = document.querySelector("[data-slot=chart-legend]");
    const plot = document.querySelector(`${plotArea}, ${pie}`)?.getBoundingClientRect();
    if (!legend || !plot) return [...faults, "not drawn"];
    const chart = document.querySelector("[data-slot=chart]")!.getBoundingClientRect();
    const outside = (box: DOMRect) =>
      box.left < chart.left - 0.5 || box.right > chart.right + 0.5 || box.top < chart.top - 0.5 || box.bottom > chart.bottom + 0.5;

    const range = document.createRange();
    for (const item of legend.querySelectorAll("[data-slot=chart-legend-item]")) {
      range.selectNodeContents(item);
      if ([...range.getClientRects()].some(outside)) faults.push("outside the chart");
      const mark = item.querySelector("svg, .rounded-xs")!.getBoundingClientRect();
      const text = document.createTreeWalker(item, NodeFilter.SHOW_TEXT).nextNode()!;
      range.selectNodeContents(text);
      const line = range.getClientRects()[0]!;
      const middle = (mark.top + mark.bottom) / 2;
      if (outside(mark) || mark.width < 8) faults.push("no swatch");
      if (middle < line.top || middle > line.bottom) faults.push("swatch is not beside the first line");
      if (mark.right > line.left && mark.left < line.right) faults.push("swatch is over the name");
    }
    for (const value of legend.querySelectorAll("[data-slot=chart-legend-value]")) {
      if (value.getBoundingClientRect().height > 20) faults.push("broken value");
    }

    const box = legend.getBoundingClientRect();
    const apart = box.right <= plot.left + 1 || box.left >= plot.right - 1 || box.bottom <= plot.top + 1 || box.top >= plot.bottom - 1;
    if (!apart) faults.push("over the plot");
    const names = document.querySelectorAll(axisLabels).length;
    const horizontal = document.querySelector("[data-names=side]") !== null;
    // Names of horizontal bars take a third of the chart, and the legend may take more.
    if (plot.width < (horizontal ? 40 : 80) || plot.height < 80) faults.push(`plot is ${plot.width} by ${plot.height}`);
    if (horizontal && names !== 6) faults.push(`${names} of 6 bars have a name`);
    return faults;
  }, [PLOT_AREA, PIE, Y_AXIS_LABELS] as const);

const POSITIONS = ["top", "bottom", "start", "end"];

for (const [kind, name] of Object.entries(LONG_NAMES)) {
  for (const direction of ["ltr", "rtl"]) {
    test(`a legend of long names stays in the chart: ${kind}, ${direction}`, async ({ page }) => {
      test.slow();
      const { frame, update } = await openLive(page);
      const iframe = page.getByTestId("playground-iframe");
      await frame.evaluate((dir) => (document.documentElement.dir = dir), direction);
      const data = [1, 2, 3, 4, 5, 6].map((n) => ({ t: `t${n}`, long: `${name} ${n}`, v: 1240 * n, w: 1240, x: 620 }));
      const series = [{ key: "v", label: name }, { key: "w", label: `${name} 2` }, { key: "x", label: "Short" }];
      const charts: LiveProps[] = [
        { chart: "BarChart", series, data },
        { chart: "BarChart", series, data, orientation: "horizontal", category: "long", "data-names": "side" },
        { chart: "LineChart", series, data },
        { chart: "AreaChart", series, data, patterns: true },
        { chart: "DonutChart", value: "v", data: data.slice(0, 5), category: "long" },
      ];
      for (const screen of [320, 390, 768]) {
        await iframe.evaluate((element, width) => (element.style.cssText = `width:${width}px;min-width:0;max-width:none`), screen);
        for (const legend of POSITIONS) {
          for (const props of charts) {
            const where = `${screen}px, ${props.chart} ${props.orientation ?? ""}, ${legend}`;
            await update({ ...props, legend, direction, width: "100%", key: where });
            await expect.poll(() => legendFaults(frame), where).toEqual([]);
          }
        }
      }
    });
  }
}

// The names wrap onto more lines without any new props, and the plot must make room.
test("a legend that wraps when the chart gets narrower leaves the plot", async ({ page }) => {
  test.slow();
  const { frame, update } = await openLive(page);
  const iframe = page.getByTestId("playground-iframe");
  const data = live([1, 2, 3, 4]);
  const series = [{ key: "v", label: LONG_NAMES.words }, { key: "w", label: LONG_NAMES.word }];
  for (const props of [{ chart: "BarChart", series }, { chart: "LineChart", series }, { chart: "DonutChart", value: "v" }]) {
    for (const legend of POSITIONS) {
      const rows = props.chart === "DonutChart" ? data.map((row) => ({ ...row, t: `${LONG_NAMES.word} ${row.t}` })) : data;
      await update({ ...props, data: rows, legend, width: "100%", key: `${props.chart} ${legend}` });
      for (const screen of [768, 320, 768]) {
        await iframe.evaluate((element, width) => (element.style.cssText = `width:${width}px;min-width:0;max-width:none`), screen);
        await expect.poll(() => legendFaults(frame), `${props.chart}, ${legend}, ${screen}px`).toEqual([]);
        // Settled: the legend, the plot and the chart's height don't keep changing each other.
        const changes = await frame.evaluate(async () => {
          const frames = (count: number) =>
            new Promise<void>((done) => (count ? requestAnimationFrame(() => frames(count - 1).then(done)) : done()));
          await frames(5);
          let changes = 0;
          const observer = new MutationObserver((records) => (changes += records.length));
          observer.observe(document.querySelector("[data-slot=chart]")!, { subtree: true, childList: true, characterData: true, attributes: true });
          await frames(10);
          observer.disconnect();
          return changes;
        });
        expect(changes, `${props.chart}, ${legend}, ${screen}px`).toBe(0);
      }
    }
  }
});

test("a legend of short names takes one line, and the chart keeps its height", async ({ page }) => {
  const { frame, update } = await openLive(page);
  const heights = () =>
    frame.evaluate(() => ["chart", "chart-legend"].map((slot) => document.querySelector<HTMLElement>(`[data-slot=${slot}]`)!.offsetHeight));
  for (const orientation of ["vertical", "horizontal"]) {
    for (const legend of ["top", "bottom"]) {
      await update({ chart: "BarChart", orientation, series: ["v", "w"], data: live([1, 2, 3]), legend, width: 256 });
      await expect.poll(heights).toEqual([256, 28]);
    }
  }
});

/* ------------------------------------------------------------------ */
/* Reference lines                                                      */
/* ------------------------------------------------------------------ */

test("reference lines and their labels stay inside the plot at any width", async ({ page }) => {
  const { frame, update } = await openLive(page);
  const data = live([10, 20, 30, 40, 50]);
  const label = "Goal for the whole of next year";
  const inside = () =>
    frame.evaluate((surface) => {
      const plot = document.querySelector(surface)!.getBoundingClientRect();
      const parts = [...document.querySelectorAll("[data-slot=chart-reference-line], [data-slot=chart-reference-label]")];
      return parts.map((part) => {
        const box = part.getBoundingClientRect();
        return box.left >= plot.left - 1 && box.right <= plot.right + 1 && box.top >= plot.top - 1 && box.bottom <= plot.bottom + 1;
      });
    }, SURFACE);
  const charts = [
    { chart: "LineChart" },
    { chart: "AreaChart" },
    { chart: "BarChart", stacked: true },
    { chart: "BarChart", orientation: "horizontal", valueLabels: true },
  ];
  for (const props of charts) {
    for (const width of [240, 460]) {
      for (const line of [{ value: 0 }, { value: 90 }, { value: -30 }, { category: "t0" }, { category: "t4" }]) {
        await update({ ...props, width, series: ["v"], data, referenceLines: [{ ...line, label }] });
        await expect.poll(async () => ({ props, width, line, inside: await inside() })).toEqual({ props, width, line, inside: [true, true] });
      }
    }
  }
});

/* ------------------------------------------------------------------ */
/* Pies                                                                 */
/* ------------------------------------------------------------------ */

/** The texts a reader sees in the chart, and those of the plot that its edges cut off. */
const visibleTexts = (frame: Pick<Frame, "evaluate">) =>
  frame.evaluate((surface) => {
    const plot = document.querySelector(surface)!.getBoundingClientRect();
    const shown = (element: Element) => element.getBoundingClientRect().width > 0;
    const labels = [...document.querySelectorAll(`${surface} text`)].filter(shown);
    const legend = [...document.querySelectorAll<HTMLElement>("[data-slot=chart-legend-item]")].filter(shown);
    return {
      texts: [...labels.map((label) => label.textContent), ...legend.map((item) => item.innerText)].join("\n"),
      cut: labels
        .filter((label) => {
          const { left, right } = label.getBoundingClientRect();
          return left < plot.left - 0.5 || right > plot.right + 0.5;
        })
        .map((label) => label.textContent),
    };
  }, SURFACE);

// WCAG 1.4.10: no name or value may be lost in a narrow chart.
test("donut chart: every slice's name and value are in a label or the legend at any width", async ({ page }) => {
  const { frame, update } = await openLive(page);
  const names = ["Chrome", "Safari", "Samsung Internet", "Edge", "Opera"];
  const slices = (values: number[]) => values.map((v, i) => ({ t: names[i], v }));
  const euros = { style: "currency", currency: "EUR" } as const;
  const cases: { data: { v: number }[]; valueFormat?: Intl.NumberFormatOptions; legend?: string; variant?: string }[] = [
    { data: slices([4620, 2310, 1180, 940, 450]) },
    { data: slices([4620, 2310, 1180, 940, 12]) },
    { data: slices([1234567.5, 987654.25, 456789, 345678, 234567]), valueFormat: euros },
    { data: slices([4620, 2310, 1180, 940, 450]), legend: "end" },
    { data: slices([4620, 2310, 1180, 940, 450]), legend: "start", variant: "pie" },
  ];
  for (const props of cases) {
    for (const width of [240, 288, 343, 460]) {
      await update({ chart: "DonutChart", value: "v", width, ...props });
      const format = new Intl.NumberFormat("en-US", props.valueFormat);
      const expected = [...names, ...props.data.map((row) => format.format(row.v))];
      await expect
        .poll(async () => {
          const { texts, cut } = await visibleTexts(frame);
          return { width, cut, missing: expected.filter((text) => !texts.includes(text)) };
        })
        .toEqual({ width, cut: [], missing: [] });
    }
  }
});

// WCAG 1.4.13: the tooltip stays while the pointer is on it. Needs a real
// browser, which decides what is under the pointer.
for (const path of ["donut-chart/default", "chart/cvd-safe"]) {
  test(`${path}: the pointer can move onto the tooltip`, async ({ page }) => {
    await gotoReady(page, `/preview/${path}?theme=light`);
    const tooltip = page.locator("[data-slot=chart-tooltip]");
    const slices = page.locator(SLICE);
    /** The point of a slice that is nearest to its middle. */
    const middle = (index: number) =>
      slices.nth(index).evaluate((slice) => {
        const { left, top, right, bottom } = slice.getBoundingClientRect();
        const points: { x: number; y: number }[] = [];
        for (let x = left; x < right; x += 2) {
          for (let y = top; y < bottom; y += 2) {
            if (slice.contains(document.elementFromPoint(x, y))) points.push({ x, y });
          }
        }
        const mean = (axis: "x" | "y") => points.reduce((sum, point) => sum + point[axis], 0) / points.length;
        const [x, y] = [mean("x"), mean("y")];
        const distance = (point: { x: number; y: number }) => Math.hypot(point.x - x, point.y - y);
        return points.reduce((best, point) => (distance(point) < distance(best) ? point : best));
      });
    const names = await page.locator("[data-slot=chart-legend]").innerText().then((text) => text.match(/[A-Z][a-z]+/g)!);
    expect(names).toHaveLength(5);

    for (const [index, name] of names.entries()) {
      await page.mouse.move(2, 2);
      await expect(tooltip).toBeHidden();
      const start = await middle(index);
      await page.mouse.move(start.x, start.y);
      await expect(tooltip).toContainText(name);
      // Clicking gives the chart keyboard focus, which must not close it either.
      if (index % 2) await page.mouse.click(start.x, start.y);

      // Slowly, so that no pixel on the way is skipped, and over the whole tooltip.
      const box = (await tooltip.boundingBox())!;
      const corners = [
        [box.x + 2, box.y + 2],
        [box.x + box.width - 2, box.y + 2],
        [box.x + 2, box.y + box.height - 2],
        [box.x + box.width - 2, box.y + box.height - 2],
      ] as const;
      const near = [...corners].sort((a, b) => Math.hypot(a[0] - start.x, a[1] - start.y) - Math.hypot(b[0] - start.x, b[1] - start.y));
      for (const [x, y] of near) {
        await page.mouse.move(x, y, { steps: 40 });
        await expect(tooltip).toBeVisible();
        await expect(tooltip).toContainText(name);
      }
      await page.waitForTimeout(200);
      await expect(tooltip).toContainText(name);

      // Escape closes it, and the slice that was below it doesn't open its own.
      await page.keyboard.press("Escape");
      await page.waitForTimeout(100);
      await expect(tooltip).toBeHidden();
    }

    // Straight from one slice to the next, and then off the pie.
    for (const [index, name] of names.entries()) {
      const { x, y } = await middle(index);
      await page.mouse.move(2, 2);
      await page.mouse.move(x, y, { steps: 3 });
      await expect(tooltip).toContainText(name);
    }
    const pie = (await page.locator(PIE).boundingBox())!;
    for (let sweep = 0; sweep < 6; sweep++) {
      await page.mouse.move(pie.x + (sweep % 2 ? 0 : pie.width), pie.y + (pie.height * sweep) / 6, { steps: 5 });
    }
    await page.mouse.move(2, 2);
    await expect(tooltip).toBeHidden();
  });
}

test("a tooltip the pointer is on still closes when its slice is gone", async ({ page }) => {
  const { frame, update } = await openLive(page);
  const rows = (...values: number[]) => values.map((v, i) => ({ t: `Row ${i + 1}`, v }));
  await update({ chart: "DonutChart", value: "v", data: rows(30, 20, 40) });
  const tooltip = frame.locator("[data-slot=chart-tooltip]");
  const offset = (await page.getByTestId("playground-iframe").boundingBox())!;
  const point = await frame.locator(SLICE).nth(2).evaluate((slice) => {
    const { left, top, right, bottom } = slice.getBoundingClientRect();
    for (let y = (top + bottom) / 2; y < bottom; y += 2) {
      for (let x = left; x < right; x += 2) if (slice.contains(document.elementFromPoint(x + 6, y))) return { x: x + 6, y };
    }
    throw new Error("The slice is covered");
  });
  await page.mouse.move(offset.x + point.x, offset.y + point.y);
  await expect(tooltip).toContainText("Row 3");
  const box = (await tooltip.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 30 });
  await expect(tooltip).toBeVisible();
  await update({ chart: "DonutChart", value: "v", data: rows(30, 20) });
  await page.mouse.move(2, 2);
  await expect(tooltip).toBeHidden();
});
