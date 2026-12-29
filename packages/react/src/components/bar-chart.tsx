"use client"

import { cn } from "cn"
import {
  Bar,
  BarChart as RechartsBarChart,
  Rectangle,
  type RectangleProps,
} from "recharts"

import type { ChartRow } from "../lib/chart/data"
import { ChartFrame, memoChart, useCartesianChart } from "../lib/chart/frame"
import {
  ChartAxes,
  ChartKey,
  ChartPlot,
  ChartReferenceLines,
  ChartRowTooltip,
  ValueLabels,
  barSpacing,
  chartPattern,
  heightForRows,
  roomForEnd,
  unbroken,
} from "../lib/chart/plot"
import { textWidth } from "../lib/chart/names"
import type { ChartCategoryKey, ChartSeriesProps } from "../lib/chart/types"

type BarChartProps<T extends object, C extends ChartCategoryKey<T> = ChartCategoryKey<T>> =
  ChartSeriesProps<T, C> & {
    /**
     * `vertical` for columns; `horizontal` for bars that run to the right,
     * which suits long category names and rankings.
     * @default "vertical"
     */
    orientation?: "vertical" | "horizontal"
    /** Stack the series into one bar per category. @default false */
    stacked?: boolean
    /** Write the value at the end of each bar, or the total at the end of each stack. @default false */
    valueLabels?: boolean
    /** Fill each series with a texture as well as a color. @default false */
    patterns?: boolean
  }

const zero = () => 0
const nothing = () => <g />
// Recharts drops zero-size bars, and their labels with them, unless they have a shape.
const rectangle = (props: RectangleProps) => <Rectangle {...props} />

/** Compares amounts across categories. Pass rows (or a promise) and the names of the columns. */
const BarChart = /* @__PURE__ */ memoChart(function BarChart<
  T extends object,
  C extends ChartCategoryKey<T> = ChartCategoryKey<T>,
>({
  orientation = "vertical",
  stacked = false,
  valueLabels = false,
  patterns = false,
  ...props
}: BarChartProps<T, C>) {
  const chart = useCartesianChart<T, C>("BarChart", props, stacked ? "apart" : undefined)
  const { series, rows, format } = chart
  const horizontal = orientation === "horizontal"
  /** Side by side in each category. */
  const bars = stacked ? 1 : series.length

  // Labels sit past the bar, and Recharts reserves no room for them, so the
  // margins and the axis below do.
  const label = (...values: (number | null | undefined)[]) => {
    const numbers = values.filter((value) => typeof value === "number")
    if (!numbers.length) return undefined
    return unbroken(format.value(numbers.reduce((sum, value) => sum + value, 0)))
  }
  const totalLabel = (row: ChartRow) => label(...series.map(({ id }) => row[id as "s0"]))
  // Totals are always at the upper end of a stack.
  const roomFor = (side: "above" | "below") => {
    if (!valueLabels) return 0
    const longest = Math.max(
      0,
      ...rows
        .flatMap((row) => {
          if (stacked) return side === "above" ? [totalLabel(row)] : []
          return series
            .map(({ id }) => row[id as "s0"])
            .filter((value) => (value ?? 0) < 0 === (side === "below"))
            .map((value) => label(value))
        })
        .map((text) => text?.length ?? 0)
    )
    if (!longest) return 0
    return horizontal ? 12 + longest * 7 : 20
  }
  const lastTick = horizontal ? roomForEnd(chart.axes.formatValue(chart.axes.valueTicks.at(-1)!)) : 0
  // Only columns need it, because the labels of horizontal bars are below each other.
  const widest =
    valueLabels && !horizontal
      ? Math.max(
          0,
          ...rows
            .flatMap((row) => (stacked ? [totalLabel(row)] : series.map(({ id }) => label(row[id as "s0"]))))
            .map((text) => textWidth(text ?? ""))
        )
      : 0
  const labelList = (text: (row: ChartRow) => string | undefined) => (
    <ValueLabels horizontal={horizontal} rowCount={rows.length} bars={bars} widest={widest} text={text} />
  )

  return (
    <ChartFrame slot="bar-chart" {...chart.frame}>
      <ChartPlot
        config={chart.config}
        patterns={patterns}
        horizontal={horizontal}
        // Every bar gets a name, so more rows need more height, unless the caller sets one.
        className={horizontal ? cn("h-(--plot-height) w-full", props.chartClassName) : chart.plotClassName}
        height={horizontal ? heightForRows(rows.length, bars, valueLabels ? 18 : 10, chart.legend) : undefined}
      >
        <RechartsBarChart
          {...chart.name}
          data={rows}
          layout={horizontal ? "vertical" : "horizontal"}
          stackOffset="sign"
          {...barSpacing}
          margin={{
            // Slack for category names, whose measured width can be a few pixels short.
            left: horizontal ? 4 : 0,
            top: horizontal ? 8 : Math.max(8, roomFor("above")),
            right: horizontal ? Math.max(8, lastTick, roomFor("above")) : 8,
          }}
        >
          <ChartAxes
            {...chart.axes}
            horizontal={horizontal}
            banded
            // Not a margin: the names of the categories are on this side of the plot.
            roomBelow={roomFor("below")}
          />
          <ChartRowTooltip
            indicator="dot"
            cursor={false}
            formatValue={format.value}
            formatCategory={chart.formatCategory}
          />
          <ChartKey position={chart.legend} />
          {series.map(({ id }, index) => {
            const end = !stacked || index === series.length - 1
            return (
              <Bar
                key={id}
                dataKey={id}
                name={id}
                fill={patterns ? chartPattern(id) : `var(--color-${id})`}
                stackId={stacked ? "stack" : undefined}
                radius={end ? (horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]) : 0}
                stroke={stacked ? "var(--background)" : undefined}
                strokeWidth={stacked ? 2 : 0}
                maxBarSize={24}
                shape={valueLabels ? rectangle : undefined}
                isAnimationActive={false}
              >
                {valueLabels && !stacked && labelList((row) => label(row[id as "s0"]))}
              </Bar>
            )
          })}
          {valueLabels && stacked && (
            // An empty bar on top of each stack carries the total, so it shows
            // even where the last series has no value.
            <Bar
              dataKey={zero}
              stackId="stack"
              shape={nothing}
              legendType="none"
              tooltipType="none"
              isAnimationActive={false}
            >
              {labelList(totalLabel)}
            </Bar>
          )}
          <ChartReferenceLines lines={chart.referenceLines} horizontal={horizontal} />
        </RechartsBarChart>
      </ChartPlot>
    </ChartFrame>
  )
})

export { BarChart }
export type { BarChartProps }
