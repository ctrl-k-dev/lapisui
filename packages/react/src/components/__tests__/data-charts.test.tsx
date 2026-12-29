import { DirectionProvider } from "@ctrl-k/lapis-react/components/direction-provider";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode, useState, type ReactNode } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { Bar, BarChart as RechartsBarChart, ReferenceLine } from "recharts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AreaChart } from "@ctrl-k/lapis-react/components/area-chart";
import { BarChart } from "@ctrl-k/lapis-react/components/bar-chart";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@ctrl-k/lapis-react/components/chart";
import { DonutChart } from "@ctrl-k/lapis-react/components/donut-chart";
import { LineChart } from "@ctrl-k/lapis-react/components/line-chart";

import { expectNoAxeViolations } from "./axe";

type Row = { month: string; new: number; returning: number | null; note?: string };
const rows: Row[] = [
  { month: "Jan", new: 1240, returning: 860 },
  { month: "Feb", new: 1380, returning: null },
  { month: "Mar", new: 1610, returning: 1050 },
];
const browsers = [
  { browser: "Chrome", visitors: 4620 },
  { browser: "Safari", visitors: 2310 },
  { browser: "Firefox", visitors: 1180 },
];

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((...settle) => ([resolve, reject] = settle));
  return { promise, resolve, reject };
}

const css = (root: Element) => root.querySelector("style")?.innerHTML ?? "";
const marks = (root: Element, selector: string) => [...root.querySelectorAll(selector)];
const legend = (root: Element) => root.querySelector<HTMLElement>(".recharts-legend-wrapper");
const ticks = (root: Element, axis: "x" | "y") =>
  marks(root, `.recharts-${axis}Axis-tick-labels .recharts-cartesian-axis-tick-value`).map((t) => t.textContent);

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  // jsdom has no layout. Recharts draws nothing in a box without a size, and
  // measures its ticks and legend.
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const [width, height] = this.closest(".recharts-legend-wrapper")
      ? [100, 24]
      : this instanceof SVGElement || this.id === "recharts_measurement_span"
        ? [(this.textContent?.length ?? 0) * 7, 14]
        : [600, 300];
    return { width, height, top: 0, left: 0, right: width, bottom: height, x: 0, y: 0, toJSON() {} } as DOMRect;
  });
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const charts: [string, string, (props: Record<string, unknown>) => ReactNode][] = [
  ["BarChart", "bar-chart", (p) => <BarChart data={rows} category="month" series={["new", "returning"]} {...p} />],
  ["LineChart", "line-chart", (p) => <LineChart data={rows} category="month" series={["new", "returning"]} {...p} />],
  ["AreaChart", "area-chart", (p) => <AreaChart data={rows} category="month" series={["new", "returning"]} {...p} />],
  ["DonutChart", "donut-chart", (p) => <DonutChart data={browsers} category="browser" value="visitors" {...p} />],
];

describe.each(charts)("%s", (name, slot, chart) => {
  const data = name === "DonutChart" ? browsers : rows;

  it("is a figure named by its title and described by its description", () => {
    render(chart({ title: "Sales", description: "Up and to the right", className: "max-w-xl", id: "sales" }));
    const figure = screen.getByRole("figure", { name: "Sales" });
    expect(figure).toHaveAccessibleDescription("Up and to the right");
    expect(figure).toHaveAttribute("data-slot", slot);
    expect(figure).toHaveAttribute("id", "sales");
    expect(figure).toHaveClass("max-w-xl");
    // The focusable plot carries the name too.
    expect(within(figure).getByRole("application", { name: "Sales" })).toBeInTheDocument();
    expect(warn).not.toHaveBeenCalled();
  });

  it("takes aria-label or aria-labelledby, and warns without a name", () => {
    const { rerender } = render(chart({ "aria-label": "Sales" }));
    expect(screen.getByRole("figure", { name: "Sales" })).toBeInTheDocument();
    rerender(
      <>
        <h2 id="card">Card title</h2>
        {chart({ "aria-labelledby": "card" })}
      </>
    );
    expect(screen.getByRole("figure", { name: "Card title" })).toBeInTheDocument();
    expect(warn).not.toHaveBeenCalled();
    rerender(chart({}));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(`${name}: a chart needs a name`));
  });

  it("shows a skeleton at the plot's size until the promise resolves", async () => {
    const { promise, resolve } = deferred<unknown[]>();
    const { container } = render(chart({ title: "Sales", data: promise, chartClassName: "h-40" }));
    expect(screen.getByRole("status")).toHaveTextContent("Loading chart");
    expect(screen.getByRole("status")).toHaveClass("h-40", "w-full");
    expect(container.querySelector("[data-slot=skeleton]")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByRole("figure")).not.toHaveAttribute("aria-busy");
    await act(async () => resolve(data));
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("shows the empty message for no rows, passed or resolved", async () => {
    const { rerender, container } = render(chart({ title: "Sales", data: [] }));
    expect(screen.getByText("No data")).toBeInTheDocument();
    rerender(chart({ title: "Sales", key: "promise", data: Promise.resolve([]) }));
    expect(await screen.findByText("No data")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=chart]")).toBeNull();
  });

  it("shows the skeleton for undefined, before and after rows", () => {
    const { container, rerender } = render(chart({ title: "Sales", data: undefined }));
    const state = () => container.querySelector("figure")!.dataset.state;
    expect(state()).toBe("loading");
    rerender(chart({ title: "Sales" }));
    expect(state()).toBe("ready");
    rerender(chart({ title: "Sales", data: undefined }));
    expect(state()).toBe("loading");
    expect(container.querySelector("table")).toBeNull();
  });

  it("shows an error, and a retry that keeps focus in the chart through the next promise", async () => {
    const onRetry = vi.fn();
    const { rerender } = render(chart({ title: "Sales", onRetry, data: Promise.reject(new Error("500")) }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the data");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledExactlyOnceWith();
    const { promise, resolve } = deferred<unknown[]>();
    rerender(chart({ title: "Sales", onRetry, data: promise }));
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    await act(async () => resolve(data));
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("figure")).toHaveFocus();
  });

  it("has no retry button without onRetry", async () => {
    render(chart({ title: "Sales", data: Promise.reject(new Error("500")) }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each(["array", "promise"])("keeps the last rows of the last %s while a new promise is pending or fails", async (from) => {
    const { container, rerender } = render(chart({ title: "Sales", data: from === "array" ? data : Promise.resolve(data) }));
    await act(async () => {});
    const { promise, reject } = deferred<unknown[]>();
    const onRetry = vi.fn();
    rerender(chart({ title: "Sales", onRetry, data: promise }));
    const figure = screen.getByRole("figure");
    expect(figure).toHaveAttribute("aria-busy", "true");
    expect(within(figure).getAllByRole("row")).toHaveLength(4);
    expect(screen.queryByRole("status")).toBeNull();
    await act(async () => reject(new Error("500")));
    expect(figure).not.toHaveAttribute("aria-busy");
    expect(container.querySelector("[data-slot=chart]")).toBeInTheDocument();
    expect(within(figure).getAllByRole("row")).toHaveLength(4);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load the data");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
    rerender(chart({ title: "Sales", onRetry, data: Promise.resolve(data.slice(1)) }));
    await act(async () => {});
    expect(screen.queryByRole("alert")).toBeNull();
    expect(within(figure).getAllByRole("row")).toHaveLength(3);
    expect(figure).toHaveFocus();
  });

  it("ignores a promise that was replaced, whichever settles first", async () => {
    const [first, second, third] = [deferred<unknown[]>(), deferred<unknown[]>(), deferred<unknown[]>()];
    const { rerender } = render(chart({ title: "Sales", data: first.promise }));
    rerender(chart({ title: "Sales", data: second.promise }));
    await act(async () => second.resolve(data.slice(1)));
    expect(screen.getAllByRole("row")).toHaveLength(3);
    await act(async () => first.resolve(data));
    expect(screen.getAllByRole("row")).toHaveLength(3);

    // An array replaces a promise too.
    rerender(chart({ title: "Sales", data: third.promise }));
    rerender(chart({ title: "Sales", data }));
    await act(async () => third.reject(new Error("late")));
    expect(screen.getAllByRole("row")).toHaveLength(4);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("subscribes once, without chaining, and does nothing after unmount", async () => {
    // As a promise from a Server Component: `then` returns nothing.
    const then = vi.fn();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    // oxlint-disable-next-line unicorn/no-thenable
    const thenable = { then };
    const { rerender, unmount } = render(chart({ title: "Sales", data: thenable }));
    rerender(chart({ title: "Sales", data: thenable }));
    expect(then).toHaveBeenCalledOnce();
    act(() => then.mock.calls[0]![0](data));
    expect(screen.getByRole("table")).toBeInTheDocument();
    unmount();
    then.mock.calls[0]![1](new Error("late"));
    expect(error).not.toHaveBeenCalled();
  });

  it("takes a thenable that answers at once, as a resolved Server Component promise does", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    // oxlint-disable-next-line unicorn/no-thenable
    const thenable = { then: (ok: (rows: unknown[]) => void) => ok(data) };
    render(<StrictMode>{chart({ title: "Sales", data: thenable })}</StrictMode>);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(error).not.toHaveBeenCalled();
  });

  it("redraws for a new array, not for one changed in place", () => {
    const live = [...data];
    const { rerender } = render(chart({ title: "Sales", data: live }));
    const tableRows = () => screen.getAllByRole("row").length;
    const marked = () => marks(document.body, ".recharts-bar-rectangle, .recharts-line-dot, .recharts-line-dots > *, .recharts-pie-sector").length;
    const before = marked();
    live.push(live[0]!);
    rerender(chart({ title: "Sales", data: live }));
    expect(marked()).toBe(before);
    rerender(chart({ title: "Sales", data: [...live] }));
    expect(tableRows()).toBe(5);
    rerender(chart({ title: "Sales", data: [] }));
    expect(screen.getByText("No data")).toBeInTheDocument();
    rerender(chart({ title: "Sales", data }));
    expect(tableRows()).toBe(4);
  });

  it("translates its texts", async () => {
    const labels = { loading: "Laden", empty: "Leer", error: "Fehler", retry: "Nochmal" };
    const { rerender } = render(chart({ title: "T", labels, data: new Promise(() => {}) }));
    expect(screen.getByRole("status")).toHaveTextContent("Laden");
    rerender(chart({ title: "T", labels, onRetry() {}, data: Promise.reject(new Error("500")) }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Fehler");
    expect(screen.getByRole("button", { name: "Nochmal" })).toBeInTheDocument();
    rerender(chart({ title: "T", labels, data: [] }));
    expect(screen.getByText("Leer")).toBeInTheDocument();
  });

  it.each([
    ["top", "ltr", "top"],
    ["bottom", "ltr", "bottom"],
    ["start", "ltr", "left"],
    ["end", "ltr", "right"],
    ["start", "rtl", "right"],
    ["end", "rtl", "left"],
  ] as const)("puts the %s legend in %s at the %s", (position, direction, side) => {
    const { container } = render(
      <DirectionProvider direction={direction}>{chart({ title: "T", legend: position })}</DirectionProvider>
    );
    const wrapper = legend(container)!;
    const list = wrapper.firstElementChild!;
    const beside = position === "start" || position === "end";
    expect(list.classList.contains("flex-col")).toBe(beside);
    expect(list.classList.contains("flex-wrap")).toBe(!beside);
    expect(list.classList.contains(position === "start" ? "pe-4" : "ps-4")).toBe(beside);
    expect(wrapper.style[side]).not.toBe("");
    if (beside) expect(wrapper.style[side === "left" ? "right" : "left"]).toBe("");
  });

  it("has a legend at the bottom by default, and none when false", () => {
    const { container, rerender } = render(chart({ title: "T" }));
    expect(legend(container)?.style.bottom).not.toBe("");
    rerender(chart({ title: "T", legend: false }));
    expect(legend(container)).toBeNull();
  });

  it("caps the table at 100 rows and says so", () => {
    const many = Array.from({ length: 120 }, (_, i) => ({ month: `m${i}`, browser: `b${i}`, new: i, returning: 1, visitors: i }));
    const { rerender } = render(chart({ title: "T", data: many }));
    // Role queries over 1,000 cells take seconds in jsdom.
    const table = document.querySelector("table")!;
    expect(table.rows).toHaveLength(101);
    expect(within(table).getByText("First 100 of 120 rows")).toBeInTheDocument();
    expect(table.parentElement).toHaveClass("sr-only");
    rerender(chart({ title: "T", data: many, labels: { truncated: (a: number, b: number) => `${a}/${b}` } }));
    expect(screen.getByText("100/120")).toBeInTheDocument();
  });

  it("renders on the server and hydrates cleanly", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const element = chart({ title: "Sales", patterns: name === "LineChart" ? undefined : true });
    const html = renderToString(element);
    expect(html).toContain("<table");
    const host = document.body.appendChild(document.createElement("div"));
    host.innerHTML = html;
    const root = await act(async () => hydrateRoot(host, element));
    expect(error).not.toHaveBeenCalled();
    act(() => root.unmount());
    host.remove();
  });

  it("has no axe violations, drawn or not", async () => {
    const { container, rerender } = render(chart({ title: "Sales", description: "D" }));
    await expectNoAxeViolations(container);
    const rejected = () => Promise.reject(new Error("500"));
    // The failed refresh first: the others get a new chart, without last rows.
    for (const [key, next] of [[undefined, rejected], ["a", () => new Promise(() => {})], ["b", rejected], ["c", () => []]] as const) {
      rerender(chart({ title: "Sales", description: "D", onRetry() {}, key, data: next() }));
      await act(async () => {});
      await expectNoAxeViolations(container);
    }
  });
});

// `categoryFormat` runs for every row of the table and every tick, so its calls
// count the work of a redraw, and none means the chart was skipped.
describe.each(charts)("redraws of %s", (name, _slot, chart) => {
  const donut = name === "DonutChart";
  const data = donut ? browsers : rows;
  const categoryFormat = vi.fn(String);
  const props = () => ({ title: "Sales", data, categoryFormat, legend: "start" });
  const redraws = (update: () => void) => {
    categoryFormat.mockClear();
    update();
    return categoryFormat.mock.calls.length > 0;
  };

  it("skips a render with equal props, also when they are written inline", () => {
    const inline = () =>
      chart({
        ...props(),
        ...(!donut && { series: ["new", { key: "returning", label: "Back", tone: 3 }] }),
        valueFormat: { style: "currency", currency: "USD" },
        locale: ["en-US", "de"],
        labels: { empty: "Nothing" },
        style: { maxWidth: 500 },
      });
    const { rerender } = render(chart(props()));
    expect(redraws(() => rerender(chart(props())))).toBe(false);
    expect(redraws(() => rerender(inline()))).toBe(true);
    expect(redraws(() => rerender(inline()))).toBe(false);
  });

  it("redraws for changed options, a new array and a new function", () => {
    const { container, rerender } = render(chart(props()));
    const update = (next: object) => redraws(() => rerender(chart({ ...props(), ...next })));
    expect(update({ valueFormat: { style: "percent" } })).toBe(true);
    expect(update({ valueFormat: { style: "percent", minimumFractionDigits: 1 } })).toBe(true);
    expect(update({ style: { maxWidth: 400 } })).toBe(true);
    expect(container.querySelector("figure")).toHaveStyle({ maxWidth: "400px" });
    expect(update({ data: [...data] })).toBe(true);
    // Each function closes over another unit.
    for (const unit of ["ms", "s"]) {
      expect(update({ valueFormat: (n: number) => `${n} ${unit}` })).toBe(true);
      expect(container.querySelector("td")).toHaveTextContent(new RegExp(`^\\d+ ${unit}$`));
    }
    const suffix = (text: string) => chart({ ...props(), categoryFormat: (c: string) => c + text });
    rerender(suffix("?"));
    rerender(suffix("!"));
    expect(container.querySelector("tbody th")).toHaveTextContent(/!$/);
  });

  it("does not redraw for an inline onRetry, but calls the latest one", async () => {
    const { rerender } = render(chart({ ...props(), onRetry() {} }));
    expect(redraws(() => rerender(chart({ ...props(), onRetry() {} })))).toBe(false);
    const rejected = Promise.reject(new Error("500"));
    const [first, second] = [vi.fn(), vi.fn()];
    rerender(chart({ ...props(), data: rejected, onRetry: () => first() }));
    await screen.findByRole("alert");
    expect(redraws(() => rerender(chart({ ...props(), data: rejected, onRetry: () => second() })))).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
    rerender(chart({ ...props(), data: rejected }));
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("still draws a promise's answer and a new direction", async () => {
    const { promise, resolve } = deferred<unknown[]>();
    const element = (direction: "ltr" | "rtl") => (
      <DirectionProvider direction={direction}>{chart({ ...props(), data: promise })}</DirectionProvider>
    );
    const { container, rerender } = render(element("ltr"));
    rerender(element("ltr"));
    await act(async () => resolve(data));
    expect(screen.getAllByRole("row")).toHaveLength(4);
    expect(legend(container)!.style.left).not.toBe("");
    rerender(element("rtl"));
    expect(legend(container)!.style.left).toBe("");
    expect(legend(container)!.style.right).not.toBe("");
  });

  it("moves to a new ref", () => {
    const [first, second] = [{ current: null }, { current: null }];
    const { rerender } = render(chart({ ...props(), ref: first }));
    expect(first.current).toBe(screen.getByRole("figure"));
    rerender(chart({ ...props(), ref: second }));
    expect(first.current).toBeNull();
    expect(second.current).toBe(screen.getByRole("figure"));
  });
});

describe("series charts", () => {
  it.each(charts.slice(0, 3))("%s redraws for a changed label, tone or child", (_name, _slot, chart) => {
    const { container, rerender } = render(chart({ title: "T", series: [{ key: "new", label: "A", tone: 1 }] }));
    rerender(chart({ title: "T", series: [{ key: "new", label: "B", tone: 1 }] }));
    expect(screen.getAllByRole("columnheader")[1]).toHaveTextContent("B");
    rerender(chart({ title: "T", series: [{ key: "new", label: "B", tone: 2 }] }));
    expect(css(container)).toContain("--color-s0: var(--chart-2);");
    for (const goal of ["Goal 1", "Goal 2"]) {
      rerender(chart({ title: "T", series: ["new"], children: <ReferenceLine y={1500} label={goal} /> }));
      expect(screen.getByText(goal)).toBeInTheDocument();
    }
  });

  it("writes the table with formatted values and blank gaps", () => {
    render(
      <BarChart
        title="T"
        data={rows}
        category="month"
        series={["new", { key: "returning", label: "Came back" }]}
        valueFormat={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
        categoryFormat={(m) => m.toUpperCase()}
        locale="en-US"
      />
    );
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Month", "New", "Came back"]);
    expect(screen.getAllByRole("row").slice(1).map((r) => r.textContent)).toEqual(["JAN$1,240$860", "FEB$1,380", "MAR$1,610$1,050"]);
  });

  it("formats the axes: compact by default, as given by a function", () => {
    const props = { title: "T", data: rows, category: "month", series: ["new"], locale: "en-US" } as const;
    const { container, rerender } = render(<BarChart {...props} categoryFormat={(m) => `${m}!`} />);
    expect(ticks(container, "x")).toEqual(["Jan!", "Feb!", "Mar!"]);
    expect(ticks(container, "y")).toContain("1.5K");
    rerender(<BarChart {...props} valueFormat={(n) => `${n} ms`} />);
    expect(ticks(container, "y")).toContain("1500 ms");
  });

  it("hides the legend for one series", () => {
    const { container } = render(<BarChart title="T" data={rows} category="month" series={["new"]} />);
    expect(legend(container)).toBeNull();
  });

  it("keeps a pinned color when a series before it goes away", () => {
    const series = [{ key: "new", tone: 1 }, { key: "returning", tone: 2 }] as const;
    const { container, rerender } = render(<BarChart title="T" data={rows} category="month" series={series} />);
    expect(css(container)).toContain("--color-s1: var(--chart-2);");
    rerender(<BarChart title="T" data={rows} category="month" series={series.slice(1)} />);
    expect(css(container)).toContain("--color-s0: var(--chart-2);");
  });

  it("mutes series past the fifth and warns", () => {
    const data = [{ x: "a", a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 }];
    const { container } = render(<LineChart title="T" data={data} category="x" series={["a", "b", "c", "d", "e", "f"]} />);
    expect(css(container)).toContain("--color-s4: var(--chart-5);");
    expect(css(container)).toContain("--color-s5: var(--muted-foreground);");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("6 series, but only 5"));
  });

  it("warns about a column of numeric strings", () => {
    const data = [{ x: "a", v: "1.5" as unknown as number }];
    render(<LineChart title="T" data={data} category="x" series={["v"]} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"v" has no numbers'));
  });

  it("keeps data and column names out of the style element, and out of the marks", () => {
    const evil = "}</style><img src=x onerror=alert(1)>";
    const data = [
      { [evil]: evil, "p95 (ms).api": 5, fill: "red", width: 999, style: "color:red" },
      { [evil]: "b", "p95 (ms).api": 7, fill: "red", width: 999, style: "color:red" },
    ] as unknown as { [evil]: string; "p95 (ms).api": number }[];
    const { container } = render(
      <>
        <BarChart title="T" data={data} category={evil} series={["p95 (ms).api"]} />
        <DonutChart title="T" data={data} category={evil} value="p95 (ms).api" />
      </>
    );
    const styles = marks(container, "style").map((s) => s.innerHTML);
    expect(styles).toHaveLength(2);
    for (const style of styles) {
      expect(style).not.toMatch(/img|p95|<|red/);
      for (const [, key] of style.matchAll(/--color-([^:]+):/g)) expect(key).toMatch(/^s\d$/);
    }
    expect(container.querySelector("img")).toBeNull();
    const bars = marks(container, ".recharts-bar-rectangle path");
    expect(bars).toHaveLength(2);
    expect(bars[0]).toHaveAttribute("fill", "var(--color-s0)");
    expect(Number(bars[0]!.getAttribute("width"))).toBeLessThanOrEqual(24);
    expect(screen.getAllByText("P95 (ms).api").length).toBeGreaterThan(0);
  });

  it.each([
    ["LineChart", ".recharts-line-curve", <LineChart key="l" title="T" data={rows} category="month" series={["returning"]} curve="linear" />],
    ["AreaChart", ".recharts-area-curve", <AreaChart key="a" title="T" data={rows} category="month" series={["returning"]} curve="linear" />],
  ])("%s leaves a gap for null", (_name, curve, element) => {
    const { container } = render(element);
    const d = container.querySelector(curve)!.getAttribute("d")!;
    // Two separate points, no line through a zero.
    expect(d.match(/M/g)).toHaveLength(2);
  });

  it("draws children in the chart, positioned by category", () => {
    const { container } = render(
      <BarChart title="T" data={rows} category="month" series={["new"]}>
        <ReferenceLine y={1500} label="Goal" />
        <ReferenceLine x="Feb" />
      </BarChart>
    );
    expect(marks(container, ".recharts-reference-line-line")).toHaveLength(2);
    expect(screen.getByText("Goal")).toBeInTheDocument();
  });

  it("shows the hovered row in the tooltip, also when categories repeat", () => {
    const data = [
      { year: 2024, v: 1500 },
      { year: 2024, v: 2500 },
    ];
    const { container } = render(
      <LineChart title="T" data={data} category="year" series={["v"]} valueFormat={(n) => `${n} ms`} categoryFormat={(y) => `FY${y}`} />
    );
    const surface = screen.getByRole("application");
    act(() => surface.focus());
    fireEvent.keyDown(surface, { key: "ArrowRight" });
    const tooltip = container.querySelector(".recharts-tooltip-wrapper")!;
    expect(tooltip).toHaveTextContent("FY2024");
    expect(tooltip).toHaveTextContent("2500 ms");
    expect(tooltip).toHaveTextContent("V");
  });
});

describe("Chart parts", () => {
  it("keeps the composed legend and tooltip as they were unless asked", () => {
    const composed = (legendProps = {}, tooltipProps = {}) => (
      <ChartContainer config={{ new: { label: "New", color: "var(--chart-1)" } }}>
        <RechartsBarChart data={rows}>
          <ChartTooltip defaultIndex={0} content={<ChartTooltipContent {...tooltipProps} />} />
          <ChartLegend content={<ChartLegendContent {...legendProps} />} />
          <Bar dataKey="new" isAnimationActive={false} />
        </RechartsBarChart>
      </ChartContainer>
    );
    const { container, rerender } = render(composed());
    const list = () => legend(container)!.firstElementChild!;
    const tooltip = () => container.querySelector(".recharts-tooltip-wrapper")!;
    expect(list().className).toBe("flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-3");
    expect(tooltip()).toHaveTextContent((1240).toLocaleString());
    expect(tooltip().querySelector(".justify-between")!.className).toBe("flex flex-1 justify-between leading-none items-center");
    rerender(composed({ orientation: "vertical" }, { valueFormatter: (n: number) => `${n} ms` }));
    expect(list().className).toBe("flex flex-col items-start gap-2");
    expect(tooltip()).toHaveTextContent("1240 ms");
    // Only a bar, line or area chart: its tooltip follows the pointer.
    fireEvent(container.querySelector(".recharts-surface")!, new Event("pointerover", { bubbles: true }));
    expect(tooltip()).toHaveStyle({ pointerEvents: "none" });
  });
});

describe("BarChart", () => {
  it("draws only the grid lines across the values", () => {
    const props = { title: "T", data: rows, category: "month", series: ["new"] } as const;
    const { container, rerender } = render(<BarChart {...props} />);
    expect(container.querySelector(".recharts-cartesian-grid-horizontal")).toBeInTheDocument();
    expect(container.querySelector(".recharts-cartesian-grid-vertical")).toBeNull();
    rerender(<BarChart {...props} orientation="horizontal" />);
    expect(container.querySelector(".recharts-cartesian-grid-horizontal")).toBeNull();
    expect(container.querySelector(".recharts-cartesian-grid-vertical")).toBeInTheDocument();
    expect(ticks(container, "y")).toEqual(["Jan", "Feb", "Mar"]);
  });

  it("labels every bar, or the total of every stack", () => {
    const props = { title: "T", data: rows, category: "month", series: ["new", "returning"], valueLabels: true, locale: "en-US" } as const;
    const text = (root: Element) => marks(root, ".recharts-label-list text").map((t) => t.textContent);
    const { container, rerender } = render(<BarChart {...props} />);
    expect(text(container)).toEqual(["1,240", "1,380", "1,610", "860", "1,050"]);
    rerender(<BarChart {...props} stacked />);
    expect(text(container)).toEqual(["2,100", "1,380", "2,660"]);
    // The bar that carries the totals is neither a series nor a tooltip row.
    expect(legend(container)).toHaveTextContent(/^NewReturning$/);
    rerender(<BarChart {...props} data={[{ month: "Jan", new: 0, returning: null }]} />);
    expect(text(container)).toEqual(["0"]);
  });

  it("leaves room past horizontal bars for their labels", () => {
    const { container } = render(
      <BarChart title="T" data={rows} category="month" series={["new"]} orientation="horizontal" valueLabels valueFormat={(n) => `${n} milliseconds`} />
    );
    const plotEnd = Math.max(...marks(container, ".recharts-cartesian-grid-vertical line").map((l) => Number(l.getAttribute("x1"))));
    expect(600 - plotEnd).toBeGreaterThan("1240 milliseconds".length * 6);
  });

  it("fills with patterns", () => {
    const { container } = render(<BarChart title="T" data={rows} category="month" series={["new"]} patterns />);
    expect(container.querySelector(".recharts-bar-rectangle path")).toHaveAttribute("fill", "var(--pattern-s0)");
  });
});

describe("LineChart", () => {
  const long = Array.from({ length: 31 }, (_, i) => ({ x: i, a: i, b: 31 - i }));

  it("tells lines apart by dash and marker, and shows the marker in the legend", () => {
    const { container } = render(<LineChart title="T" data={rows} category="month" series={["new", "returning"]} />);
    expect(marks(container, ".recharts-line-curve").map((l) => l.getAttribute("stroke-dasharray"))).toEqual([null, "6 3"]);
    expect(marks(container, "[data-marker=circle]")).toHaveLength(3);
    expect(marks(container, "[data-marker=square]")).toHaveLength(2);
    expect(legend(container)!.querySelector("circle")).toBeInTheDocument();
  });

  it("drops markers past 30 points, and shows the dash in the legend instead", () => {
    const { container, rerender } = render(<LineChart title="T" data={long} category="x" series={["a", "b"]} />);
    expect(marks(container, "[data-marker]")).toHaveLength(0);
    expect(marks(legend(container)!, "line").map((l) => l.getAttribute("stroke-dasharray"))).toEqual([null, "6 3"]);
    rerender(<LineChart title="T" data={long} category="x" series={["a", "b"]} markers />);
    expect(marks(container, "[data-marker]")).toHaveLength(62);
    rerender(<LineChart title="T" data={rows} category="month" series={["new"]} markers={false} />);
    expect(marks(container, "[data-marker]")).toHaveLength(0);
  });
});

describe("AreaChart", () => {
  it("shows patterns in the legend, and a point for a single row", () => {
    const { container, rerender } = render(<AreaChart title="T" data={rows} category="month" series={["new", "returning"]} patterns />);
    expect(marks(legend(container)!, "rect").map((r) => r.getAttribute("fill"))).toEqual(["var(--pattern-s0)", "var(--pattern-s1)"]);
    rerender(<AreaChart title="T" data={rows.slice(0, 1)} category="month" series={["new"]} />);
    expect(marks(container, "[data-marker]")).toHaveLength(1);
  });

  it("stacks unless told not to", () => {
    const max = (root: Element) => ticks(root, "y").at(-1);
    const props = { title: "T", data: rows, category: "month", series: ["new", "returning"], locale: "en-US" } as const;
    const { container, rerender } = render(<AreaChart {...props} />);
    expect(max(container)).toBe("5K");
    rerender(<AreaChart {...props} stacked={false} />);
    expect(max(container)).toBe("2.5K");
  });
});

describe("DonutChart", () => {
  const labels = (root: Element) => marks(root, "[data-slot=chart-slice-label]").map((t) => t.textContent);
  const total = (root: Element) => root.querySelector("[data-slot=chart-total]")?.textContent;

  it("labels slices and shows the total", () => {
    const { container, rerender } = render(<DonutChart title="T" data={browsers} category="browser" value="visitors" locale="en-US" />);
    expect(labels(container)).toEqual(["Chrome4,620", "Safari2,310", "Firefox1,180"]);
    expect(total(container)).toBe("8,110Visitors");
    rerender(<DonutChart title="T" data={browsers} category="browser" value="visitors" locale="en-US" total="All" sliceLabels={false} />);
    expect(total(container)).toBe("8,110All");
    expect(labels(container)).toEqual([]);
    rerender(<DonutChart title="T" data={browsers} category="browser" value="visitors" total={false} />);
    expect(total(container)).toBeUndefined();
    rerender(<DonutChart title="T" data={browsers} category="browser" value="visitors" variant="pie" />);
    expect(total(container)).toBeUndefined();
  });

  it("folds the tail into a muted Other, but keeps every row in the table", () => {
    const data = [9, 1, 8, 7, 2, 6].map((v, i) => ({ name: `n${i}`, v }));
    const { container } = render(<DonutChart title="T" data={data} category="name" value="v" labels={{ other: "Rest" }} />);
    expect(labels(container)).toEqual(["n09", "n28", "n37", "n56", "Rest3"]);
    expect(css(container)).toContain("--color-s4: var(--muted-foreground);");
    expect(screen.getAllByRole("row")).toHaveLength(7);
  });

  it("keeps each slice's color and texture when another drops to zero", () => {
    const { container, rerender } = render(<DonutChart title="T" data={browsers} category="browser" value="visitors" patterns />);
    const fills = () => marks(container, ".recharts-pie-sector path").map((path) => path.getAttribute("fill"));
    const texture = () => container.querySelector("pattern[id$=s2]")!.getAttribute("data-pattern");
    expect(fills()).toEqual(["var(--pattern-s0)", "var(--pattern-s1)", "var(--pattern-s2)"]);
    const before = texture();
    rerender(<DonutChart title="T" data={browsers.map((row, i) => (i === 1 ? { ...row, visitors: 0 } : row))} category="browser" value="visitors" patterns />);
    expect(fills()).toEqual(["var(--pattern-s0)", "var(--pattern-s2)"]);
    expect(css(container)).toContain("--color-s2: var(--chart-3);");
    expect(texture()).toBe(before);
  });

  it("puts the values without a label in the legend", () => {
    const data = [{ n: "a", v: 95 }, { n: "b", v: 104 }, { n: "c", v: 1 }];
    const { container, rerender } = render(<DonutChart title="T" data={data} category="n" value="v" />);
    // Too thin for a label.
    expect(labels(container)).toEqual(["a95", "b104"]);
    expect(legend(container)).toHaveTextContent(/^abc1$/);
    // Values too long for the sides of the pie.
    const long = (v: number) => `${v} ${"x".repeat(50)}`;
    rerender(<DonutChart title="T" data={data} category="n" value="v" valueFormat={long} />);
    expect(labels(container)).toEqual([]);
    expect(legend(container)).toHaveTextContent(`a${long(95)}b${long(104)}c${long(1)}`);
    // Without a legend, labels are all there is.
    rerender(<DonutChart title="T" data={data} category="n" value="v" valueFormat={long} legend={false} />);
    expect(labels(container)).toHaveLength(3);
    // Not asked for.
    rerender(<DonutChart title="T" data={data} category="n" value="v" sliceLabels={false} />);
    expect(legend(container)).toHaveTextContent(/^abc$/);
  });

  it("keeps the tooltip while the pointer is on it, and closes it after", () => {
    const { container } = render(<DonutChart title="T" data={browsers} category="browser" value="visitors" />);
    const [first, second] = marks(container, ".recharts-pie-sector") as [Element, Element];
    const tooltip = container.querySelector<HTMLElement>(".recharts-tooltip-wrapper")!;
    const surface = container.querySelector(".recharts-surface")!;
    const move = (from: Element, to: Element, pointerType = "mouse") => {
      fireEvent(to, Object.assign(new Event("pointerover", { bubbles: true }), { pointerType }));
      fireEvent.mouseOut(from, { relatedTarget: to });
      fireEvent.mouseOver(to, { relatedTarget: from });
    };
    move(surface, first);
    expect(tooltip).toHaveTextContent("Chrome");
    expect(tooltip.style.pointerEvents).toBe("auto");
    move(first, tooltip);
    expect(tooltip).toHaveTextContent("Chrome");
    move(tooltip, second);
    expect(tooltip).toHaveTextContent("Safari");
    move(second, tooltip);
    move(tooltip, surface);
    expect(tooltip).toBeEmptyDOMElement();

    // The slice that Escape uncovers waits for the pointer to come back to it.
    move(surface, first);
    move(first, tooltip);
    fireEvent.keyDown(document, { key: "Escape" });
    move(tooltip, second);
    expect(tooltip).not.toBeVisible();
    move(second, surface);
    move(surface, second);
    expect(tooltip).toBeVisible();
    expect(tooltip).toHaveTextContent("Safari");

    // A finger taps through it.
    move(second, first, "touch");
    expect(tooltip).toHaveTextContent("Chrome");
    expect(tooltip.style.pointerEvents).toBe("none");
  });

  it("ignores null and negative values, warns about negatives, and is empty without any slice", () => {
    const data = [{ n: "a", v: 5 }, { n: "b", v: null }, { n: "c", v: -3 }];
    const { container, rerender } = render(<DonutChart title="T" data={data} category="n" value="v" />);
    expect(labels(container)).toEqual(["a5"]);
    expect(legend(container)).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("negative value"));
    rerender(<DonutChart title="T" data={data.slice(1)} category="n" value="v" />);
    expect(screen.getByText("No data")).toBeInTheDocument();
  });
});

/* Types: checked by `tsc`, never run. */

interface Metric {
  day: Date;
  api: number;
  search?: number | null;
  region: string;
}

export function TypeTests({ metrics }: { metrics: readonly Metric[] }) {
  const load = async (): Promise<Metric[]> => [];
  const [promise] = useState(load);
  const thenable: PromiseLike<readonly Metric[]> = promise;
  const either = metrics.length ? metrics : promise;
  return (
    <>
      <LineChart title="T" data={promise} onRetry={() => {}} category="day" series={["api", { key: "search", tone: 3 }]} categoryFormat={(day) => day.toISOString()} />
      <LineChart title="T" data={thenable} category="region" series={["api"]} categoryFormat={(r) => r.trim()} />
      <BarChart<Metric> title="T" data={metrics} category="region" series={["search"]} />
      <DonutChart title="T" data={either} category="region" value="api" />
      <AreaChart title="T" data={[{ x: "a", y: 1 }] as const} category="x" series={["y"]} />
      {/* @ts-expect-error unknown category */}
      <LineChart title="T" data={promise} category="nope" series={["api"]} />
      {/* @ts-expect-error unknown series */}
      <BarChart title="T" data={metrics} category="day" series={["nope"]} />
      {/* @ts-expect-error not a number column */}
      <BarChart title="T" data={metrics} category="day" series={["region"]} />
      {/* @ts-expect-error unknown key in an object */}
      <AreaChart title="T" data={metrics} category="day" series={[{ key: "nope" }]} />
      {/* @ts-expect-error tones are 1 to 5 */}
      <AreaChart title="T" data={metrics} category="day" series={[{ key: "api", tone: 6 }]} />
      {/* @ts-expect-error not a number column */}
      <DonutChart title="T" data={metrics} category="region" value="region" />
      {/* @ts-expect-error unknown series of a promise's rows */}
      <BarChart title="T" data={promise} category="day" series={["region"]} />
      {/* @ts-expect-error not rows */}
      <BarChart title="T" data={undefined} category="day" series={["api"]} />
      {/* @ts-expect-error physical sides are not positions */}
      <BarChart title="T" data={metrics} category="day" series={["api"]} legend="left" />
      <LineChart title="T" data={undefined as Metric[] | undefined} category="day" series={["api"]} />
      {/* @ts-expect-error unknown series of rows that may be undefined */}
      <LineChart title="T" data={undefined as Metric[] | undefined} category="day" series={["region"]} />
      {/* @ts-expect-error no data */}
      <BarChart title="T" category="day" series={["api"]} />
      {/* @ts-expect-error lines have no patterns */}
      <LineChart title="T" data={metrics} category="day" series={["api"]} patterns />
    </>
  );
}
