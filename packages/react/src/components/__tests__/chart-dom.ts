import { vi } from "vitest";

/**
 * Everything the chart tests know about Recharts' markup: the shapes, ticks and
 * boxes that have no role, name or Lapis `data-slot`. Another chart library
 * needs changes only here. The end-to-end tests have their own copy in
 * apps/docs/e2e/lib/chart-dom.ts.
 */

const all = <E extends Element = SVGElement>(root: Element, selector: string) => [...root.querySelectorAll<E>(selector)];

/** jsdom has no layout. Recharts draws nothing in a box without a size, and measures its ticks and legend. */
export function mockChartLayout() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const [width, height] = this.closest(".recharts-legend-wrapper")
      ? [100, 24]
      : this instanceof SVGElement || this.id === "recharts_measurement_span"
        ? [(this.textContent?.length ?? 0) * 7, 14]
        : [600, 300];
    return new DOMRect(0, 0, width, height);
  });
}

/** The plot as a whole, which covers what is not a mark. */
export const surface = (root: Element) => root.querySelector(".recharts-surface")!;

/** The tick labels of an axis. */
export const ticks = (root: Element, axis: "x" | "y") =>
  all(root, `.recharts-${axis}Axis-tick-labels .recharts-cartesian-axis-tick-value`).map((tick) => tick.textContent);

/** The same, with the lines of each label apart. */
export const tickLines = (root: Element, axis: "x" | "y") =>
  all(root, `.recharts-${axis}Axis-tick-labels .recharts-cartesian-axis-tick-value`).map((tick) =>
    all(tick, ":scope > tspan").map((line) => line.textContent!.trimEnd())
  );

export const gridLines = (root: Element, direction: "horizontal" | "vertical") =>
  all(root, `.recharts-cartesian-grid-${direction} line`);

export const bars = (root: Element) => all(root, ".recharts-bar-rectangle path");
export const barLabels = (root: Element) => all(root, ".recharts-label-list text").map((label) => label.textContent);
export const lines = (root: Element) => all(root, ".recharts-line-curve");
export const areaEdges = (root: Element) => all(root, ".recharts-area-curve");
/** From a slice to its label. */
export const leaderLines = (root: Element) => all(root, ".recharts-pie-label-line");
/** Take the pointer. */
export const slices = (root: Element) => all(root, ".recharts-pie-sector");
export const sliceFills = (root: Element) => all(root, ".recharts-pie-sector path").map((path) => path.getAttribute("fill"));

/** The box that positions the tooltip. It stays when the tooltip is closed. */
export const tooltipBox = (root: Element) => root.querySelector<HTMLElement>(".recharts-tooltip-wrapper")!;

/** The side of the plot that the legend is on. */
export function legendSide(root: Element) {
  const { style } = root.querySelector<HTMLElement>(".recharts-legend-wrapper")!;
  // A legend beside the plot is as wide as its text.
  if (style.width === "auto") return style.left ? "left" : "right";
  return style.top ? "top" : "bottom";
}

const VARIABLE = "--color-s";
/** The color of each series or slice, by its place in the props. */
export function seriesColors(root: Element) {
  const { style } = root.querySelector<HTMLElement>("[data-slot=chart]")!;
  return Array.from({ length: style.length }, (_, index) => style[index]!)
    .filter((name) => name.startsWith(VARIABLE))
    .map((name) => style.getPropertyValue(name));
}
