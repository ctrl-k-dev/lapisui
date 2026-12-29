"use client"

import { Area, AreaChart as RechartsAreaChart } from "recharts"

import { ChartFrame, memoChart, useCartesianChart, useChartId } from "../lib/chart/frame"
import {
  ChartAxes,
  ChartKey,
  ChartPlot,
  ChartReferenceLines,
  ChartRowTooltip,
  chartMarkers,
  chartPattern,
  roomForLastName,
} from "../lib/chart/plot"
import type { ChartCategoryKey, ChartSeriesProps } from "../lib/chart/types"

type AreaChartProps<T extends object, C extends ChartCategoryKey<T> = ChartCategoryKey<T>> =
  ChartSeriesProps<T, C> & {
    /**
     * `smooth` or `linear` for measures that vary continuously, `step` for
     * values that change in jumps.
     * @default "smooth"
     */
    curve?: "smooth" | "linear" | "step"
    /** Stack the areas, so the top edge is the total. Unstacked areas overlap. @default true */
    stacked?: boolean
    /** Fill each series with a texture as well as a color. @default false */
    patterns?: boolean
  }

const CURVES = { smooth: "monotone", linear: "linear", step: "step" } as const

/** Shows how a total and its parts change over time. Pass rows (or a promise) and the names of the columns. */
const AreaChart = /* @__PURE__ */ memoChart(function AreaChart<
  T extends object,
  C extends ChartCategoryKey<T> = ChartCategoryKey<T>,
>({
  curve = "smooth",
  stacked = true,
  patterns = false,
  ...props
}: AreaChartProps<T, C>) {
  const chart = useCartesianChart<T, C>("AreaChart", props, stacked ? "running" : undefined)
  const { series, rows, format } = chart
  const gradientId = useChartId()

  return (
    <ChartFrame slot="area-chart" {...chart.frame}>
      <ChartPlot config={chart.config} patterns={patterns} className={chart.plotClassName}>
        <RechartsAreaChart {...chart.name} data={rows} margin={{ left: 0, right: roomForLastName(chart.lastName), top: 8 }}>
          {!patterns && (
            <defs>
              {series.map(({ id }) => (
                <linearGradient key={id} id={`${gradientId}-${id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={`var(--color-${id})`} stopOpacity={0.4} />
                  <stop offset="95%" stopColor={`var(--color-${id})`} stopOpacity={0.05} />
                </linearGradient>
              ))}
            </defs>
          )}
          <ChartAxes {...chart.axes} />
          <ChartRowTooltip
            indicator="line"
            formatValue={format.value}
            formatCategory={chart.formatCategory}
          />
          <ChartKey position={chart.legend} />
          {series.map(({ id }) => (
            <Area
              key={id}
              dataKey={id}
              name={id}
              type={CURVES[curve]}
              stackId={stacked ? "stack" : undefined}
              stroke={`var(--color-${id})`}
              strokeWidth={2}
              fill={patterns ? chartPattern(id) : `url(#${gradientId}-${id})`}
              fillOpacity={1}
              // A single row has no area to fill, so it gets a point.
              dot={rows.length === 1 ? chartMarkers.circle : false}
              activeDot={chartMarkers.circle}
              isAnimationActive={false}
            />
          ))}
          <ChartReferenceLines lines={chart.referenceLines} />
        </RechartsAreaChart>
      </ChartPlot>
    </ChartFrame>
  )
})

export { AreaChart }
export type { AreaChartProps }
