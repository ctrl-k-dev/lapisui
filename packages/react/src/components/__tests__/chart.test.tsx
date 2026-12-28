import { act, render } from "@testing-library/react";
import { Bar, BarChart, XAxis } from "recharts";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const tooltipMock = vi.hoisted(() => ({ active: false, props: [] as unknown[] }));

vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    useIsTooltipActive: () => tooltipMock.active,
    Tooltip: (props: { isAnimationActive?: unknown }) => {
      tooltipMock.props.push(props.isAnimationActive);
      return null;
    },
  };
});

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  chartMarkers,
  chartPattern,
  type ChartConfig,
} from "@ctrl-k/lapis-react/components/chart";

const data = [
  { month: "Jan", desktop: 186, mobile: 80 },
  { month: "Feb", desktop: 305, mobile: 200 },
];

const config = {
  desktop: { label: "Desktop", color: "var(--chart-1)" },
  mobile: { label: "Mobile", theme: { light: "#111111", dark: "#eeeeee" } },
} satisfies ChartConfig;

function renderChart(props: { id?: string; className?: string } = {}) {
  return render(
    <ChartContainer config={config} {...props}>
      <BarChart data={data} accessibilityLayer>
        <XAxis dataKey="month" />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="desktop" fill="var(--color-desktop)" isAnimationActive={false} />
        <Bar dataKey="mobile" fill="var(--color-mobile)" isAnimationActive={false} />
      </BarChart>
    </ChartContainer>
  );
}

describe("Chart", () => {
  it("renders the chart slot with a stable data-chart id and merges className", () => {
    const { container } = renderChart({ id: "sales", className: "h-64 custom" });
    const root = container.querySelector("[data-slot=chart]");
    expect(root).toBeInTheDocument();
    expect(root).toHaveAttribute("data-chart", "chart-sales");
    expect(root).toHaveClass("h-64", "custom");
  });

  it("injects a CSS variable per config color, scoped to the chart", () => {
    const { container } = renderChart({ id: "sales" });
    const css = container.querySelector("style")?.innerHTML ?? "";
    expect(css).toContain("[data-chart=chart-sales]");
    expect(css).toContain("--color-desktop: var(--chart-1);");
    // `theme` entries emit one rule per theme, the dark one under `.dark`.
    expect(css).toContain("--color-mobile: #111111;");
    expect(css).toMatch(/\.dark \[data-chart=chart-sales\] \{[^}]*--color-mobile: #eeeeee;/);
  });

  describe("accessible name", () => {
    // jsdom measures 0×0, and Recharts draws no surface without a size.
    beforeEach(() => {
      const spy = vi
        .spyOn(HTMLElement.prototype, "getBoundingClientRect")
        .mockReturnValue(new DOMRect(0, 0, 320, 200));
      return () => spy.mockRestore();
    });

    const surface = (container: HTMLElement) => container.querySelector("svg.recharts-surface[role=application]");
    const chart = <BarChart data={data} accessibilityLayer />;

    it("puts aria-label on the focusable surface, not on the role-less root", () => {
      const { container } = render(
        <ChartContainer config={config} aria-label="Monthly visitors">
          {chart}
        </ChartContainer>
      );
      expect(surface(container)).toHaveAttribute("tabindex", "0");
      expect(surface(container)).toHaveAccessibleName("Monthly visitors");
      expect(container.querySelector("[data-slot=chart]")).not.toHaveAttribute("aria-label");
    });

    it("supports aria-labelledby", () => {
      const { container } = render(
        <>
          <h2 id="title">Visitors</h2>
          <ChartContainer config={config} aria-labelledby="title">
            {chart}
          </ChartContainer>
        </>
      );
      expect(surface(container)).toHaveAccessibleName("Visitors");
    });

    it("keeps a name set on the chart itself", () => {
      const { container } = render(
        <ChartContainer config={config} aria-labelledby="missing">
          <BarChart data={data} aria-label="Own name" />
        </ChartContainer>
      );
      expect(surface(container)).toHaveAccessibleName("Own name");
      expect(surface(container)).not.toHaveAttribute("aria-labelledby");
    });

    it("also names the root when it has a role", () => {
      const { container } = render(
        <ChartContainer config={config} role="group" aria-label="Monthly visitors">
          {chart}
        </ChartContainer>
      );
      expect(container.querySelector("[data-slot=chart]")).toHaveAccessibleName("Monthly visitors");
      expect(surface(container)).toHaveAccessibleName("Monthly visitors");
    });
  });

  describe("ChartTooltip animation", () => {
    beforeEach(() => {
      tooltipMock.active = false;
      tooltipMock.props = [];
      vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    });

    const last = () => tooltipMock.props[tooltipMock.props.length - 1];

    it("keeps the transition off on activation, then restores the Recharts default", () => {
      const { rerender } = render(<ChartTooltip />);
      expect(last()).toBe(false);

      tooltipMock.active = true;
      rerender(<ChartTooltip />);
      // The render where the coordinate is first applied must not animate.
      expect(last()).toBe(false);

      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(last()).toBe("auto");

      // Going inactive resets, so the next appearance snaps again.
      tooltipMock.active = false;
      rerender(<ChartTooltip />);
      expect(last()).toBe(false);
      tooltipMock.active = true;
      rerender(<ChartTooltip />);
      expect(last()).toBe(false);
    });

    it("honors an explicit isAnimationActive", () => {
      tooltipMock.active = true;
      const { rerender } = render(<ChartTooltip isAnimationActive />);
      expect(last()).toBe(true);
      rerender(<ChartTooltip isAnimationActive={false} />);
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(last()).toBe(false);
    });
  });

  it("generates a unique id when none is given", () => {
    const { container } = render(
      <>
        <ChartContainer config={config}>
          <BarChart data={data} />
        </ChartContainer>
        <ChartContainer config={config}>
          <BarChart data={data} />
        </ChartContainer>
      </>
    );
    const ids = [...container.querySelectorAll("[data-slot=chart]")].map((el) => el.getAttribute("data-chart"));
    expect(ids).toHaveLength(2);
    expect(ids[0]).toMatch(/^chart-/);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("skips the style tag when no config entry has a color", () => {
    const { container } = render(
      <ChartContainer config={{ desktop: { label: "Desktop" } }}>
        <BarChart data={data} />
      </ChartContainer>
    );
    expect(container.querySelector("style")).toBeNull();
  });

  describe("patterns", () => {
    it("renders nothing pattern-related by default", () => {
      const { container } = renderChart({ id: "sales" });
      expect(container.querySelector("pattern")).toBeNull();
      expect(container.querySelector("style")?.innerHTML).not.toContain("--pattern-");
    });

    it("renders one <pattern> per colored key, filled with the series color", () => {
      const { container } = render(
        <ChartContainer id="sales" config={config} patterns>
          <BarChart data={data} />
        </ChartContainer>
      );
      const patterns = [...container.querySelectorAll("pattern")];
      expect(patterns.map((p) => p.id)).toEqual(["lapis-pattern-chart-sales-desktop", "lapis-pattern-chart-sales-mobile"]);
      expect(patterns.map((p) => p.getAttribute("data-pattern"))).toEqual(["diagonal", "dots"]);
      expect(patterns[0]?.querySelector("rect")).toHaveAttribute("fill", "var(--color-desktop)");
      expect(patterns[1]?.querySelector("rect")).toHaveAttribute("fill", "var(--color-mobile)");
      expect(container.querySelector("[data-slot=chart-patterns]")).toHaveAttribute("aria-hidden", "true");
    });

    it("maps each key to its pattern through a --pattern-<key> variable", () => {
      const { container } = render(
        <ChartContainer id="sales" config={config} patterns>
          <BarChart data={data} />
        </ChartContainer>
      );
      const css = container.querySelector("style")?.innerHTML ?? "";
      expect(css).toContain("--pattern-desktop: url(#lapis-pattern-chart-sales-desktop);");
      expect(css).toContain("--pattern-mobile: url(#lapis-pattern-chart-sales-mobile);");
      expect(chartPattern("desktop")).toBe("var(--pattern-desktop)");
    });

    it("gives every instance unique pattern ids", () => {
      const { container } = render(
        <>
          <ChartContainer config={config} patterns>
            <BarChart data={data} />
          </ChartContainer>
          <ChartContainer config={config} patterns>
            <BarChart data={data} />
          </ChartContainer>
        </>
      );
      const ids = [...container.querySelectorAll("pattern")].map((p) => p.id);
      expect(ids).toHaveLength(4);
      expect(new Set(ids).size).toBe(4);
      for (const id of ids) expect(id).toMatch(/^lapis-pattern-chart-[\w-]+-(desktop|mobile)$/);
    });
  });

  describe("chartMarkers", () => {
    const renderMarker = (marker: ReactElement) => render(<svg>{marker}</svg>).container;

    it.each([
      ["circle", "circle"],
      ["square", "path"],
      ["triangle", "path"],
      ["diamond", "path"],
    ] as const)("%s draws a %s filled with the series color and a 2px surface ring", (shape, tag) => {
      const container = renderMarker(chartMarkers[shape]({ cx: 10, cy: 10, stroke: "var(--color-api)" }));
      const el = container.querySelector(`[data-marker=${shape}]`);
      expect(el?.tagName.toLowerCase()).toBe(tag);
      expect(el).toHaveAttribute("fill", "var(--color-api)");
      expect(el).toHaveAttribute("stroke", "var(--background)");
      expect(el).toHaveAttribute("stroke-width", "2");
    });

    it("renders an empty group for a missing point", () => {
      const container = renderMarker(chartMarkers.square({ cx: undefined, cy: 10, stroke: "red" }));
      expect(container.querySelector("[data-marker]")).toBeNull();
    });

    it("keeps markers at least 8px across", () => {
      const container = renderMarker(chartMarkers.circle({ cx: 10, cy: 10, r: 2, stroke: "red" }));
      expect(container.querySelector("circle")).toHaveAttribute("r", "4");
    });
  });
});
