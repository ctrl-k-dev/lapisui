"use client"

import { Area, AreaChart as RechartsAreaChart } from "recharts"

import { ChartContainer, chartMarkers, chartPattern } from "@ctrl-k/lapis-react/components/chart"
import type { ChartCategoryKey } from "@ctrl-k/lapis-react/lib/chart-data"
import {
  ChartAxes,
  ChartFrame,
  ChartKey,
  ChartRowTooltip,
  useCartesianChart,
  useChartId,
  type ChartSeriesProps,
  type ChartSource,
} from "@ctrl-k/lapis-react/lib/chart-frame"

type AreaChartProps<T extends object, C extends ChartCategoryKey<T> = ChartCategoryKey<T>> =
  ChartSeriesProps<T, C> &
    ChartSource<T> & {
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

/** Shows how a total and its parts change over time. Pass rows (or a query) and the names of the columns. */
function AreaChart<T extends object, C extends ChartCategoryKey<T> = ChartCategoryKey<T>>({
  curve = "smooth",
  stacked = true,
  patterns = false,
  children,
  ...props
}: AreaChartProps<T, C>) {
  const chart = useCartesianChart<T, C>("AreaChart", props as ChartSeriesProps<T, C> & ChartSource<T>)
  const { series, rows, format } = chart
  const gradientId = useChartId()

  return (
    <ChartFrame slot="area-chart" {...chart.frame}>
      <ChartContainer config={chart.config} patterns={patterns} className={chart.plotClassName}>
        <RechartsAreaChart {...chart.name} data={rows} margin={{ left: 0, right: 12, top: 8 }}>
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
          <ChartAxes formatTick={chart.formatTick} formatValue={format.axis} />
          <ChartRowTooltip
            indicator="line"
            formatValue={format.value}
            formatCategory={chart.formatCategory}
          />
          <ChartKey position={chart.legend} patterns={patterns} />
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
          {children}
        </RechartsAreaChart>
      </ChartContainer>
    </ChartFrame>
  )
}

export { AreaChart }
export type { AreaChartProps }
