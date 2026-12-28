"use client"

import {
  Bar,
  LabelList,
  BarChart as RechartsBarChart,
  Rectangle,
  type RectangleProps,
} from "recharts"

import { ChartContainer, chartPattern } from "@ctrl-k/lapis-react/components/chart"
import type { ChartCategoryKey, ChartRow } from "@ctrl-k/lapis-react/lib/chart-data"
import {
  ChartAxes,
  ChartFrame,
  ChartKey,
  ChartRowTooltip,
  unbroken,
  useCartesianChart,
  type ChartSeriesProps,
  type ChartSource,
} from "@ctrl-k/lapis-react/lib/chart-frame"

type BarChartProps<T extends object, C extends ChartCategoryKey<T> = ChartCategoryKey<T>> =
  ChartSeriesProps<T, C> &
    ChartSource<T> & {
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

/** Compares amounts across categories. Pass rows (or a query) and the names of the columns. */
function BarChart<T extends object, C extends ChartCategoryKey<T> = ChartCategoryKey<T>>({
  orientation = "vertical",
  stacked = false,
  valueLabels = false,
  patterns = false,
  children,
  ...props
}: BarChartProps<T, C>) {
  const chart = useCartesianChart<T, C>("BarChart", props as ChartSeriesProps<T, C> & ChartSource<T>)
  const { series, rows, format } = chart
  const horizontal = orientation === "horizontal"

  // Labels sit past the bar, and Recharts reserves no room for them, so the
  // margins below do.
  const label = (...values: (number | null | undefined)[]) => {
    const numbers = values.filter((value) => typeof value === "number")
    if (!numbers.length) return undefined
    return unbroken(format.value(numbers.reduce((sum, value) => sum + value, 0)))
  }
  const totalLabel = (row: ChartRow) => label(...series.map(({ id }) => row[id as "s0"]))
  const longest =
    valueLabels && horizontal
      ? Math.max(
          0,
          ...rows
            .flatMap((row) =>
              stacked ? [totalLabel(row)] : series.map(({ id }) => label(row[id as "s0"]))
            )
            .map((text) => text?.length ?? 0)
        )
      : 0
  const labelList = (text: (row: ChartRow) => string | undefined) => (
    <LabelList
      dataKey={text}
      position={horizontal ? "right" : "top"}
      offset={horizontal ? 8 : 6}
      className="fill-foreground"
      fontSize={12}
      stroke="none"
    />
  )

  return (
    <ChartFrame slot="bar-chart" {...chart.frame}>
      <ChartContainer config={chart.config} patterns={patterns} className={chart.plotClassName}>
        <RechartsBarChart
          {...chart.name}
          data={rows}
          layout={horizontal ? "vertical" : "horizontal"}
          stackOffset="sign"
          margin={{
            // Slack for category names, whose measured width can be a few pixels short.
            left: horizontal ? 4 : 0,
            top: valueLabels && !horizontal ? 20 : 8,
            right: longest ? 12 + longest * 7 : 8,
          }}
        >
          <ChartAxes
            horizontal={horizontal}
            formatTick={chart.formatTick}
            formatValue={format.axis}
          />
          <ChartRowTooltip
            indicator="dot"
            cursor={false}
            formatValue={format.value}
            formatCategory={chart.formatCategory}
          />
          <ChartKey position={chart.legend} patterns={patterns} />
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
          {children}
        </RechartsBarChart>
      </ChartContainer>
    </ChartFrame>
  )
}

export { BarChart }
export type { BarChartProps }
