import { render } from "@testing-library/react";
import { Bar, BarChart, XAxis } from "recharts";
import { describe, expect, it } from "vitest";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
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
});
