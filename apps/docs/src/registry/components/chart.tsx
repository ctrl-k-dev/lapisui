import { AreaChart } from "@ctrl-k/lapis-react/components/area-chart"
import { BarChart } from "@ctrl-k/lapis-react/components/bar-chart"
import { DonutChart } from "@ctrl-k/lapis-react/components/donut-chart"
import { LineChart } from "@ctrl-k/lapis-react/components/line-chart"

import { BROWSERS, LATENCY, STORAGE, VISITORS, dataCode } from "../chart-data"
import { defineComponent, defineScenario, expr, jsx } from "../define"

export const chartDoc = defineComponent({
  slug: "chart",
  name: "Chart",
  description: "Start here to pick a bar, line, area or donut chart.",
  category: "Data display",
  tags: ["chart", "graph", "plot", "data visualization", "dataviz", "bar", "line", "area", "donut"],
  importPath: "@ctrl-k/lapis",
  imports: ["BarChart", "LineChart", "AreaChart", "DonutChart"],
  usage: [
    "Use `BarChart`, `LineChart`, `AreaChart` or `DonutChart` whenever one of them fits. They take rows and the names of the columns, and add the axes, legend, tooltip, accessible name and data table. Each has its own page with all its props.",
    "To compare amounts across categories, or rank them, use [`BarChart`](/components/bar-chart).",
    "To show change over time, use [`LineChart`](/components/line-chart).",
    "To show a total and its parts over time, use [`AreaChart`](/components/area-chart).",
    "To show the parts of one total, in five slices or fewer, use [`DonutChart`](/components/donut-chart).",
    "To mark a target, a limit or an event on a bar, line or area chart, use `referenceLines`.",
    "Lines differ by dash and marker, and donut slices are labeled. Set `patterns` on bar, area and donut charts to add a texture to each color.",
    "For a chart that none of the four can draw, such as a radar chart, use a chart library directly: color it with `--chart-1` to `--chart-5`, and give it a name and a data table.",
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Bar chart",
      description: "BarChart compares amounts across categories.",
      controls: [],
      render: () => (
        <div className="w-full max-w-xl">
          <BarChart
            title="Monthly visitors"
            description="New visitors rose from 1,240 in January to 2,050 in June."
            data={VISITORS}
            category="month"
            series={["new", "returning"]}
          />
        </div>
      ),
      code: () =>
        [
          dataCode("visitors", VISITORS),
          "",
          jsx("BarChart", {
            title: "Monthly visitors",
            description: "New visitors rose from 1,240 in January to 2,050 in June.",
            data: expr("visitors"),
            category: "month",
            series: expr(`["new", "returning"]`),
          }),
        ].join("\n"),
    }),
    defineScenario({
      id: "line",
      name: "Line chart",
      description: "LineChart shows change over time.",
      controls: [],
      render: () => (
        <div className="w-full max-w-xl">
          <LineChart
            title="p95 latency by service"
            description="Checkout is the slowest service every day. It peaked at 342 ms on Thursday."
            data={LATENCY}
            category="day"
            series={[{ key: "api", label: "API" }, "search", "checkout"]}
            valueFormat={{ style: "unit", unit: "millisecond" }}
          />
        </div>
      ),
      code: () =>
        [
          dataCode("latency", LATENCY),
          "",
          jsx("LineChart", {
            title: "p95 latency by service",
            description: "Checkout is the slowest service every day. It peaked at 342 ms on Thursday.",
            data: expr("latency"),
            category: "day",
            series: expr(`[{ key: "api", label: "API" }, "search", "checkout"]`),
            valueFormat: expr(`{ style: "unit", unit: "millisecond" }`),
          }),
        ].join("\n"),
    }),
    defineScenario({
      id: "area",
      name: "Area chart",
      description: "AreaChart shows a total and its parts over time.",
      controls: [],
      render: () => (
        <div className="w-full max-w-xl">
          <AreaChart
            title="Storage used by file type"
            description="Total storage grew from 12.1 TB to 22.1 TB. Video is the largest share."
            data={STORAGE}
            category="quarter"
            series={["images", "video", "documents"]}
            valueFormat={{ style: "unit", unit: "terabyte", maximumFractionDigits: 1 }}
          />
        </div>
      ),
      code: () =>
        [
          dataCode("storage", STORAGE),
          "",
          jsx("AreaChart", {
            title: "Storage used by file type",
            description: "Total storage grew from 12.1 TB to 22.1 TB. Video is the largest share.",
            data: expr("storage"),
            category: "quarter",
            series: expr(`["images", "video", "documents"]`),
            valueFormat: expr(`{ style: "unit", unit: "terabyte", maximumFractionDigits: 1 }`),
          }),
        ].join("\n"),
    }),
    defineScenario({
      id: "donut",
      name: "Donut chart",
      description: "DonutChart shows the parts of one total.",
      controls: [],
      render: () => (
        <div className="w-full max-w-xl">
          <DonutChart
            title="Visitors by browser"
            description="Chrome brings in 4,620 of 9,500 visitors, about half."
            data={BROWSERS}
            category="browser"
            value="visitors"
          />
        </div>
      ),
      code: () =>
        [
          dataCode("browsers", BROWSERS),
          "",
          jsx("DonutChart", {
            title: "Visitors by browser",
            description: "Chrome brings in 4,620 of 9,500 visitors, about half.",
            data: expr("browsers"),
            category: "browser",
            value: "visitors",
          }),
        ].join("\n"),
    }),
    defineScenario({
      id: "cvd-safe",
      name: "Patterns",
      description: "The patterns prop adds a texture to each color, for grayscale prints and for people who can't tell the colors apart. Bar and area charts take it too.",
      controls: [],
      render: () => (
        <div className="w-full max-w-xl">
          <DonutChart
            title="Visitors by browser"
            description="Chrome brings in 4,620 of 9,500 visitors, about half."
            data={BROWSERS}
            category="browser"
            value="visitors"
            patterns
          />
        </div>
      ),
      code: () =>
        [
          dataCode("browsers", BROWSERS),
          "",
          jsx("DonutChart", {
            title: "Visitors by browser",
            description: "Chrome brings in 4,620 of 9,500 visitors, about half.",
            data: expr("browsers"),
            category: "browser",
            value: "visitors",
            patterns: true,
          }),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves to the plot, which shows a focus outline. Each chart is one tab stop." },
      { key: "ArrowLeft / ArrowRight", action: "With the plot focused, moves the tooltip to the previous or next point. Not on pies and donuts." },
      { key: "ArrowUp / ArrowDown", action: "The same, in a bar chart with `orientation=\"horizontal\"`." },
      { key: "Escape", action: "Hides the tooltip. Focus stays on the plot." },
    ],
    aria: [
      "Each chart is a named `<figure>` with a visually hidden data table and one tab stop.",
      "Screen readers can't read the bars, lines or slices, and the tooltip does not announce values. The table has them.",
    ],
    notes: [
      "WCAG 1.1.1 Non-text Content: state the takeaway in words, in `description`.",
      "WCAG 1.4.1 Use of Color: the five chart colors stay apart under simulated protanopia, deuteranopia and tritanopia, as the [Colors](/foundations/colors) page shows. Some pairs still look alike in grayscale, so lines also differ by dash and marker, slices are labeled, and `patterns` adds a texture.",
      "WCAG 1.4.10 Reflow: in a narrow donut chart, values without room beside their slice move to the legend.",
      "WCAG 1.4.11 Non-text Contrast: `--chart-1` to `--chart-5` reach 3:1 against the background in both themes.",
      "WCAG 1.4.13 Content on Hover or Focus: the tooltip of a pie or donut stays open while the pointer is on it, and Escape closes it. In bar, line and area charts it follows the pointer across the whole plot.",
      "WCAG 2.3.3 Animation from Interactions: the charts don't animate on entry.",
    ],
  },
})
