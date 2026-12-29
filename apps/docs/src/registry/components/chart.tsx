import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts"

import { AreaChart } from "@ctrl-k/lapis-react/components/area-chart"
import { BarChart } from "@ctrl-k/lapis-react/components/bar-chart"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  chartMarkers,
  chartPattern,
  type ChartConfig,
} from "@ctrl-k/lapis-react/components/chart"
import { DonutChart } from "@ctrl-k/lapis-react/components/donut-chart"
import { LineChart } from "@ctrl-k/lapis-react/components/line-chart"

import { BROWSERS, LATENCY, STORAGE, VISITORS, dataCode } from "../chart-data"
import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const SIGNUPS = [
  { month: "Jan", signups: 320, plan: 300 },
  { month: "Feb", signups: 345, plan: 340 },
  { month: "Mar", signups: 362, plan: 380 },
  { month: "Apr", signups: 398, plan: 420 },
  { month: "May", signups: 471, plan: 460 },
  { month: "Jun", signups: 538, plan: 500 },
]

const signupsConfig = {
  signups: { label: "Signups", color: "var(--chart-1)" },
  plan: { label: "Plan", color: "var(--chart-2)", marker: "circle" },
} satisfies ChartConfig

export const chartDoc = defineComponent({
  slug: "chart",
  name: "Chart",
  description: "Start here to pick a bar, line, area or donut chart. Also has the parts for a chart none of the four can draw.",
  category: "Data display",
  tags: ["chart", "graph", "plot", "data visualization", "dataviz", "recharts", "custom", "combo", "radar"],
  importPath: "@ctrl-k/lapis",
  subpath: "chart",
  imports: [
    "ChartContainer",
    "ChartTooltip",
    "ChartTooltipContent",
    "ChartLegend",
    "ChartLegendContent",
    "chartPattern",
    "chartMarkers",
    "type ChartConfig",
  ],
  usage: [
    "Use `BarChart`, `LineChart`, `AreaChart` or `DonutChart` whenever one of them fits. They take rows and the names of the columns, and add the axes, legend, tooltip, accessible name and data table. Each has its own page with all its props.",
    "To compare amounts across categories, or rank them, use [`BarChart`](/components/bar-chart).",
    "To show change over time, use [`LineChart`](/components/line-chart).",
    "To show a total and its parts over time, use [`AreaChart`](/components/area-chart).",
    "To show the parts of one total, in five slices or fewer, use [`DonutChart`](/components/donut-chart).",
    "To mark a threshold, pass a Recharts `ReferenceLine` as a child of the bar, line or area chart. That does not need a custom chart.",
    "Lines differ by dash and marker, and donut slices are labeled. Set `patterns` on bar, area and donut charts to add a texture to each color.",
    "Build a custom chart only if none of the four fits, such as bars with a line, or a radar chart. The rules below are only for custom charts.",
    "Custom: put the Recharts chart inside `ChartContainer`, and set its height with `className`, such as `h-64 w-full`.",
    "Custom: give each series a `label` and a `color` in `ChartConfig`, and draw it with `var(--color-<key>)`. Use `--chart-1` to `--chart-5` in order and don't repeat them.",
    "Custom: name the chart with `aria-label` or `aria-labelledby` on `ChartContainer`, and put the same numbers in a table.",
    "Custom: tell series apart by more than color. Use a different kind of mark, `chartPattern(key)` as the `fill` with `patterns` on `ChartContainer`, or a `chartMarkers` shape as the `dot`, with the same `marker` in the config so the legend shows it.",
    "Custom: set `isAnimationActive={false}` on every mark. Keep one value axis, horizontal grid lines only, and bars at most 24px wide.",
  ],
  anatomy: [
    { name: "ChartContainer", description: "Wraps one Recharts chart. Sets the colors from the config as CSS variables, sizes the chart, and passes `aria-label` and `aria-labelledby` on to the chart surface." },
    { name: "ChartConfig", description: "Type for the `config` object: one entry per series key with `label`, and `color` or a per-theme `theme` map. `marker` sets the shape in the legend." },
    { name: "ChartTooltip / ChartTooltipContent", description: "Recharts `Tooltip`, and its content with labels and colors from the config." },
    { name: "ChartLegend / ChartLegendContent", description: "Recharts `Legend`, and its content with a swatch or marker and the label of each series. For a pie, `valueKey` names the column to write after each label, and `valueFormatter` formats it." },
    { name: "ChartStyle", description: "The `<style>` tag that `ChartContainer` renders. Exported for custom containers." },
    { name: "chartPattern(key)", description: "The `fill` for a patterned mark. Needs `<ChartContainer patterns>`." },
    { name: "chartMarkers", description: "Shapes for `dot` and `activeDot`: `circle`, `square`, `triangle`, `diamond`." },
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
    defineScenario({
      id: "custom",
      name: "Custom chart",
      description: "Only if none of the four fits. Bars with a line, built from Recharts parts in ChartContainer, with the name, table and second cue added by hand.",
      controls: [
        control.boolean("patterns", "Patterns", false, {
          description: "Makes a pattern for each color in the config. Use it with `fill={chartPattern(key)}` on the mark.",
          propType: "boolean",
        }),
      ],
      render: (p) => (
        <figure className="flex w-full max-w-xl flex-col gap-3">
          <figcaption className="flex flex-col gap-1">
            <span className="text-sm font-medium">Monthly signups and plan</span>
            <span className="text-xs text-muted-foreground">Signups passed the plan in May and June, after two months below it.</span>
          </figcaption>
          <ChartContainer config={signupsConfig} aria-label="Monthly signups and plan" className="h-64 w-full" patterns={p.patterns}>
            <ComposedChart data={SIGNUPS}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis width="auto" tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend itemSorter={null} content={<ChartLegendContent />} />
              <Bar
                dataKey="signups"
                fill={p.patterns ? chartPattern("signups") : "var(--color-signups)"}
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
                isAnimationActive={false}
              />
              <Line
                dataKey="plan"
                stroke="var(--color-plan)"
                strokeWidth={2}
                dot={chartMarkers.circle}
                activeDot={chartMarkers.circle}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ChartContainer>
          <div className="sr-only">
            <table>
              <caption>Monthly signups and plan</caption>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">Signups</th>
                  <th scope="col">Plan</th>
                </tr>
              </thead>
              <tbody>
                {SIGNUPS.map((row) => (
                  <tr key={row.month}>
                    <th scope="row">{row.month}</th>
                    <td>{row.signups}</td>
                    <td>{row.plan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </figure>
      ),
      code: (p) => `// Only for a chart that the bar, line, area and donut charts can't draw.
${dataCode("data", SIGNUPS)}

const chartConfig = {
  signups: { label: "Signups", color: "var(--chart-1)" },
  plan: { label: "Plan", color: "var(--chart-2)", marker: "circle" },
} satisfies ChartConfig

<figure className="flex w-full max-w-xl flex-col gap-3">
  <figcaption className="flex flex-col gap-1">
    <span className="text-sm font-medium">Monthly signups and plan</span>
    <span className="text-xs text-muted-foreground">Signups passed the plan in May and June, after two months below it.</span>
  </figcaption>
  <ChartContainer config={chartConfig} aria-label="Monthly signups and plan" className="h-64 w-full"${p.patterns ? " patterns" : ""}>
    <ComposedChart data={data}>
      <CartesianGrid vertical={false} />
      <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
      <YAxis width="auto" tickLine={false} axisLine={false} />
      <ChartTooltip content={<ChartTooltipContent />} />
      <ChartLegend itemSorter={null} content={<ChartLegendContent />} />
      <Bar
        dataKey="signups"
        fill=${p.patterns ? `{chartPattern("signups")}` : `"var(--color-signups)"`}
        radius={[4, 4, 0, 0]}
        maxBarSize={24}
        isAnimationActive={false}
      />
      <Line
        dataKey="plan"
        stroke="var(--color-plan)"
        strokeWidth={2}
        dot={chartMarkers.circle}
        activeDot={chartMarkers.circle}
        isAnimationActive={false}
      />
    </ComposedChart>
  </ChartContainer>
  <div className="sr-only">
    <table>
      <caption>Monthly signups and plan</caption>
      <thead>
        <tr>
          <th scope="col">Month</th>
          <th scope="col">Signups</th>
          <th scope="col">Plan</th>
        </tr>
      </thead>
      <tbody>
        {data.map((row) => (
          <tr key={row.month}>
            <th scope="row">{row.month}</th>
            <td>{row.signups}</td>
            <td>{row.plan}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
</figure>`,
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves to the plot, which shows a focus outline. Each chart is one tab stop." },
      { key: "ArrowLeft / ArrowRight", action: "With the plot focused, moves the tooltip to the previous or next point. Recharts does not do this for pies and donuts." },
      { key: "Escape", action: "Hides the tooltip. Focus stays on the plot." },
    ],
    aria: [
      "`BarChart`, `LineChart`, `AreaChart` and `DonutChart` add the name, the data table and the single tab stop for you. The other points in this list are for custom charts.",
      "The plot has `role=\"application\"` and needs a name. Pass `aria-label` or `aria-labelledby` to `ChartContainer`, which puts it on the plot. A name set on the Recharts chart wins. If you wrap the chart in your own component, pass the ARIA props on.",
      "Screen readers can't read the bars, lines or slices, and the tooltip does not announce values. Put the numbers in a table: visible, behind a \"Show data\" toggle, or in an `sr-only` wrapper.",
      "`Pie` adds a second tab stop that does nothing. Set `rootTabIndex={-1}` on it.",
    ],
    notes: [
      "WCAG 1.1.1 Non-text Content: state the takeaway in words, in `description` or a caption. A custom chart also needs the numbers in a [Table](/components/table) or a hidden one.",
      "WCAG 1.4.1 Use of Color: the five chart colors stay apart under simulated protanopia, deuteranopia and tritanopia, as the [Colors](/foundations/colors) page shows. Some pairs still look alike in grayscale, so add a second cue: a pattern, marker, dash, label or a different kind of mark.",
      "WCAG 1.4.10 Reflow: a narrow chart cuts off labels beside a pie. `DonutChart` moves values without room to the legend. In a custom pie, hide the labels there and set `valueKey` on `ChartLegendContent`.",
      "WCAG 1.4.11 Non-text Contrast: `--chart-1` to `--chart-5` reach 3:1 against the background in both themes. Your own colors must too.",
      "WCAG 1.4.3 Contrast: draw text in a custom chart with `fill-foreground` or `fill-muted-foreground`, never the series color.",
      "WCAG 1.4.13 Content on Hover or Focus: the tooltip of a pie or donut stays open while the pointer is on it, and Escape closes it. In bar, line and area charts it follows the pointer across the whole plot.",
      "WCAG 2.3.3 Animation from Interactions: the four components don't animate on entry. In a custom chart, set `isAnimationActive={false}` on every mark.",
    ],
  },
})
