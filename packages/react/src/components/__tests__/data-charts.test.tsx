import { DirectionProvider } from "@ctrl-k/lapis-react/components/direction-provider";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode, useState, type ReactNode } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { A2uiChart, type A2uiChartResult } from "@ctrl-k/lapis-react/components/a2ui-chart";
import { AreaChart } from "@ctrl-k/lapis-react/components/area-chart";
import { BarChart } from "@ctrl-k/lapis-react/components/bar-chart";
import { DonutChart } from "@ctrl-k/lapis-react/components/donut-chart";
import { LineChart } from "@ctrl-k/lapis-react/components/line-chart";

import { expectNoAxeViolations } from "./axe";
import {
  areaEdges,
  barLabels,
  bars,
  gridLines,
  leaderLines,
  legendSide,
  lines,
  mockChartLayout,
  seriesColors,
  sliceFills,
  slices,
  surface,
  tickLines,
  ticks,
  tooltipBox,
} from "./chart-dom";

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

const marks = (root: Element, selector: string) => [...root.querySelectorAll(selector)];
const legend = (root: Element) => root.querySelector<HTMLElement>("[data-slot=chart-legend]");
const tooltip = (root: Element) => root.querySelector<HTMLElement>("[data-slot=chart-tooltip]");
const referenceLabels = (root: Element) => marks(root, "[data-slot=chart-reference-label]").map((label) => label.textContent);
const referenceLines = (root: Element) =>
  marks(root, "[data-slot=chart-reference-line]").map((line) => {
    const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((name) => Number(line.getAttribute(name)));
    return { x1, y1, x2, y2, direction: y1 === y2 ? "across" : "up" };
  });

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  mockChartLayout();
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const charts: [string, string, (props: Record<string, unknown>) => ReactNode][] = [
  ["BarChart", "bar-chart", (p) => <BarChart data={rows} category="month" series={["new", "returning"]} {...p} />],
  ["LineChart", "line-chart", (p) => <LineChart data={rows} category="month" series={["new", "returning"]} {...p} />],
  ["AreaChart", "area-chart", (p) => <AreaChart data={rows} category="month" series={["new", "returning"]} {...p} />],
  ["DonutChart", "donut-chart", (p) => <DonutChart data={browsers} category="browser" value="visitors" {...p} />],
];

it.each([
  ["line", "line-chart"],
  ["bar", "bar-chart"],
  ["area", "area-chart"],
  ["donut", "donut-chart"],
  ["pie", "donut-chart"],
] as const)("renders host-owned A2UI results as %s charts", (kind, slot) => {
  const result: A2uiChartResult = {
    kind, source: "Support queue", title: "Open tickets", unit: "tickets", categoryLabel: "Team",
    filters: [], points: [{ label: "Support", value: 12 }, { label: "Billing", value: 4 }],
  };
  const { container } = render(<A2uiChart result={result} />);
  const figure = screen.getByRole("figure", { name: result.title });
  expect(figure).toHaveAttribute("data-slot", slot);
  const table = within(figure).getByRole("table");
  expect(within(table).getByRole("columnheader", { name: "tickets" })).toBeInTheDocument();
  expect(within(table).getByRole("rowheader", { name: "Support" })).toBeInTheDocument();

  if (kind === "pie") expect(container.querySelector("[data-slot=chart-total]")).toBeNull();
  if (kind === "donut") expect(container.querySelector("[data-slot=chart-total]")).toHaveTextContent("16");
});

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
    const drawn = () => bars(document.body).length + slices(document.body).length + marks(document.body, "[data-marker]").length;
    const before = drawn();
    live.push(live[0]!);
    rerender(chart({ title: "Sales", data: live }));
    expect(drawn()).toBe(before);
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

  it("translates the heading of the category column, which defaults to the key", () => {
    const { rerender } = render(chart({ title: "T" }));
    const heading = () => screen.getAllByRole("columnheader")[0];
    expect(heading()).toHaveTextContent(name === "DonutChart" ? /^Browser$/ : /^Month$/);
    rerender(chart({ title: "T", labels: { category: <abbr title="Kategorie">Kat.</abbr> } }));
    expect(heading()).toHaveTextContent(/^Kat\.$/);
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
    const beside = position === "start" || position === "end";
    expect(legendSide(container)).toBe(side);
    expect(legend(container)!.classList.contains("flex-col")).toBe(beside);
  });

  it("has a legend at the bottom by default, and none when false", () => {
    const { container, rerender } = render(chart({ title: "T" }));
    expect(legend(container)).toBeInTheDocument();
    expect(legendSide(container)).toBe("bottom");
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
    expect(legendSide(container)).toBe("left");
    rerender(element("rtl"));
    expect(legendSide(container)).toBe("right");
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
  it.each(charts.slice(0, 3))("%s redraws for a changed label, tone or reference line", (_name, _slot, chart) => {
    const { container, rerender } = render(chart({ title: "T", series: [{ key: "new", label: "A", tone: 1 }] }));
    rerender(chart({ title: "T", series: [{ key: "new", label: "B", tone: 1 }] }));
    expect(screen.getAllByRole("columnheader")[1]).toHaveTextContent("B");
    rerender(chart({ title: "T", series: [{ key: "new", label: "B", tone: 2 }] }));
    expect(seriesColors(container)).toEqual(["var(--chart-2)"]);
    for (const goal of ["Goal 1", "Goal 2"]) {
      rerender(chart({ title: "T", series: ["new"], referenceLines: [{ value: 1500, label: goal }] }));
      expect(referenceLabels(container)).toEqual([goal]);
    }
  });

  it.each(charts.slice(0, 3))("%s skips equal reference lines written inline, also at a date", (_name, _slot, chart) => {
    const data = [1, 2, 3].map((day) => ({ month: new Date(2026, 0, day), new: day * 1000 }));
    const categoryFormat = vi.fn((day: Date) => `Day ${day.getDate()}`);
    const at = (day: number) =>
      chart({
        title: "T",
        data,
        series: ["new"],
        categoryFormat,
        referenceLines: [
          { value: 1500, label: "Goal" },
          { category: new Date(2026, 0, day), label: "Launch" },
        ],
      });
    const { container, rerender } = render(at(2));
    const x = () => referenceLines(container)[1]!.x1;
    const before = x();
    categoryFormat.mockClear();
    rerender(at(2));
    expect(categoryFormat).not.toHaveBeenCalled();
    rerender(at(3));
    expect(categoryFormat).toHaveBeenCalled();
    expect(x()).not.toBe(before);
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
    expect(seriesColors(container)).toEqual(["var(--chart-1)", "var(--chart-2)"]);
    rerender(<BarChart title="T" data={rows} category="month" series={series.slice(1)} />);
    expect(seriesColors(container)).toEqual(["var(--chart-2)"]);
  });

  it("mutes series past the fifth and warns", () => {
    const data = [{ x: "a", a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 }];
    const { container } = render(<LineChart title="T" data={data} category="x" series={["a", "b", "c", "d", "e", "f"]} />);
    expect(seriesColors(container).slice(4)).toEqual(["var(--chart-5)", "var(--muted-foreground)"]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("6 series, but only 5"));
  });

  it("warns about a column of numeric strings", () => {
    const data = [{ x: "a", v: "1.5" as unknown as number }];
    render(<LineChart title="T" data={data} category="x" series={["v"]} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"v" has no numbers'));
  });

  it("keeps data and column names out of the styles, and out of the marks", () => {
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
    expect(container.querySelector("style")).toBeNull();
    const styles = marks(container, "[data-slot=chart]").map((plot) => plot.getAttribute("style")!);
    expect(styles).toHaveLength(2);
    for (const style of styles) expect(style).toMatch(/^(--color-s\d: var\(--chart-\d\);\s*)+$/);
    expect(container.querySelector("img")).toBeNull();
    expect(bars(container)).toHaveLength(2);
    expect(bars(container)[0]).toHaveAttribute("fill", "var(--color-s0)");
    expect(Number(bars(container)[0]!.getAttribute("width"))).toBeLessThanOrEqual(24);
    expect(screen.getAllByText("P95 (ms).api").length).toBeGreaterThan(0);
  });

  it.each([
    ["LineChart", lines, <LineChart key="l" title="T" data={rows} category="month" series={["returning"]} curve="linear" />],
    ["AreaChart", areaEdges, <AreaChart key="a" title="T" data={rows} category="month" series={["returning"]} curve="linear" />],
  ])("%s leaves a gap for null", (_name, curve, element) => {
    const { container } = render(element);
    const d = curve(container)[0]!.getAttribute("d")!;
    // Two separate points, no line through a zero.
    expect(d.match(/M/g)).toHaveLength(2);
  });

  it("draws no children", () => {
    const props = { title: "T", data: rows, category: "month", series: ["new"], children: <text>Child</text> } as const;
    render(
      <>
        <BarChart {...props} />
        <LineChart {...props} />
        <AreaChart {...props} />
      </>
    );
    expect(screen.queryByText("Child")).toBeNull();
  });

  it("shows the hovered row in the tooltip, also when categories repeat", () => {
    const data = [
      { year: 2024, v: 1500 },
      { year: 2024, v: 2500 },
    ];
    const { container } = render(
      <LineChart title="T" data={data} category="year" series={["v"]} valueFormat={(n) => `${n} ms`} categoryFormat={(y) => `FY${y}`} />
    );
    const plot = screen.getByRole("application");
    act(() => plot.focus());
    expect(tooltip(container)).toHaveTextContent("1500 ms");
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(tooltip(container)).toHaveTextContent("FY2024");
    expect(tooltip(container)).toHaveTextContent("2500 ms");
    expect(tooltip(container)).toHaveTextContent("V");
  });

  it("opens the tooltip where it belongs, and moves it with a transition after that", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    const { container } = render(<LineChart title="T" data={rows} category="month" series={["new", "returning"]} />);
    const plot = screen.getByRole("application");
    for (const month of ["Jan", "Feb"]) {
      act(() => plot.focus());
      if (month === "Feb") fireEvent.keyDown(plot, { key: "ArrowRight" });
      expect(tooltip(container)).toHaveTextContent(month);
      expect(tooltipBox(container).style.transition).toBe("");
      act(() => void vi.advanceTimersByTime(50));
      expect(tooltipBox(container).style.transition).toContain("transform");
      act(() => plot.blur());
    }
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});

describe("value axis", () => {
  const signed = [
    { t: "a", v: 2.73, w: -1.5 },
    { t: "b", v: 1, w: 0.5 },
    { t: "c", v: null, w: -1 },
  ];
  const props = { title: "T", data: signed, category: "t", locale: "en-US" } as const;
  const one = { ...props, series: ["v"] } as const;
  const two = { ...props, series: ["v", "w"] } as const;
  const past = [{ value: 4.2 }, { value: -0.5 }, { category: "b" }] as const;

  it.each<[string, ReactNode, "x" | "y", string[]]>([
    ["vertical bars", <BarChart key="1" {...one} />, "y", ["0", "1", "2", "3"]],
    ["horizontal bars", <BarChart key="2" {...one} orientation="horizontal" />, "x", ["0", "1", "2", "3"]],
    ["bars on both sides of zero", <BarChart key="3" {...two} />, "y", ["-2", "-1", "0", "1", "2", "3"]],
    // -1.5 to 2.73: the values below zero don't shorten the stack above it.
    ["stacked bars", <BarChart key="4" {...two} stacked />, "y", ["-2", "-1", "0", "1", "2", "3"]],
    ["horizontal stacked bars", <BarChart key="5" {...two} stacked orientation="horizontal" />, "x", ["-2", "-1", "0", "1", "2", "3"]],
    ["lines", <LineChart key="6" {...one} />, "y", ["0", "1", "2", "3"]],
    ["areas", <AreaChart key="7" {...two} stacked={false} />, "y", ["-2", "-1", "0", "1", "2", "3"]],
    // -1 to 2.73, with the first sum counted though the total is lower.
    ["stacked areas", <AreaChart key="8" {...two} />, "y", ["-1", "0", "1", "2", "3"]],
    ["zeros", <LineChart key="9" {...one} data={[{ t: "a", v: 0, w: 0 }]} />, "y", ["0", "1"]],
    ["no numbers", <LineChart key="10" {...one} data={[{ t: "a", v: null, w: 0 }]} />, "y", ["0", "1"]],
    ["lines past the data, on bars", <BarChart key="11" {...one} referenceLines={past} />, "y", ["-2", "0", "2", "4", "6"]],
    ["lines past the data, on horizontal bars", <BarChart key="12" {...one} referenceLines={past} orientation="horizontal" />, "x", ["-2", "0", "2", "4", "6"]],
    ["lines past the data, on lines", <LineChart key="13" {...one} referenceLines={past} />, "y", ["-2", "0", "2", "4", "6"]],
    ["lines past the data, on stacked areas", <AreaChart key="14" {...two} referenceLines={past} />, "y", ["-2", "0", "2", "4", "6"]],
  ])("ends at the first tick past the data: %s", (_name, chart, axis, expected) => {
    const { container } = render(chart);
    expect(ticks(container, axis)).toEqual(expected);
    expect(gridLines(container, axis === "y" ? "horizontal" : "vertical")).toHaveLength(expected.length);
  });

  it("fits new rows", () => {
    const { container, rerender } = render(<LineChart {...one} />);
    rerender(<LineChart {...one} data={[{ t: "a", v: 1650, w: 0 }]} />);
    expect(ticks(container, "y")).toEqual(["0", "500", "1K", "1.5K", "2K"]);
  });

  it("leaves out labels evenly where they don't fit, and keeps every grid line", () => {
    const { container } = render(
      <BarChart {...one} orientation="horizontal" valueFormat={(n) => `${n} ${"x".repeat(24)}`} />
    );
    // 600px, less the names and half of the last label, which is always drawn.
    expect(ticks(container, "x").map((tick) => parseInt(tick!))).toEqual([1, 3]);
    expect(gridLines(container, "vertical")).toHaveLength(4);
  });

  it("leaves room below the axis for the labels of bars that end there", () => {
    const data = [{ t: "a", v: -3 }, { t: "b", v: -1 }];
    const last = (root: Element, direction: "horizontal" | "vertical", end: string) =>
      gridLines(root, direction).map((line) => Number(line.getAttribute(end)));
    const { container, rerender } = render(<BarChart title="T" data={data} category="t" series={["v"]} />);
    const before = Math.max(...last(container, "horizontal", "y1"));
    rerender(<BarChart title="T" data={data} category="t" series={["v"]} valueLabels />);
    expect(before - Math.max(...last(container, "horizontal", "y1"))).toBeCloseTo(20);
    rerender(<BarChart title="T" data={data} category="t" series={["v"]} orientation="horizontal" />);
    const left = Math.min(...last(container, "vertical", "x1"));
    rerender(<BarChart title="T" data={data} category="t" series={["v"]} orientation="horizontal" valueLabels />);
    expect(Math.min(...last(container, "vertical", "x1")) - left).toBeGreaterThan("-3".length * 7);
  });
});

describe("durations", () => {
  const jobs = [
    { job: "lint", wait: 45, run: 312 },
    { job: "test", wait: 95, run: 9828 },
  ];
  const props = {
    title: "T",
    data: jobs,
    category: "job",
    series: ["wait", "run"],
    locale: "en-US",
    valueFormat: { style: "duration", unit: "second" },
  } as const;
  const cells = () => screen.getAllByRole("cell").map((cell) => cell.textContent);
  const spoken = ["45 seconds", "5 minutes, 12 seconds", "1 minute, 35 seconds", "2 hours, 44 minutes"];
  const hours = ["0h", "1h", "2h", "3h"];

  it.each<[string, ReactNode, "x" | "y", string[]]>([
    ["vertical bars", <BarChart key="1" {...props} />, "y", hours],
    ["horizontal bars", <BarChart key="2" {...props} orientation="horizontal" />, "x", hours],
    ["lines", <LineChart key="3" {...props} />, "y", hours],
    ["stacked areas, up to a reference line", <AreaChart key="4" {...props} referenceLines={[{ value: 14400 }]} />, "y", [...hours, "4h"]],
  ])("takes steps of time on the axis, and spells the values out in the table: %s", (_name, chart, axis, expected) => {
    const { container } = render(chart);
    expect(ticks(container, axis)).toEqual(expected);
    expect(cells()).toEqual(spoken);
    act(() => screen.getByRole("application").focus());
    expect(tooltip(container)).toHaveTextContent("Wait45s");
    expect(tooltip(container)).toHaveTextContent("Run5m 12s");
  });

  it("spells reference lines out in their list", () => {
    render(<LineChart {...props} referenceLines={[{ value: 5400, label: "Limit" }, { value: -30 }]} />);
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Limit: 1 hour, 30 minutes",
      "-30 seconds",
    ]);
  });

  it("labels bars on one line, with room for the label", () => {
    const { container } = render(<BarChart {...props} orientation="horizontal" valueLabels />);
    expect(barLabels(container)).toEqual(["45s", "1m\u00a035s", "5m\u00a012s", "2h\u00a044m"]);
    const plotEnd = Math.max(...gridLines(container, "vertical").map((l) => Number(l.getAttribute("x1"))));
    expect(600 - plotEnd).toBeGreaterThan("2h 44m".length * 6);
  });

  it("writes slices and the total of a donut", () => {
    const { container } = render(
      <DonutChart title="T" data={jobs} category="job" value="run" locale="en-US" valueFormat={{ style: "duration", unit: "second" }} />
    );
    expect(marks(container, "[data-slot=chart-slice-label]").map((label) => label.textContent)).toEqual(["lint5m 12s", "test2h 44m"]);
    expect(container.querySelector("[data-slot=chart-total]")).toHaveTextContent("2h 49mRun");
    expect(cells()).toEqual(["5 minutes, 12 seconds", "2 hours, 44 minutes"]);
    fireEvent.mouseOver(slices(container)[1]!);
    expect(tooltip(container)).toHaveTextContent("test2h 44m");
  });

  it("follows a new unit, and skips an equal format", () => {
    const categoryFormat = vi.fn(String);
    const inline = (unit: "second" | "minute") => (
      <LineChart {...props} categoryFormat={categoryFormat} valueFormat={{ style: "duration", unit }} />
    );
    const { container, rerender } = render(inline("second"));
    categoryFormat.mockClear();
    rerender(inline("second"));
    expect(categoryFormat).not.toHaveBeenCalled();
    rerender(inline("minute"));
    expect(ticks(container, "y")).toEqual(["0d", "2d", "4d", "6d", "8d"]);
    expect(cells().at(-1)).toBe("6 days, 20 hours");
  });
});

describe("reference lines", () => {
  const props = { title: "T", data: rows, category: "month", series: ["new"], locale: "en-US" } as const;
  const listed = () => {
    const list = document.querySelector("[data-slot=chart-reference-list]");
    return list && [list.querySelector("p")!.textContent, ...marks(list, "li").map((item) => item.textContent)];
  };

  it.each([
    ["BarChart", <BarChart key="b" {...props} referenceLines={[{ value: 1500, label: "Goal" }, { category: "Feb", label: "Launch" }]} />],
    ["LineChart", <LineChart key="l" {...props} referenceLines={[{ value: 1500, label: "Goal" }, { category: "Feb", label: "Launch" }]} />],
    ["AreaChart", <AreaChart key="a" {...props} referenceLines={[{ value: 1500, label: "Goal" }, { category: "Feb", label: "Launch" }]} />],
  ])("%s draws a line at a value and at a category", (_name, element) => {
    const { container } = render(element);
    expect(referenceLines(container).map((line) => line.direction)).toEqual(["across", "up"]);
    expect(referenceLabels(container)).toEqual(["Goal", "Launch"]);
    // Feb is the middle of three.
    const [across, up] = referenceLines(container);
    expect(up!.x1).toBeCloseTo((across!.x1! + across!.x2!) / 2);
    expect(warn).not.toHaveBeenCalled();
  });

  it("swaps the directions in a horizontal bar chart", () => {
    const { container } = render(
      <BarChart {...props} orientation="horizontal" referenceLines={[{ value: 1500 }, { category: "Feb" }]} />
    );
    expect(referenceLines(container).map((line) => line.direction)).toEqual(["up", "across"]);
    expect(referenceLabels(container)).toEqual([]);
  });

  it("extends the value axis to a line outside the data, also when stacked", () => {
    const max = (root: Element, axis: "x" | "y") => ticks(root, axis).at(-1);
    const { container, rerender } = render(<LineChart {...props} />);
    expect(max(container, "y")).toBe("2K");
    rerender(<LineChart {...props} referenceLines={[{ value: 9000 }, { value: -500 }]} />);
    expect(max(container, "y")).toBe("10K");
    expect(ticks(container, "y")[0]).toMatch(/^-/);
    expect(referenceLines(container)).toHaveLength(2);
    rerender(<BarChart {...props} orientation="horizontal" stacked series={["new", "returning"]} referenceLines={[{ value: 9000 }]} />);
    expect(max(container, "x")).toBe("10K");
    expect(referenceLines(container)).toHaveLength(1);
  });

  it("matches dates by time", () => {
    const day = (date: number) => new Date(2026, 0, date);
    const { container } = render(
      <LineChart
        title="T"
        data={[{ day: day(1), v: 1 }, { day: day(2), v: 2 }, { day: day(3), v: 3 }]}
        category="day"
        series={["v"]}
        categoryFormat={(date) => `Jan ${date.getDate()}`}
        referenceLines={[{ category: day(2), label: "Launch" }]}
      />
    );
    expect(referenceLines(container)).toHaveLength(1);
    expect(listed()).toEqual(["Reference lines", "Launch: Jan 2"]);
  });

  it("draws the line at the first of the rows that share a category", () => {
    const data = ["Mon", "Tue", "Mon", "Tue", "Wed"].map((day, v) => ({ day, v }));
    const { container } = render(
      <LineChart title="T" data={data} category="day" series={["v"]} referenceLines={[{ category: "Mon" }, { category: "Tue" }, { value: 1 }]} />
    );
    const [mon, tue, across] = referenceLines(container);
    expect(mon!.x1).toBeCloseTo(across!.x1!);
    expect(tue!.x1! - mon!.x1!).toBeCloseTo((across!.x2! - across!.x1!) / 4);
  });

  it("warns about a category that no row has, once there are rows", async () => {
    const lines = [{ category: "Dec", label: "Launch" }, { value: 1500 }];
    const { promise, resolve } = deferred<Row[]>();
    const { container } = render(<LineChart {...props} data={promise} referenceLines={lines} />);
    expect(warn).not.toHaveBeenCalled();
    await act(async () => resolve(rows));
    expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('LineChart: no row has the category "Dec"'));
    expect(referenceLines(container)).toHaveLength(1);
    expect(listed()).toEqual(["Reference lines", "1,500"]);
  });

  it("ignores values that are not finite", () => {
    const { container } = render(<BarChart {...props} referenceLines={[{ value: NaN, label: "A" }, { value: Infinity, label: "B" }]} />);
    expect(referenceLines(container)).toEqual([]);
    expect(listed()).toBeNull();
    expect(ticks(container, "y").at(-1)).toBe("2K");
  });

  it("tells screen readers once: formatted in the list, and hidden in the plot", async () => {
    const { container } = render(
      <BarChart
        {...props}
        valueFormat={(n) => `${n} ms`}
        categoryFormat={(m) => m.toUpperCase()}
        labels={{ referenceLines: "Markierungen" }}
        referenceLines={[{ value: 1500, label: "Goal" }, { category: "Feb", label: "Launch" }, { value: 1000 }]}
      />
    );
    expect(listed()).toEqual(["Markierungen", "Goal: 1500 ms", "Launch: FEB", "1000 ms"]);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    for (const label of marks(container, "[data-slot=chart-reference-label]")) {
      expect(label.closest("[aria-hidden=true]")).not.toBeNull();
    }
    await expectNoAxeViolations(container);
  });
});

describe("BarChart", () => {
  it("draws only the grid lines across the values", () => {
    const props = { title: "T", data: rows, category: "month", series: ["new"] } as const;
    const { container, rerender } = render(<BarChart {...props} />);
    expect(gridLines(container, "horizontal").length).toBeGreaterThan(0);
    expect(gridLines(container, "vertical")).toEqual([]);
    rerender(<BarChart {...props} orientation="horizontal" />);
    expect(gridLines(container, "horizontal")).toEqual([]);
    expect(gridLines(container, "vertical").length).toBeGreaterThan(0);
    expect(ticks(container, "y")).toEqual(["Jan", "Feb", "Mar"]);
  });

  describe("value labels", () => {
    const draw = (count: number, props: object) =>
      barLabels(
        render(
          <BarChart
            title="T"
            data={Array.from({ length: count }, (_, i) => ({ t: `t${i}`, v: 1000 + i, w: 2000 + i }))}
            category="t"
            series={["v", "w"]}
            valueLabels
            {...props}
          />
        ).container
      ).length;

    it.each([
      ["columns with room", 5, {}, 10],
      ["narrow columns", 10, {}, 0],
      ["stacks as wide as two of those columns", 10, { stacked: true }, 10],
      ["horizontal bars with room", 7, { orientation: "horizontal" }, 14],
      ["low horizontal bars", 10, { orientation: "horizontal" }, 0],
      ["low stacks as high as two of those bars", 10, { orientation: "horizontal", stacked: true }, 10],
    ])("are all drawn or none: %s", (_, count, props, expected) => {
      expect(draw(count, props)).toBe(expected);
    });
  });

  describe("names of many horizontal bars", () => {
    const many = (count: number, props?: object) => {
      const data = Array.from({ length: count }, (_, i) => ({ t: `t${i}`, v: i }));
      const { container } = render(
        <BarChart title="T" data={data} category="t" series={["v"]} orientation="horizontal" {...props} />
      );
      return container;
    };
    const plot = (root: Element) => root.querySelector<HTMLElement>("[data-slot=chart]")!;

    // jsdom has no styles, so the plot is 300px high whatever the class says.
    it("are drawn while a line fits in a row, and then evenly", () => {
      expect(ticks(many(18), "y")).toHaveLength(18);
      expect(ticks(many(40), "y").slice(0, 3)).toEqual(["t0", "t3", "t6"]);
    });

    it("make the plot higher, unless the caller sets a height", () => {
      const height = (root: Element) => plot(root).style.getPropertyValue("--plot-height");
      const pixels = (root: Element) => Number(height(root).match(/(\d+)px/)![1]);
      expect(pixels(many(20)) - pixels(many(10))).toBe(240);
      expect(pixels(many(10, { series: ["v", "v", "v"], valueLabels: true }))).toBeGreaterThan(500);
      expect(plot(many(20))).toHaveClass("h-(--plot-height)", "w-full");
      expect(plot(many(20, { chartClassName: "h-80" }))).toHaveClass("h-80", "w-full");
      expect(plot(many(20, { chartClassName: "h-80" }))).not.toHaveClass("h-(--plot-height)");
      expect(plot(many(20, { orientation: "vertical" }))).toHaveClass("h-64");
    });
  });

  describe("long names beside horizontal bars", () => {
    // The chart is 600px wide here, so a line has 200px, and about 260px high.
    const chart = (names: string[]) => (
      <BarChart title="T" data={names.map((name, v) => ({ name, v }))} category="name" series={["v"]} orientation="horizontal" />
    );
    const cause = (end: string) => `Upload rejected by the server because the file ${end}`;
    const rowHeaders = () => screen.getAllByRole("rowheader").map((header) => header.textContent);

    it("wraps a name that fits on a few lines", () => {
      const names = [cause("is too large"), "Cancelled"];
      const { container } = render(chart(names));
      expect(tickLines(container, "y")).toEqual([
        ["Upload rejected by the server", "because the file is too large"],
        ["Cancelled"],
      ]);
      // For screen readers, the lines read as one text.
      expect(ticks(container, "y")).toEqual(names);
    });

    it("cuts the middle of a name that doesn't fit, so similar ones stay different", () => {
      const others = Array.from({ length: 8 }, (_, i) => `Reason ${i}`);
      const names = [cause("is too large"), cause("is too old"), ...others];
      const { container } = render(chart(names));
      const [large, old, ...rest] = ticks(container, "y");
      expect(large).toMatch(/^Upload .*….*too large$/);
      expect(old).toMatch(/^Upload .*….*too old$/);
      expect(rest).toEqual(others);
      expect(rowHeaders()).toEqual(names);
    });

    it("leaves names out when there are many rows, and draws the rest on one line", () => {
      const names = Array.from({ length: 40 }, (_, i) => cause(`is number ${i}`));
      const { container } = render(chart(names));
      const lines = tickLines(container, "y");
      expect(lines.length).toBeGreaterThan(5);
      expect(lines.length).toBeLessThan(25);
      expect(lines.every((tick) => tick.length === 1)).toBe(true);
      expect(rowHeaders()).toEqual(names);
    });
  });

  it("labels every bar, or the total of every stack", () => {
    const props = { title: "T", data: rows, category: "month", series: ["new", "returning"], valueLabels: true, locale: "en-US" } as const;
    const { container, rerender } = render(<BarChart {...props} />);
    expect(barLabels(container)).toEqual(["1,240", "1,380", "1,610", "860", "1,050"]);
    rerender(<BarChart {...props} stacked />);
    expect(barLabels(container)).toEqual(["2,100", "1,380", "2,660"]);
    // The bar that carries the totals is neither a series nor a tooltip row.
    expect(legend(container)).toHaveTextContent(/^NewReturning$/);
    rerender(<BarChart {...props} data={[{ month: "Jan", new: 0, returning: null }]} />);
    expect(barLabels(container)).toEqual(["0"]);
  });

  it("leaves room past horizontal bars for their labels", () => {
    const { container } = render(
      <BarChart title="T" data={rows} category="month" series={["new"]} orientation="horizontal" valueLabels valueFormat={(n) => `${n} milliseconds`} />
    );
    const plotEnd = Math.max(...gridLines(container, "vertical").map((l) => Number(l.getAttribute("x1"))));
    expect(600 - plotEnd).toBeGreaterThan("1240 milliseconds".length * 6);
  });

  describe("arrow keys", () => {
    const props = { title: "T", data: rows, category: "month", series: ["new", "returning"] } as const;
    const onKeyDown = vi.fn((event: { key: string }) => event.key);
    /** Focuses the plot, and returns a function that presses a key and tells which row the tooltip shows. */
    function open(chart: ReactNode) {
      onKeyDown.mockClear();
      const { container } = render(<div onKeyDown={onKeyDown}>{chart}</div>);
      const plot = screen.getByRole("application");
      act(() => plot.focus());
      return (key: string, modifiers = {}) => {
        // `false` when the chart took the key, so the page doesn't scroll.
        const scrolls = fireEvent.keyDown(plot, { key, ...modifiers });
        return [tooltip(container)!.textContent!.slice(0, 3), scrolls ? "scrolls" : "stays"].join(" ");
      };
    }

    it.each([
      ["grouped", {}],
      ["stacked", { stacked: true, valueLabels: true }],
    ])("move through horizontal bars in the order drawn: %s", (_, options) => {
      const press = open(<BarChart {...props} {...options} orientation="horizontal" />);
      expect(press("ArrowDown")).toBe("Feb stays");
      expect(press("ArrowDown")).toBe("Mar stays");
      expect(press("ArrowDown")).toBe("Mar stays");
      expect(press("ArrowUp")).toBe("Feb stays");
      expect(press("ArrowRight")).toBe("Mar stays");
      expect(press("ArrowLeft")).toBe("Feb stays");
      expect(press("ArrowUp")).toBe("Jan stays");
      expect(press("ArrowUp")).toBe("Jan stays");
      // The app never hears of a key that nobody pressed.
      expect(onKeyDown).not.toHaveBeenCalled();
    });

    it("leave other keys, and keys with a modifier, to the page", () => {
      const press = open(<BarChart {...props} orientation="horizontal" />);
      expect(press("ArrowDown", { metaKey: true })).toBe("Jan scrolls");
      expect(press("Tab")).toBe("Jan scrolls");
      expect(press("PageDown")).toBe("Jan scrolls");
      expect(onKeyDown.mock.results.map(({ value }) => value)).toEqual(["ArrowDown", "Tab", "PageDown"]);
    });

    it("work as before in a vertical chart", () => {
      const press = open(<BarChart {...props} />);
      expect(press("ArrowDown")).toBe("Jan scrolls");
      expect(press("ArrowRight")).toBe("Feb scrolls");
      expect(press("ArrowLeft")).toBe("Jan scrolls");
      expect(onKeyDown).toHaveBeenCalledTimes(3);
    });
  });

  it("fills with patterns", () => {
    const { container } = render(<BarChart title="T" data={rows} category="month" series={["new"]} patterns />);
    expect(bars(container)[0]).toHaveAttribute("fill", "var(--pattern-s0)");
  });

  it("gives every chart and series a pattern of its own", () => {
    const props = { data: rows, category: "month", series: ["new", "returning"], patterns: true } as const;
    const { container } = render(
      <>
        <BarChart title="A" {...props} />
        <BarChart title="B" {...props} />
      </>
    );
    const patterns = marks(container, "pattern");
    expect(patterns.map((pattern) => pattern.getAttribute("data-pattern"))).toEqual(["diagonal", "dots", "diagonal", "dots"]);
    expect(new Set(patterns.map((pattern) => pattern.id)).size).toBe(4);
    const [first] = marks(container, "[data-slot=chart]") as HTMLElement[];
    expect(first!.style.getPropertyValue("--pattern-s1")).toBe(`url(#${patterns[1]!.id})`);
    expect(marks(container, "[data-slot=chart-patterns]").every((svg) => svg.getAttribute("aria-hidden") === "true")).toBe(true);
  });
});

describe("names below the plot", () => {
  it.each([
    ["LineChart", LineChart],
    ["AreaChart", AreaChart],
    ["BarChart", BarChart],
  ])("are evenly spaced where they don't all fit: %s", (_, Chart) => {
    // 14 names of 70px in 600px.
    const data = Array.from({ length: 14 }, (_, i) => ({ t: `January ${i + 10}`, v: i }));
    const { container } = render(<Chart title="T" data={data} category="t" series={["v"]} />);
    const drawn = ticks(container, "x").map((tick) => data.findIndex(({ t }) => t === tick));
    const step = drawn[1]! - drawn[0]!;
    expect(step).toBeGreaterThan(1);
    expect(drawn).toEqual(Array.from({ length: Math.ceil(14 / step) }, (_, i) => i * step));
  });
});

describe("LineChart", () => {
  const long = Array.from({ length: 31 }, (_, i) => ({ x: i, a: i, b: 31 - i }));

  it("tells lines apart by dash and marker, and shows the marker in the legend", () => {
    const { container } = render(<LineChart title="T" data={rows} category="month" series={["new", "returning"]} />);
    expect(lines(container).map((l) => l.getAttribute("stroke-dasharray"))).toEqual([null, "6 3"]);
    expect(marks(container, "[data-marker=circle]")).toHaveLength(3);
    expect(marks(container, "[data-marker=square]")).toHaveLength(2);
    expect(legend(container)!.querySelector("circle")).toBeInTheDocument();
    // In the color of the line, with a ring around it.
    const marker = container.querySelector("[data-marker=square]")!;
    expect(marker).toHaveAttribute("fill", lines(container)[1]!.getAttribute("stroke"));
    expect(marker).toHaveAttribute("stroke", "var(--background)");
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
    expect(max(container)).toBe("3K");
    rerender(<AreaChart {...props} stacked={false} />);
    expect(max(container)).toBe("2K");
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

  it("translates the value column, and the caption with it unless there is a total", () => {
    const props = { title: "T", data: browsers, category: "browser", value: "visitors", locale: "en-US" } as const;
    const headings = () => screen.getAllByRole("columnheader").map((heading) => heading.textContent);
    const { container, rerender } = render(<DonutChart {...props} />);
    expect(headings()).toEqual(["Browser", "Visitors"]);
    rerender(<DonutChart {...props} labels={{ category: "Navigateur", value: "Visiteurs" }} />);
    expect(headings()).toEqual(["Navigateur", "Visiteurs"]);
    expect(total(container)).toBe("8,110Visiteurs");
    rerender(<DonutChart {...props} labels={{ value: "Visiteurs" }} total="Total" />);
    expect(headings()).toEqual(["Browser", "Visiteurs"]);
    expect(total(container)).toBe("8,110Total");
    rerender(<DonutChart {...props} labels={{ value: "Visiteurs" }} total={false} />);
    expect(total(container)).toBeUndefined();
  });

  it("folds the tail into a muted Other, but keeps every row in the table", () => {
    const data = [9, 1, 8, 7, 2, 6].map((v, i) => ({ name: `n${i}`, v }));
    const { container } = render(<DonutChart title="T" data={data} category="name" value="v" labels={{ other: "Rest" }} />);
    expect(labels(container)).toEqual(["n09", "n28", "n37", "n56", "Rest3"]);
    expect(seriesColors(container)[4]).toBe("var(--muted-foreground)");
    expect(screen.getAllByRole("row")).toHaveLength(7);
  });

  it("keeps each slice's color and texture when another drops to zero", () => {
    const { container, rerender } = render(<DonutChart title="T" data={browsers} category="browser" value="visitors" patterns />);
    const texture = () => container.querySelector("pattern[id$=s2]")!.getAttribute("data-pattern");
    expect(sliceFills(container)).toEqual(["var(--pattern-s0)", "var(--pattern-s1)", "var(--pattern-s2)"]);
    const before = texture();
    rerender(<DonutChart title="T" data={browsers.map((row, i) => (i === 1 ? { ...row, visitors: 0 } : row))} category="browser" value="visitors" patterns />);
    expect(sliceFills(container)).toEqual(["var(--pattern-s0)", "var(--pattern-s2)"]);
    expect(seriesColors(container)[2]).toBe("var(--chart-3)");
    expect(texture()).toBe(before);
  });

  it("puts the values without a label in the legend", () => {
    const data = [{ n: "a", v: 95 }, { n: "b", v: 104 }, { n: "c", v: 1 }];
    const { container, rerender } = render(<DonutChart title="T" data={data} category="n" value="v" />);
    // Too thin for a label.
    expect(labels(container)).toEqual(["a95", "b104"]);
    expect(leaderLines(container)).toHaveLength(2);
    expect(legend(container)).toHaveTextContent(/^abc1$/);
    // Values too long for the sides of the pie.
    const long = (v: number) => `${v} ${"x".repeat(50)}`;
    rerender(<DonutChart title="T" data={data} category="n" value="v" valueFormat={long} />);
    expect(labels(container)).toEqual([]);
    expect(legend(container)).toHaveTextContent(`a${long(95)}b${long(104)}c${long(1)}`);
    // Without a legend, labels are all there is.
    rerender(<DonutChart title="T" data={data} category="n" value="v" valueFormat={long} legend={false} />);
    expect(labels(container)).toHaveLength(3);
    expect(leaderLines(container)).toHaveLength(3);
    // Not asked for.
    rerender(<DonutChart title="T" data={data} category="n" value="v" sliceLabels={false} />);
    expect(legend(container)).toHaveTextContent(/^abc$/);
  });

  it("keeps the tooltip while the pointer is on it, and closes it after", () => {
    const { container } = render(<DonutChart title="T" data={browsers} category="browser" value="visitors" />);
    const [first, second] = slices(container) as unknown as [Element, Element];
    const box = tooltipBox(container);
    const plot = surface(container);
    const move = (from: Element, to: Element, pointerType = "mouse") => {
      fireEvent(to, Object.assign(new Event("pointerover", { bubbles: true }), { pointerType }));
      fireEvent.mouseOut(from, { relatedTarget: to });
      fireEvent.mouseOver(to, { relatedTarget: from });
    };
    move(plot, first);
    expect(box).toHaveTextContent("Chrome");
    expect(box.style.pointerEvents).toBe("auto");
    move(first, box);
    expect(box).toHaveTextContent("Chrome");
    move(box, second);
    expect(box).toHaveTextContent("Safari");
    move(second, box);
    move(box, plot);
    expect(box).toBeEmptyDOMElement();

    // The slice that Escape uncovers waits for the pointer to come back to it.
    move(plot, first);
    move(first, box);
    fireEvent.keyDown(document, { key: "Escape" });
    move(box, second);
    expect(box).not.toBeVisible();
    move(second, plot);
    move(plot, second);
    expect(box).toBeVisible();
    expect(box).toHaveTextContent("Safari");

    // A finger taps through it.
    move(second, first, "touch");
    expect(box).toHaveTextContent("Chrome");
    expect(box.style.pointerEvents).toBe("none");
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
      <LineChart title="T" data={metrics} category="day" series={["api"]} valueFormat={{ style: "duration", unit: "second" }} />
      <DonutChart title="T" data={metrics} category="region" value="api" valueFormat={{ style: "unit", unit: "millisecond" }} />
      {/* @ts-expect-error a duration needs its unit */}
      <LineChart title="T" data={metrics} category="day" series={["api"]} valueFormat={{ style: "duration" }} />
      {/* @ts-expect-error not a unit of a duration */}
      <BarChart title="T" data={metrics} category="day" series={["api"]} valueFormat={{ style: "duration", unit: "week" }} />
      {/* @ts-expect-error a duration has no other options */}
      <AreaChart title="T" data={metrics} category="day" series={["api"]} valueFormat={{ style: "duration", unit: "second", maximumFractionDigits: 1 }} />
      {/* @ts-expect-error not a style */}
      <DonutChart title="T" data={metrics} category="region" value="api" valueFormat={{ style: "time", unit: "second" }} />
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
      <LineChart title="T" data={metrics} category="day" series={["api"]} referenceLines={[{ value: 3, label: "Goal" }, { category: new Date(0) }]} />
      <BarChart title="T" data={promise} category="region" series={["api"]} referenceLines={[{ category: "eu" }]} />
      <DonutChart title="T" data={metrics} category="region" value="api" total={false} />
      {/* @ts-expect-error not a value of the category column */}
      <LineChart title="T" data={metrics} category="day" series={["api"]} referenceLines={[{ category: "Mon" }]} />
      {/* @ts-expect-error a value or a category, not both */}
      <LineChart title="T" data={metrics} category="region" series={["api"]} referenceLines={[{ value: 3, category: "eu" }]} />
      {/* @ts-expect-error neither */}
      <LineChart title="T" data={metrics} category="region" series={["api"]} referenceLines={[{ label: "Goal" }]} />
      {/* @ts-expect-error charts take no children */}
      <BarChart title="T" data={metrics} category="day" series={["api"]}>
        <line />
      </BarChart>
      {/* @ts-expect-error charts take no children */}
      <LineChart title="T" data={metrics} category="day" series={["api"]} children={<line />} />
      {/* @ts-expect-error charts take no children */}
      <AreaChart title="T" data={metrics} category="day" series={["api"]} children={<line />} />
      {/* @ts-expect-error the total is text */}
      <DonutChart title="T" data={metrics} category="region" value="api" total={<b>All</b>} />
      {/* @ts-expect-error lines have no patterns */}
      <LineChart title="T" data={metrics} category="day" series={["api"]} patterns />
    </>
  );
}
