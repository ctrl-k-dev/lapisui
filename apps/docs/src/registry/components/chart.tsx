import type { ReactNode } from "react"
import type { PieLabelRenderProps } from "recharts"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Label,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts"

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

import { LANGUAGES, LATENCY, STORAGE, VISITORS, dataCode } from "../chart-data"
import { control, defineComponent, defineScenario } from "../define"

/* ------------------------------------------------------------------ */
/* Sample data (static so previews are deterministic)                  */
/* ------------------------------------------------------------------ */

const visitorsConfig = {
  new: { label: "New", color: "var(--chart-1)" },
  returning: { label: "Returning", color: "var(--chart-2)" },
} satisfies ChartConfig

const latencyConfig = {
  api: { label: "API", color: "var(--chart-1)", marker: "circle" },
  search: { label: "Search", color: "var(--chart-2)", marker: "square" },
  checkout: { label: "Checkout", color: "var(--chart-3)", marker: "triangle" },
} satisfies ChartConfig

/** One dash pattern per line series, so lines differ by more than color. */
const LATENCY_DASHES = { api: undefined, search: "6 3", checkout: "2 3" } as const

const storageConfig = {
  images: { label: "Images", color: "var(--chart-1)", marker: "circle" },
  video: { label: "Video", color: "var(--chart-2)", marker: "square" },
  documents: { label: "Documents", color: "var(--chart-3)", marker: "triangle" },
} satisfies ChartConfig

const BROWSERS = [
  { browser: "chrome", visitors: 4620, fill: "var(--color-chrome)" },
  { browser: "safari", visitors: 2310, fill: "var(--color-safari)" },
  { browser: "firefox", visitors: 1180, fill: "var(--color-firefox)" },
  { browser: "edge", visitors: 940, fill: "var(--color-edge)" },
  { browser: "other", visitors: 450, fill: "var(--color-other)" },
]
const BROWSER_TOTAL = BROWSERS.reduce((sum, row) => sum + row.visitors, 0)

const browsersConfig = {
  visitors: { label: "Visitors" },
  chrome: { label: "Chrome", color: "var(--chart-1)" },
  safari: { label: "Safari", color: "var(--chart-2)" },
  firefox: { label: "Firefox", color: "var(--chart-3)" },
  edge: { label: "Edge", color: "var(--chart-4)" },
  other: { label: "Other", color: "var(--chart-5)" },
} satisfies ChartConfig

const TICKETS = [
  { channel: "email", tickets: 1840, fill: chartPattern("email") },
  { channel: "chat", tickets: 1320, fill: chartPattern("chat") },
  { channel: "phone", tickets: 760, fill: chartPattern("phone") },
  { channel: "forum", tickets: 540, fill: chartPattern("forum") },
  { channel: "social", tickets: 310, fill: chartPattern("social") },
]

const ticketsConfig = {
  tickets: { label: "Tickets" },
  email: { label: "Email", color: "var(--chart-1)" },
  chat: { label: "Chat", color: "var(--chart-2)" },
  phone: { label: "Phone", color: "var(--chart-3)" },
  forum: { label: "Forum", color: "var(--chart-4)" },
  social: { label: "Social", color: "var(--chart-5)" },
} satisfies ChartConfig

const languagesConfig = {
  repos: { label: "Repositories", color: "var(--chart-1)" },
} satisfies ChartConfig

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const compact = (value: number) =>
  value >= 1000 ? `${(value / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })}K` : String(value)

/**
 * Direct label for a pie slice: the series label and its value, at the end of
 * a leader line. Text uses text tokens, never the slice color. A narrow chart
 * would cut the labels off, so there the legend has the values (PIE_LEGEND_CLASS).
 */
function pieLabel(config: ChartConfig, nameKey: string) {
  return function PieSliceLabel(props: PieLabelRenderProps) {
    const { x, y, textAnchor, value } = props
    const key = String((props.payload as Record<string, unknown> | undefined)?.[nameKey] ?? props.name)
    return (
      <text x={x} y={y} textAnchor={textAnchor} dominantBaseline="central" className="fill-foreground text-xs @max-sm:hidden">
        <tspan className="fill-muted-foreground">{config[key]?.label ?? key}</tspan>
        <tspan dx={4} className="font-medium tabular-nums">
          {Number(value).toLocaleString("en-US")}
        </tspan>
      </text>
    )
  }
}

const PIE_LABEL_CODE = [
  "const renderLabel = ({ x, y, textAnchor, value, payload }: PieLabelRenderProps) => (",
  `  <text x={x} y={y} textAnchor={textAnchor} dominantBaseline="central" className="fill-foreground text-xs @max-sm:hidden">`,
  `    <tspan className="fill-muted-foreground">{chartConfig[payload.KEY].label}</tspan>`,
  `    <tspan dx={4} className="font-medium tabular-nums">{value.toLocaleString()}</tspan>`,
  "  </text>",
  ")",
]

/** A figure with a visible title and a text summary of the data (the chart's text alternative). */
function ChartFigure({ title, summary, children }: { title: string; summary: string; children: ReactNode }) {
  return (
    <figure className="flex w-full max-w-xl flex-col gap-3">
      <figcaption className="flex flex-col gap-1">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">{summary}</span>
      </figcaption>
      {children}
    </figure>
  )
}

/** The plotted values as a table for screen readers. The wrapper keeps a wide table from growing the page. */
function ChartData({ title, rowKey, rowHeader, config, rows }: ChartDataProps) {
  const series = Object.entries(config)
  return (
    <div className="sr-only">
      <table>
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">{rowHeader}</th>
            {series.map(([key, { label }]) => (
              <th key={key} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[rowKey]}>
              <th scope="row">{row[rowKey]}</th>
              {series.map(([key]) => (
                <td key={key}>{row[key]?.toLocaleString("en-US")}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

type ChartDataProps = {
  title: string
  /** The column that names each row, and its header. */
  rowKey: string
  rowHeader: string
  config: ChartConfig
  rows: readonly Record<string, string | number>[]
}

const TABLE_CODE = ({ title, rowKey, rowHeader, config }: Omit<ChartDataProps, "rows">) =>
  [
    `<div className="sr-only">`,
    `  <table>`,
    `    <caption>${title}</caption>`,
    `    <thead>`,
    `      <tr>`,
    `        <th scope="col">${rowHeader}</th>`,
    ...Object.values(config).map(({ label }) => `        <th scope="col">${String(label)}</th>`),
    `      </tr>`,
    `    </thead>`,
    `    <tbody>`,
    `      {data.map((row) => (`,
    `        <tr key={row.${rowKey}}>`,
    `          <th scope="row">{row.${rowKey}}</th>`,
    ...Object.keys(config).map((key) => `          <td>{row.${key}.toLocaleString()}</td>`),
    `        </tr>`,
    `      ))}`,
    `    </tbody>`,
    `  </table>`,
    `</div>`,
  ].join("\n")

const FIGURE_CODE = (title: string, summary: string, body: string) =>
  [
    `<figure className="flex w-full max-w-xl flex-col gap-3">`,
    `  <figcaption className="flex flex-col gap-1">`,
    `    <span className="text-sm font-medium">${title}</span>`,
    `    <span className="text-xs text-muted-foreground">`,
    `      ${summary}`,
    `    </span>`,
    `  </figcaption>`,
    body
      .split("\n")
      .map((line) => `  ${line}`)
      .join("\n"),
    `</figure>`,
  ].join("\n")

const configCode = (name: string, config: ChartConfig) =>
  `const ${name} = {\n${Object.entries(config)
    .map(([key, value]) => {
      const parts = [`label: ${JSON.stringify(value.label)}`]
      if (value.color) parts.push(`color: ${JSON.stringify(value.color)}`)
      if ("marker" in value && value.marker) parts.push(`marker: ${JSON.stringify(value.marker)}`)
      return `  ${key}: { ${parts.join(", ")} },`
    })
    .join("\n")}\n} satisfies ChartConfig`

const CHART_CLASS = "h-64 w-full max-w-xl"
/** Pies with direct labels need room above and below for the leader lines. */
const PIE_CLASS = "@container h-80 w-full max-w-xl"
const PIE_LABEL_LINE_CLASS = "stroke-muted-foreground @max-sm:hidden"
/** Values go in the legend only where the slices have no labels. */
const PIE_LEGEND_CLASS = "@sm:**:data-[slot=chart-legend-value]:hidden"

const pieLegendCode = (nameKey: string, valueKey: string, labels: boolean) => [
  `    <ChartLegend`,
  `      itemSorter={null}`,
  `      content={`,
  `        <ChartLegendContent`,
  `          nameKey="${nameKey}"`,
  `          valueKey="${valueKey}"`,
  ...(labels ? [`          className="${PIE_LEGEND_CLASS}"`] : []),
  `        />`,
  `      }`,
  `    />`,
]

/* ------------------------------------------------------------------ */
/* Doc                                                                 */
/* ------------------------------------------------------------------ */

const VISITORS_SUMMARY =
  "New visitors rose from 1,240 in January to 2,050 in June; returning visitors grew from 860 to 1,420."
const LATENCY_SUMMARY =
  "Checkout is the slowest service all week (264 to 342 ms, peaking Thursday). API stays fastest at 148 to 205 ms."
const STORAGE_SUMMARY =
  "Total storage grew from 12.1 TB in Q1 2025 to 22.1 TB in Q2 2026. Video is the largest and fastest-growing share."
const BROWSERS_SUMMARY =
  "Chrome accounts for half of 9,500 visitors (4,620). Safari has 2,310, Firefox 1,180, Edge 940 and other browsers 450."
const TICKETS_SUMMARY =
  "Email brings in 1,840 of 4,770 support tickets, then chat 1,320, phone 760, forum 540 and social 310."
const LANGUAGES_SUMMARY =
  "TypeScript leads with 412 repositories, then Python 318, Go 196, Rust 141, Java 87 and Ruby 42."

export const chartDoc = defineComponent({
  slug: "chart",
  name: "Chart",
  description: "Bar, line, area and pie charts built on Recharts, themed with the Lapis chart tokens.",
  category: "Data display",
  tags: ["chart", "graph", "plot", "data visualization", "dataviz", "recharts", "bar", "line", "area", "pie", "donut"],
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
    "Start with `BarChart`, `LineChart`, `AreaChart` or `DonutChart`. They take rows and the names of the columns, and apply the rules below for you. Use this page for charts they don't cover, or to compose a chart yourself. There is a page for each of the four.",
    "Compose Recharts primitives (`BarChart`, `LineChart`, `AreaChart`, `PieChart`) inside `ChartContainer`. It wraps them in a `ResponsiveContainer` and themes axes, grid and tooltip cursor.",
    "Describe every series once in a `ChartConfig`: a `label` for the tooltip and legend, and a `color`. `ChartContainer` turns each entry into a scoped `--color-<key>` variable, so marks use `fill=\"var(--color-desktop)\"`.",
    "Use the `--chart-1` to `--chart-5` tokens in order and never cycle them. They are five distinct hues, each at least 3:1 against the background in both themes. With more than five series, fold the tail into \"Other\" or split into small multiples.",
    "Color follows the series, not its rank: if a filter hides a series, the others keep their colors. A single series uses `--chart-1` and needs no legend; the title names it.",
    "Never rely on color alone. The chart tokens are tuned to stay apart under protanopia, deuteranopia and tritanopia, but about 1 in 12 men see color differently and charts get printed in grayscale. Add a second cue: `patterns` for filled marks, marker shapes and dashes for lines, direct labels for slices.",
    "`<ChartContainer patterns>` adds one SVG pattern per colored config key (diagonal hatch, dots, crosshatch, horizontal lines, dense diagonal, in series order) and exposes it as `--pattern-<key>`. Use `fill={chartPattern(\"desktop\")}` on a `Bar`, `Area` or pie `Cell`. The legend swatch picks up the pattern.",
    "For lines, give each series a `marker` in its config entry and pass the matching `chartMarkers` shape (`circle`, `square`, `triangle`, `diamond`) as `dot`; vary `strokeDasharray` too. The legend draws the marker shape.",
    "`ChartContainer` needs a height. Set it with `className` (for example `h-64 w-full`); otherwise it falls back to `aspect-video`.",
    "Pick the form from the data's job: bars for comparing amounts, lines for change over time, stacked areas for a total split into parts, donuts only for part-to-whole with six or fewer slices.",
    "Keep marks thin and chrome quiet: horizontal grid lines only, no dashed rules, bars capped with `maxBarSize`, lines 2px. Label values selectively, never on every point.",
    "Always pair a chart with a text alternative: a caption that states the takeaway, plus the numbers in a Table or list for anyone who cannot read the graphic.",
    "Name every chart: pass `aria-label`, or `aria-labelledby` with the id of a visible title, to `ChartContainer`.",
  ],
  anatomy: [
    { name: "ChartContainer", description: "Root `div` with `data-slot=\"chart\"`. Injects config colors as CSS variables and renders a Recharts `ResponsiveContainer`. Passes `aria-label` and `aria-labelledby` on to the chart surface inside." },
    { name: "ChartConfig", description: "Type for the `config` object: one entry per series key with `label`, and `color` or a per-theme `theme` map." },
    { name: "ChartTooltip / ChartTooltipContent", description: "Recharts `Tooltip` and a styled content component that reads labels and colors from the config." },
    { name: "ChartLegend / ChartLegendContent", description: "Recharts `Legend` and a styled legend that shows a swatch and the config label per series. For a pie, `valueKey` names the column to write after each label, and `valueFormatter` formats it." },
    { name: "ChartStyle", description: "The `<style>` tag that `ChartContainer` renders. Exported for custom containers." },
    { name: "chartPattern(key)", description: "Returns `var(--pattern-<key>)`, the `fill` for a patterned mark. Needs `<ChartContainer patterns>`; pattern ids are unique per chart instance." },
    { name: "chartMarkers", description: "Marker renderers for `Line`/`Area` `dot` and `activeDot`: `circle`, `square`, `triangle`, `diamond`. 8px, filled with the series color, with a 2px ring in the background color." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Bar chart",
      description: "Monthly visitors split into new and returning, grouped or stacked.",
      controls: [
        control.boolean("showGrid", "Grid", true, {
          description: "Not a prop: renders a `CartesianGrid` with horizontal lines only.",
          propType: "—",
        }),
        control.boolean("showLegend", "Legend", true, {
          description: "Not a prop: renders `ChartLegend` with `ChartLegendContent`.",
          propType: "—",
        }),
        control.boolean("stacked", "Stacked", false, {
          description: "Not a prop: gives both `Bar`s the same `stackId`.",
          propType: "—",
        }),
        control.boolean("patterns", "Patterns", true, {
          description: "The `patterns` prop of `ChartContainer`. Fills each `Bar` with `chartPattern(key)` so series differ by texture as well as color.",
          propType: "boolean",
        }),
      ],
      render: (p) => (
        <ChartFigure title="Monthly visitors, January to June" summary={VISITORS_SUMMARY}>
          <ChartContainer config={visitorsConfig} aria-label="Monthly visitors, January to June" className={CHART_CLASS} patterns={p.patterns}>
            <BarChart data={VISITORS} margin={{ left: 0, right: 8 }}>
              {p.showGrid && <CartesianGrid vertical={false} />}
              <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} width={40} ticks={[0, 500, 1000, 1500, 2000, 2500]} tickFormatter={compact} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              {p.showLegend && <ChartLegend itemSorter={null} content={<ChartLegendContent />} />}
              <Bar
                dataKey="new"
                fill={p.patterns ? chartPattern("new") : "var(--color-new)"}
                stackId={p.stacked ? "visitors" : undefined}
                radius={p.stacked ? 0 : [4, 4, 0, 0]}
                stroke={p.stacked ? "var(--background)" : undefined}
                strokeWidth={p.stacked ? 2 : 0}
                maxBarSize={24}
                isAnimationActive={false}
              />
              <Bar
                dataKey="returning"
                fill={p.patterns ? chartPattern("returning") : "var(--color-returning)"}
                stackId={p.stacked ? "visitors" : undefined}
                radius={[4, 4, 0, 0]}
                stroke={p.stacked ? "var(--background)" : undefined}
                strokeWidth={p.stacked ? 2 : 0}
                maxBarSize={24}
                isAnimationActive={false}
              />
            </BarChart>
          </ChartContainer>
          <ChartData title="Monthly visitors, January to June" rowKey="month" rowHeader="Month" config={visitorsConfig} rows={VISITORS} />
        </ChartFigure>
      ),
      code: (p) => {
        const stack = p.stacked ? ` stackId="visitors" stroke="var(--background)" strokeWidth={2}` : ""
        const fill = (key: string) => (p.patterns ? `{chartPattern("${key}")}` : `"var(--color-${key})"`)
        return [
          dataCode("data", VISITORS),
          "",
          configCode("chartConfig", visitorsConfig),
          "",
          FIGURE_CODE(
            "Monthly visitors, January to June",
            VISITORS_SUMMARY,
            [
              `<ChartContainer config={chartConfig} aria-label="Monthly visitors, January to June" className="${CHART_CLASS}"${p.patterns ? " patterns" : ""}>`,
              `  <BarChart data={data} margin={{ left: 0, right: 8 }}>`,
              p.showGrid ? `    <CartesianGrid vertical={false} />` : null,
              `    <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />`,
              `    <YAxis tickLine={false} axisLine={false} width={40} ticks={[0, 500, 1000, 1500, 2000, 2500]} />`,
              `    <ChartTooltip cursor={false} content={<ChartTooltipContent />} />`,
              p.showLegend ? `    <ChartLegend itemSorter={null} content={<ChartLegendContent />} />` : null,
              `    <Bar dataKey="new" fill=${fill("new")}${stack} radius={${p.stacked ? "0" : "[4, 4, 0, 0]"}} maxBarSize={24} />`,
              `    <Bar dataKey="returning" fill=${fill("returning")}${stack} radius={[4, 4, 0, 0]} maxBarSize={24} />`,
              `  </BarChart>`,
              `</ChartContainer>`,
              TABLE_CODE({ title: "Monthly visitors, January to June", rowKey: "month", rowHeader: "Month", config: visitorsConfig }),
            ]
              .filter((line) => line !== null)
              .join("\n")
          ),
        ].join("\n")
      },
    }),
    defineScenario({
      id: "line",
      name: "Line chart",
      description: "Three services' daily p95 latency over a week.",
      controls: [
        control.boolean("dots", "Markers", true, {
          description: "Not a prop: `dot={chartMarkers[shape]}` on each `Line`, a different shape per series (circle, square, triangle). Markers are 8px with a 2px ring in the background color.",
          propType: "—",
        }),
        control.boolean("dashes", "Dashes", true, {
          description: "Not a prop: a different `strokeDasharray` per `Line` (solid, dashed, dotted), so lines differ without color.",
          propType: "—",
        }),
        control.select("curve", "Curve", ["monotone", "linear", "step"] as const, "monotone", {
          description: "The `type` prop of `Line`. Use `monotone` or `linear` for continuous measures, `step` for values that change in discrete jumps.",
          propType: `"monotone" | "linear" | "step" | …`,
        }),
      ],
      render: (p) => (
        <ChartFigure title="p95 latency by service (ms), last 7 days" summary={LATENCY_SUMMARY}>
          <ChartContainer config={latencyConfig} aria-label="p95 latency by service (ms), last 7 days" className={CHART_CLASS}>
            <LineChart data={LATENCY} margin={{ left: 0, right: 12, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} width={40} />
              <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
              <ChartLegend itemSorter={null} content={<ChartLegendContent />} />
              {(Object.keys(latencyConfig) as (keyof typeof latencyConfig)[]).map((key) => {
                const marker = chartMarkers[latencyConfig[key].marker]
                return (
                  <Line
                    key={key}
                    dataKey={key}
                    type={p.curve}
                    stroke={`var(--color-${key})`}
                    strokeWidth={2}
                    strokeDasharray={p.dashes ? LATENCY_DASHES[key] : undefined}
                    dot={p.dots ? marker : false}
                    activeDot={marker}
                    isAnimationActive={false}
                  />
                )
              })}
            </LineChart>
          </ChartContainer>
          <ChartData title="p95 latency by service (ms), last 7 days" rowKey="day" rowHeader="Day" config={latencyConfig} rows={LATENCY} />
        </ChartFigure>
      ),
      code: (p) => {
        const dot = p.dots ? "dot={chartMarkers[chartConfig[key].marker]}" : "dot={false}"
        return [
          dataCode("data", LATENCY),
          "",
          configCode("chartConfig", latencyConfig),
          ...(p.dashes ? ["", `const dashes = { api: undefined, search: "6 3", checkout: "2 3" }`] : []),
          "",
          FIGURE_CODE(
            "p95 latency by service (ms), last 7 days",
            LATENCY_SUMMARY,
            [
              `<ChartContainer config={chartConfig} aria-label="p95 latency by service (ms), last 7 days" className="${CHART_CLASS}">`,
              `  <LineChart data={data} margin={{ left: 0, right: 12, top: 8 }}>`,
              `    <CartesianGrid vertical={false} />`,
              `    <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />`,
              `    <YAxis tickLine={false} axisLine={false} width={40} />`,
              `    <ChartTooltip content={<ChartTooltipContent indicator="line" />} />`,
              `    <ChartLegend itemSorter={null} content={<ChartLegendContent />} />`,
              `    {(["api", "search", "checkout"] as const).map((key) => (`,
              `      <Line`,
              `        key={key}`,
              `        dataKey={key}`,
              `        type="${p.curve}"`,
              "        stroke={`var(--color-${key})`}",
              `        strokeWidth={2}`,
              ...(p.dashes ? ["        strokeDasharray={dashes[key]}"] : []),
              `        ${dot}`,
              "        activeDot={chartMarkers[chartConfig[key].marker]}",
              `      />`,
              `    ))}`,
              `  </LineChart>`,
              `</ChartContainer>`,
              TABLE_CODE({ title: "p95 latency by service (ms), last 7 days", rowKey: "day", rowHeader: "Day", config: latencyConfig }),
            ].join("\n")
          ),
        ].join("\n")
      },
    }),
    defineScenario({
      id: "area",
      name: "Stacked area",
      description: "Storage used per file type, stacked to show the total and each part.",
      controls: [
        control.boolean("gradient", "Gradient fill", true, {
          description: "Not a prop: fills each `Area` with an SVG `linearGradient` that fades toward the baseline instead of a flat wash. Ignored when patterns are on.",
          propType: "—",
        }),
        control.boolean("patterns", "Patterns", false, {
          description: "The `patterns` prop of `ChartContainer`. Fills each `Area` with `chartPattern(key)` at full opacity, so stacked layers differ by texture as well as by the marker on their top edge.",
          propType: "boolean",
        }),
      ],
      render: (p) => (
        <ChartFigure title="Storage used by file type (TB)" summary={STORAGE_SUMMARY}>
          <ChartContainer config={storageConfig} aria-label="Storage used by file type (TB)" className={CHART_CLASS} patterns={p.patterns}>
            <AreaChart data={STORAGE} margin={{ left: 0, right: 12, top: 8 }}>
              {p.gradient && !p.patterns && (
                <defs>
                  {Object.keys(storageConfig).map((key) => (
                    <linearGradient key={key} id={`fill-${key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={`var(--color-${key})`} stopOpacity={0.4} />
                      <stop offset="95%" stopColor={`var(--color-${key})`} stopOpacity={0.05} />
                    </linearGradient>
                  ))}
                </defs>
              )}
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="quarter"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tickFormatter={(v: string) => v.replace(" 20", " ’")}
              />
              <YAxis tickLine={false} axisLine={false} width={32} />
              <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
              <ChartLegend itemSorter={null} content={<ChartLegendContent />} />
              {(["documents", "images", "video"] as const).map((key) => (
                <Area
                  key={key}
                  dataKey={key}
                  type="monotone"
                  stackId="storage"
                  stroke={`var(--color-${key})`}
                  strokeWidth={2}
                  fill={p.patterns ? chartPattern(key) : p.gradient ? `url(#fill-${key})` : `var(--color-${key})`}
                  fillOpacity={p.patterns || p.gradient ? 1 : 0.12}
                  dot={chartMarkers[storageConfig[key].marker]}
                  activeDot={chartMarkers[storageConfig[key].marker]}
                  isAnimationActive={false}
                />
              ))}
            </AreaChart>
          </ChartContainer>
          <ChartData title="Storage used by file type (TB)" rowKey="quarter" rowHeader="Quarter" config={storageConfig} rows={STORAGE} />
        </ChartFigure>
      ),
      code: (p) => {
        const gradient = p.gradient && !p.patterns
        return [
          dataCode("data", STORAGE),
          "",
          configCode("chartConfig", storageConfig),
          "",
          FIGURE_CODE(
            "Storage used by file type (TB)",
            STORAGE_SUMMARY,
            [
              `<ChartContainer config={chartConfig} aria-label="Storage used by file type (TB)" className="${CHART_CLASS}"${p.patterns ? " patterns" : ""}>`,
              `  <AreaChart data={data} margin={{ left: 0, right: 12, top: 8 }}>`,
              ...(gradient
                ? [
                    `    <defs>`,
                    `      {Object.keys(chartConfig).map((key) => (`,
                    "        <linearGradient key={key} id={`fill-${key}`} x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">",
                    "          <stop offset=\"5%\" stopColor={`var(--color-${key})`} stopOpacity={0.4} />",
                    "          <stop offset=\"95%\" stopColor={`var(--color-${key})`} stopOpacity={0.05} />",
                    `        </linearGradient>`,
                    `      ))}`,
                    `    </defs>`,
                  ]
                : []),
              `    <CartesianGrid vertical={false} />`,
              `    <XAxis dataKey="quarter" tickLine={false} axisLine={false} tickMargin={8} />`,
              `    <YAxis tickLine={false} axisLine={false} width={32} />`,
              `    <ChartTooltip content={<ChartTooltipContent indicator="line" />} />`,
              `    <ChartLegend itemSorter={null} content={<ChartLegendContent />} />`,
              `    {(["documents", "images", "video"] as const).map((key) => (`,
              `      <Area`,
              `        key={key}`,
              `        dataKey={key}`,
              `        type="monotone"`,
              `        stackId="storage"`,
              "        stroke={`var(--color-${key})`}",
              `        strokeWidth={2}`,
              p.patterns
                ? "        fill={chartPattern(key)}"
                : gradient
                  ? "        fill={`url(#fill-${key})`}"
                  : "        fill={`var(--color-${key})`}\n        fillOpacity={0.12}",
              "        dot={chartMarkers[chartConfig[key].marker]}",
              "        activeDot={chartMarkers[chartConfig[key].marker]}",
              `      />`,
              `    ))}`,
              `  </AreaChart>`,
              `</ChartContainer>`,
              TABLE_CODE({ title: "Storage used by file type (TB)", rowKey: "quarter", rowHeader: "Quarter", config: storageConfig }),
            ].join("\n")
          ),
        ].join("\n")
      },
    }),
    defineScenario({
      id: "pie-donut",
      name: "Donut chart",
      description: "Visitors by browser as a donut with the total in the center.",
      controls: [
        control.range("innerRadius", "Inner radius", 55, {
          min: 0,
          max: 70,
          step: 5,
          description: "The `innerRadius` prop of `Pie`, in pixels. `0` draws a full pie (and drops the center label).",
          propType: "number | string",
        }),
        control.boolean("labels", "Direct labels", true, {
          description: "Not a prop: `label` and `labelLine` on `Pie` put each slice's name and value at the end of a leader line, so the legend is not the only key.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <ChartFigure title="Visitors by browser, June" summary={BROWSERS_SUMMARY}>
          <ChartContainer config={browsersConfig} aria-label="Visitors by browser, June" className={PIE_CLASS}>
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent nameKey="browser" hideLabel />} />
              <Pie
                data={BROWSERS}
                dataKey="visitors"
                nameKey="browser"
                rootTabIndex={-1}
                innerRadius={p.innerRadius}
                outerRadius={90}
                label={p.labels ? pieLabel(browsersConfig, "browser") : false}
                labelLine={p.labels ? { className: PIE_LABEL_LINE_CLASS } : false}
                stroke="var(--background)"
                strokeWidth={2}
                isAnimationActive={false}
              >
                {BROWSERS.map((row) => (
                  <Cell key={row.browser} fill={row.fill} />
                ))}
                {p.innerRadius >= 40 && (
                  <Label
                    content={({ viewBox }) =>
                      viewBox && "cx" in viewBox ? (
                        <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                          <tspan x={viewBox.cx} dy="-0.4em" className="fill-foreground text-xl font-semibold">
                            {BROWSER_TOTAL.toLocaleString("en-US")}
                          </tspan>
                          <tspan x={viewBox.cx} dy="1.6em" className="fill-muted-foreground text-xs">
                            Visitors
                          </tspan>
                        </text>
                      ) : null
                    }
                  />
                )}
              </Pie>
              <ChartLegend
                itemSorter={null}
                content={
                  <ChartLegendContent nameKey="browser" valueKey="visitors" className={p.labels ? PIE_LEGEND_CLASS : undefined} />
                }
              />
            </PieChart>
          </ChartContainer>
        </ChartFigure>
      ),
      code: (p) =>
        [
          dataCode(
            "data",
            BROWSERS.map(({ browser, visitors }) => ({ browser, visitors, fill: `var(--color-${browser})` }))
          ),
          "const total = data.reduce((sum, row) => sum + row.visitors, 0)",
          "",
          ...(p.labels ? [...PIE_LABEL_CODE.map((line) => line.replace("KEY", "browser")), ""] : []),
          configCode("chartConfig", browsersConfig),
          "",
          FIGURE_CODE(
            "Visitors by browser, June",
            BROWSERS_SUMMARY,
            [
              `<ChartContainer config={chartConfig} aria-label="Visitors by browser, June" className="${PIE_CLASS}">`,
              `  <PieChart>`,
              `    <ChartTooltip content={<ChartTooltipContent nameKey="browser" hideLabel />} />`,
              `    <Pie`,
              `      data={data}`,
              `      dataKey="visitors"`,
              `      nameKey="browser"`,
              `      rootTabIndex={-1}`,
              `      innerRadius={${p.innerRadius}}`,
              `      outerRadius={90}`,
              ...(p.labels ? [`      label={renderLabel}`, `      labelLine={{ className: "${PIE_LABEL_LINE_CLASS}" }}`] : []),
              `      stroke="var(--background)"`,
              `      strokeWidth={2}`,
              ...(p.innerRadius >= 40
                ? [
                    `    >`,
                    `      <Label`,
                    `        content={({ viewBox }) =>`,
                    `          viewBox && "cx" in viewBox ? (`,
                    `            <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">`,
                    `              <tspan x={viewBox.cx} dy="-0.4em" className="fill-foreground text-xl font-semibold">`,
                    `                {total.toLocaleString()}`,
                    `              </tspan>`,
                    `              <tspan x={viewBox.cx} dy="1.6em" className="fill-muted-foreground text-xs">`,
                    `                Visitors`,
                    `              </tspan>`,
                    `            </text>`,
                    `          ) : null`,
                    `        }`,
                    `      />`,
                    `    </Pie>`,
                  ]
                : [`    />`]),
              ...pieLegendCode("browser", "visitors", p.labels),
              `  </PieChart>`,
              `</ChartContainer>`,
            ].join("\n")
          ),
        ].join("\n"),
    }),
    defineScenario({
      id: "cvd-safe",
      name: "Color-vision safe",
      description: "All five chart colors with patterns, direct labels and a legend, so no series depends on color alone.",
      controls: [],
      render: () => (
        <ChartFigure title="Support tickets by channel, September" summary={TICKETS_SUMMARY}>
          <ChartContainer config={ticketsConfig} aria-label="Support tickets by channel, September" className={PIE_CLASS} patterns>
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent nameKey="channel" hideLabel />} />
              <Pie
                data={TICKETS}
                dataKey="tickets"
                nameKey="channel"
                rootTabIndex={-1}
                innerRadius={50}
                outerRadius={90}
                stroke="var(--background)"
                strokeWidth={2}
                label={pieLabel(ticketsConfig, "channel")}
                labelLine={{ className: PIE_LABEL_LINE_CLASS }}
                isAnimationActive={false}
              >
                {TICKETS.map((row) => (
                  <Cell key={row.channel} fill={row.fill} />
                ))}
              </Pie>
              <ChartLegend
                itemSorter={null}
                content={<ChartLegendContent nameKey="channel" valueKey="tickets" className={PIE_LEGEND_CLASS} />}
              />
            </PieChart>
          </ChartContainer>
        </ChartFigure>
      ),
      code: () =>
        [
          `const data = [`,
          ...TICKETS.map((row) => `  { channel: "${row.channel}", tickets: ${row.tickets}, fill: chartPattern("${row.channel}") },`),
          `]`,
          "",
          configCode("chartConfig", ticketsConfig),
          "",
          ...PIE_LABEL_CODE.map((line) => line.replace("KEY", "channel")),
          "",
          FIGURE_CODE(
            "Support tickets by channel, September",
            TICKETS_SUMMARY,
            [
              `<ChartContainer config={chartConfig} aria-label="Support tickets by channel, September" className="${PIE_CLASS}" patterns>`,
              `  <PieChart>`,
              `    <ChartTooltip content={<ChartTooltipContent nameKey="channel" hideLabel />} />`,
              `    <Pie`,
              `      data={data}`,
              `      dataKey="tickets"`,
              `      nameKey="channel"`,
              `      rootTabIndex={-1}`,
              `      innerRadius={50}`,
              `      outerRadius={90}`,
              `      stroke="var(--background)"`,
              `      strokeWidth={2}`,
              `      label={renderLabel}`,
              `      labelLine={{ className: "${PIE_LABEL_LINE_CLASS}" }}`,
              `    />`,
              ...pieLegendCode("channel", "tickets", true),
              `  </PieChart>`,
              `</ChartContainer>`,
            ].join("\n")
          ),
        ].join("\n"),
    }),
    defineScenario({
      id: "horizontal-bar",
      name: "Horizontal bar",
      description: "Categories ranked by value, one series, with the value at each bar's tip.",
      controls: [
        control.boolean("showLabels", "Value labels", true, {
          description: "Not a prop: renders a `LabelList` at the end of each bar, in a text color rather than the series color.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <ChartFigure title="Repositories by primary language" summary={LANGUAGES_SUMMARY}>
          <ChartContainer config={languagesConfig} aria-label="Repositories by primary language" className={CHART_CLASS}>
            <BarChart data={LANGUAGES} layout="vertical" margin={{ left: 0, right: 40 }}>
              <CartesianGrid horizontal={false} />
              <YAxis dataKey="language" type="category" tickLine={false} axisLine={false} width={84} />
              <XAxis type="number" dataKey="repos" tickLine={false} axisLine={false} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel={false} />} />
              <Bar dataKey="repos" fill="var(--color-repos)" radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false}>
                {p.showLabels && (
                  <LabelList dataKey="repos" position="right" offset={8} className="fill-foreground" fontSize={12} />
                )}
              </Bar>
            </BarChart>
          </ChartContainer>
        </ChartFigure>
      ),
      code: (p) =>
        [
          dataCode("data", LANGUAGES),
          "",
          configCode("chartConfig", languagesConfig),
          "",
          FIGURE_CODE(
            "Repositories by primary language",
            LANGUAGES_SUMMARY,
            [
              `<ChartContainer config={chartConfig} aria-label="Repositories by primary language" className="${CHART_CLASS}">`,
              `  <BarChart data={data} layout="vertical" margin={{ left: 0, right: 40 }}>`,
              `    <CartesianGrid horizontal={false} />`,
              `    <YAxis dataKey="language" type="category" tickLine={false} axisLine={false} width={84} />`,
              `    <XAxis type="number" dataKey="repos" tickLine={false} axisLine={false} />`,
              `    <ChartTooltip cursor={false} content={<ChartTooltipContent />} />`,
              p.showLabels
                ? [
                    `    <Bar dataKey="repos" fill="var(--color-repos)" radius={[0, 4, 4, 0]} maxBarSize={24}>`,
                    `      <LabelList dataKey="repos" position="right" offset={8} className="fill-foreground" fontSize={12} />`,
                    `    </Bar>`,
                  ].join("\n")
                : `    <Bar dataKey="repos" fill="var(--color-repos)" radius={[0, 4, 4, 0]} maxBarSize={24} />`,
              `  </BarChart>`,
              `</ChartContainer>`,
            ].join("\n")
          ),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus to the chart surface (Recharts' `accessibilityLayer`, on by default in Recharts 3), which shows a focus outline." },
      { key: "ArrowLeft / ArrowRight", action: "With the chart focused, moves the tooltip to the previous or next data point. Recharts does not do this for pie charts, so label their slices directly." },
      { key: "Escape", action: "Hides the tooltip. Focus stays on the chart." },
    ],
    aria: [
      "The focusable chart surface has `role=\"application\"` and needs a name. Pass `aria-label` or `aria-labelledby` to `ChartContainer`, which puts it on the surface. If the chart is wrapped in a component of your own, that component must pass the ARIA props on; a name set directly on the Recharts chart wins.",
      "`Pie` adds a second tab stop that does nothing. Set `rootTabIndex={-1}` on it to remove it.",
      "Wrap each chart in a `<figure>` with a `<figcaption>` that names the chart and states the takeaway in words; the caption becomes the figure's accessible name.",
      "Recharts renders an SVG whose shapes have no roles or names. Screen readers do not read the bars, lines or slices, so the caption and an accompanying data table carry the content.",
      "`accessibilityLayer` (default `true` in the installed Recharts 3) makes the chart surface focusable and lets arrow keys step the tooltip through points. It does not expose the values to assistive technology; don't rely on it as the text alternative.",
    ],
    notes: [
      "WCAG 1.1.1 Non-text Content: provide the data in text. Put the numbers in a [Table](/components/table) next to the chart or behind a \"Show data\" toggle, or list them in the caption for small sets.",
      "WCAG 1.4.10 Reflow: labels beside a pie are cut off when the chart is narrow. Hide them there and show the values in the legend with `valueKey`, as the donut example does with a container query.",
      "WCAG 1.4.13 Content on Hover or Focus: the tooltip of a `Pie` stays open while the pointer is on it, and Escape closes it. In bar, line and area charts it follows the pointer across the whole plot.",
      "WCAG 1.4.1 Use of Color: never rely on color alone. Show a legend whenever there are two or more series, use the config `label` in tooltips, and add a non-color cue: `patterns` on bars, areas and slices, `chartMarkers` shapes and dash patterns on lines, direct labels on pie and donut slices.",
      "Color-vision deficiency: the five chart colors are ordered and stepped so every pair stays apart under simulated protanopia, deuteranopia and tritanopia (Machado 2009, full severity). The tokens package tests this on every build (`test/cvd.test.ts`): OKLab ΔE ≥ 8 and CIEDE2000 ≥ 12 for every pair under each simulation, ≥ 15 OKLab with normal vision, every color still ≥ 3:1 against the background under each simulation, and in grayscale each pair either differs in lightness by ≥ 0.08 or passes all three simulations. The [Colors](/foundations/colors) page shows the palette under each simulation.",
      "Passing the simulation test does not make color enough on its own. Lightness is squeezed by the 3:1 rule, so several pairs look alike in grayscale and on poor displays; the patterns, markers and labels cover that.",
      "Data-table alternative: put the same numbers in a [Table](/components/table) beside the chart or behind a \"Show data\" toggle. It is the one view that works for screen readers, colorblind readers and printouts alike.",
      "WCAG 1.4.11 Non-text Contrast: `--chart-1` to `--chart-5` each reach at least 3:1 against the background in light and dark themes. Custom colors must meet the same bar. Pattern fills knock out at most a third of each tile in the background color, so the mark still reads as its series color.",
      "Text in charts (axis ticks, value labels, the center label) uses text tokens such as `fill-foreground` and `fill-muted-foreground`, never the series color.",
      "Disable animation (`isAnimationActive={false}`) when the user prefers reduced motion; tooltips and hover states remain usable without it.",
    ],
  },
})
