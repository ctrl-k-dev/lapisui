"use client"

import * as React from "react"
import { cn } from "cn"
import {
  Pie,
  PieChart,
  useChartHeight,
  useChartWidth,
  usePlotArea,
  type PieLabelRenderProps,
} from "recharts"

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  chartPattern,
  type ChartConfig,
} from "@ctrl-k/lapis-react/components/chart"
import {
  MAX_COLORS,
  MAX_TABLE_ROWS,
  buildSlices,
  humanizeKey,
  toValue,
  type ChartCategoryKey,
  type ChartValueFormatters,
  type ChartValueKey,
} from "@ctrl-k/lapis-react/lib/chart-data"
import {
  ChartFrame,
  ChartKey,
  memoChart,
  useChartBase,
  useChartWarning,
  type ChartBaseProps,
  type ChartLabels,
  type ChartLegendPosition,
} from "@ctrl-k/lapis-react/lib/chart-frame"

/** The chart's own words, for translation. */
interface DonutChartLabels extends ChartLabels {
  /** The slice that sums the rows past the four largest. Drawn as SVG text. @default "Other" */
  other?: string
}

type DonutChartProps<T extends object, C extends ChartCategoryKey<T> = ChartCategoryKey<T>> = Omit<
  ChartBaseProps<T, C>,
  "labels"
> & {
  /** The column that sizes each slice. Rows without a value above zero get no slice. */
  value: ChartValueKey<T>
  /** `pie` fills the center, and has no total. @default "donut" */
  variant?: "donut" | "pie"
  /** Write each slice's name and value beside it, or in the legend where there is no room. @default true */
  sliceLabels?: boolean
  /**
   * Caption under the sum in the center of a donut; `false` hides both.
   * Drawn as SVG text, so pass text rather than elements.
   * @default the `value` key in sentence case
   */
  total?: React.ReactNode
  /** Fill each slice with a texture as well as a color. @default false */
  patterns?: boolean
  /** Texts to translate. */
  labels?: DonutChartLabels
}

type Slice = { id: string; name: string; value: number; fill: string }

/**
 * Shows the parts of a whole, in at most five slices. Pass rows (or a promise),
 * the column that names each slice and the one that sizes it.
 */
const DonutChart = /* @__PURE__ */ memoChart(function DonutChart<
  T extends object,
  C extends ChartCategoryKey<T> = ChartCategoryKey<T>,
>({
  value,
  variant = "donut",
  sliceLabels = true,
  total,
  patterns = false,
  labels,
  ...props
}: DonutChartProps<T, C>) {
  const base = useChartBase("DonutChart", {
    ...props,
    labels,
  } as unknown as Parameters<typeof useChartBase>[1])
  const { category, format, formatCategory } = base
  const { rows: data } = base.state

  const slices = React.useMemo(() => buildSlices(data, category, value), [data, category, value])
  const negative = React.useMemo(
    () => data.some((row) => (toValue((row as Record<string, unknown>)[value]) ?? 0) < 0),
    [data, value]
  )
  useChartWarning(
    negative &&
      "DonutChart: rows with a negative value are left out, since a slice can't show one. Use a BarChart for values below zero."
  )

  // All five colors, drawn or not: a pattern goes by its position in the config.
  const config: ChartConfig = {}
  for (let slot = 0; slot < MAX_COLORS; slot++) {
    config[`s${slot}`] = { color: `var(--chart-${slot + 1})` }
  }
  const drawn: Slice[] = slices.map((slice) => {
    const name = slice.other ? (labels?.other ?? "Other") : formatCategory(slice.raw)
    config[slice.id] = { label: name, color: slice.color }
    return {
      id: slice.id,
      name,
      value: slice.value,
      fill: patterns ? chartPattern(slice.id) : `var(--color-${slice.id})`,
    }
  })

  const legend = base.legend ?? (slices.length > 1 ? "bottom" : false)
  const valueLabel = humanizeKey(value)
  const table = {
    headers: [humanizeKey(category), valueLabel],
    rows: data.slice(0, MAX_TABLE_ROWS).map((row) => {
      const cells = row as Record<string, unknown>
      const number = toValue(cells[value])
      return [formatCategory(cells[category]), number === null ? "" : format.value(number)]
    }),
    total: data.length,
  }
  // Rows without a single drawable value are as empty as no rows.
  const state =
    base.state.status === "ready" && !slices.length
      ? { ...base.state, status: "empty" as const }
      : base.state

  return (
    <ChartFrame slot="donut-chart" {...base.frame} state={state} table={table}>
      <ChartContainer config={config} patterns={patterns} className={base.plotClassName}>
        <PieChart {...base.name}>
          <ChartTooltip
            content={<ChartTooltipContent nameKey="id" hideLabel valueFormatter={format.value} />}
          />
          <DonutPlot
            slices={drawn}
            donut={variant === "donut"}
            sliceLabels={sliceLabels}
            legend={legend}
            total={variant === "donut" && total !== false ? (total ?? valueLabel) : undefined}
            format={format}
          />
        </PieChart>
      </ChartContainer>
    </ChartFrame>
  )
})

/** Average width of a 12px character, enough to keep text inside the plot. */
const CHARACTER = 6.5
/** From the slice's edge to its label: Recharts' 20px leader line and a gap. */
const LEADER = 24
/** Neighboring labels collide below this share of the circle. */
const MIN_LABELED_SHARE = 0.03
/** What a legend beside the plot takes at most, with its padding. */
const SIDE_LEGEND = 144
const MIN_RADIUS = 48
/** The shortest a name is cut to beside its slice: a letter and an ellipsis. */
const MIN_NAME = 2
/** Hole of a donut, as a share of its radius. */
const HOLE = 0.6

/**
 * The pie sized to leave room for its labels, and the legend, which has the
 * value of every slice that gets no label. It reads the container's width,
 * never the plot area: that depends on the legend's size, the legend re-renders
 * whenever the pie does, and the two would update each other forever.
 */
function DonutPlot({
  slices,
  donut,
  sliceLabels: wantsLabels,
  legend,
  total,
  format,
}: {
  slices: Slice[]
  donut: boolean
  sliceLabels: boolean
  legend: ChartLegendPosition
  total: React.ReactNode
  format: ChartValueFormatters
}) {
  const width = (useChartWidth() ?? 0) - (legend === "start" || legend === "end" ? SIDE_LEGEND : 0)
  const height = useChartHeight() ?? 0

  // Values are never cut. A plot too narrow for them leaves them to the legend.
  const longestValue = Math.max(...slices.map((slice) => format.value(slice.value).length))
  const narrow =
    width / 2 - LEADER - MIN_RADIUS < (MIN_NAME + 1 + longestValue) * CHARACTER
  const sliceLabels = wantsLabels && !(narrow && legend)

  // A share of the plot's shorter half, which only Recharts knows, unless the
  // labels need more room at the sides than that leaves.
  const share = sliceLabels ? 0.7 : 0.95
  let radius: number | undefined
  if (sliceLabels) {
    const longest = Math.max(
      ...slices.map((slice) => slice.name.length + format.value(slice.value).length + 1)
    )
    const beside = Math.max(MIN_RADIUS, width / 2 - LEADER - longest * CHARACTER)
    if (beside < (Math.min(width, height) / 2) * share) radius = beside
  }
  const outer = radius ?? `${share * 100}%`
  const inner = radius ? radius * HOLE : `${share * HOLE * 100}%`

  const sum = slices.reduce((result, slice) => result + slice.value, 0)

  return (
    <>
      <Pie
        data={slices}
        dataKey="value"
        nameKey="id"
        // Recharts gives a pie a tab stop of its own, which does nothing.
        rootTabIndex={-1}
        innerRadius={donut ? inner : 0}
        outerRadius={outer}
        label={
          sliceLabels
            ? (props: PieLabelRenderProps) => (
                <SliceLabel {...props} slice={props.payload as Slice} all={!legend} format={format} />
              )
            : false
        }
        labelLine={sliceLabels ? { className: "stroke-muted-foreground" } : false}
        stroke="var(--background)"
        strokeWidth={2}
        isAnimationActive={false}
      />
      {total !== undefined && (
        <DonutTotal
          hole={(plotHalf) => (radius ?? plotHalf * share) * HOLE}
          sum={sum}
          caption={total}
          format={format}
        />
      )}
      <ChartKey
        position={legend}
        nameKey="id"
        valueKey={wantsLabels ? "value" : undefined}
        valueFormatter={(value) =>
          sliceLabels && value / sum >= MIN_LABELED_SHARE ? null : format.value(value)
        }
      />
    </>
  )
}

/** A slice's name and value at the end of its leader line, cut to fit the plot. */
function SliceLabel({
  x,
  y,
  textAnchor,
  percent,
  slice,
  all,
  format,
}: Pick<PieLabelRenderProps, "x" | "y" | "textAnchor" | "percent"> & {
  slice: Slice
  /** Label thin slices too, because no legend names them. */
  all: boolean
  format: ChartValueFormatters
}) {
  const plot = usePlotArea()
  if (!plot || (!all && Number(percent) < MIN_LABELED_SHARE)) return null
  const text = format.value(slice.value)
  const edge = Number(x) - plot.x
  const room = textAnchor === "start" ? plot.width - edge : textAnchor === "end" ? edge : plot.width
  const fits = Math.max(MIN_NAME, Math.floor(room / CHARACTER) - text.length - 1)
  return (
    <text
      data-slot="chart-slice-label"
      x={x}
      y={y}
      textAnchor={textAnchor}
      dominantBaseline="central"
      className="fill-foreground text-xs"
    >
      <tspan className="fill-muted-foreground">
        {slice.name.length > fits ? `${slice.name.slice(0, fits - 1).trimEnd()}…` : slice.name}
      </tspan>
      <tspan dx={4} className="font-medium tabular-nums">
        {text}
      </tspan>
    </text>
  )
}

/** The sum and its caption, when the hole has room for them. */
function DonutTotal({
  hole,
  sum,
  caption,
  format,
}: {
  /** Radius of the hole, from half the plot's shorter side. */
  hole: (plotHalf: number) => number
  sum: number
  caption: React.ReactNode
  format: ChartValueFormatters
}) {
  const plot = usePlotArea()
  if (!plot) return null
  const x = plot.x + plot.width / 2
  const y = plot.y + plot.height / 2
  const radius = hole(Math.min(plot.width, plot.height) / 2)
  if (radius < 28) return null
  const full = format.value(sum)
  // 20px semibold digits are about 12px wide.
  const fits = (value: string) => value.length * 12 <= radius * 1.8
  const text = fits(full) ? full : format.axis(sum)
  return (
    <text data-slot="chart-total" x={x} y={y} textAnchor="middle" dominantBaseline="middle">
      <tspan x={x} dy="-0.4em" className={cn("fill-foreground font-semibold", fits(text) ? "text-xl" : "text-sm")}>
        {text}
      </tspan>
      <tspan x={x} dy="1.6em" className="fill-muted-foreground text-xs">
        {caption}
      </tspan>
    </text>
  )
}

export { DonutChart }
export type { DonutChartProps, DonutChartLabels }
