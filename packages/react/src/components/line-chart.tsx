"use client"

import * as React from "react"
import { Line, LineChart as RechartsLineChart } from "recharts"

import {
  ChartContainer,
  chartMarkers,
  type ChartConfig,
  type ChartMarkerShape,
} from "@ctrl-k/lapis-react/components/chart"
import type { ChartCategoryKey } from "@ctrl-k/lapis-react/lib/chart-data"
import {
  ChartAxes,
  ChartFrame,
  ChartKey,
  ChartRowTooltip,
  useCartesianChart,
  type ChartSeriesProps,
  type ChartSource,
} from "@ctrl-k/lapis-react/lib/chart-frame"

type LineChartProps<T extends object, C extends ChartCategoryKey<T> = ChartCategoryKey<T>> =
  ChartSeriesProps<T, C> &
    ChartSource<T> & {
      /**
       * `smooth` or `linear` for measures that vary continuously, `step` for
       * values that change in jumps.
       * @default "smooth"
       */
      curve?: "smooth" | "linear" | "step"
      /** A marker on every point, in a different shape per series. @default on up to 30 points */
      markers?: boolean
    }

const CURVES = { smooth: "monotone", linear: "linear", step: "step" } as const
const MARKERS: readonly ChartMarkerShape[] = ["circle", "square", "triangle", "diamond"]
const DASHES = [undefined, "6 3", "2 3", "10 3 2 3", "12 5"] as const
const MAX_MARKED_POINTS = 30

/** Legend and tooltip glyphs for lines without markers: a piece of the line itself. */
const DASH_ICONS = DASHES.map((dash) => {
  function DashIcon({ id }: { id: string }) {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 12" className="w-6! shrink-0">
        <line x1={0} y1={6} x2={24} y2={6} stroke={`var(--color-${id})`} strokeWidth={2} strokeDasharray={dash} />
      </svg>
    )
  }
  return DashIcon
})

/** Shows change over time or another ordered category. Pass rows (or a query) and the names of the columns. */
function LineChart<T extends object, C extends ChartCategoryKey<T> = ChartCategoryKey<T>>({
  curve = "smooth",
  markers,
  children,
  ...props
}: LineChartProps<T, C>) {
  const chart = useCartesianChart<T, C>("LineChart", props as ChartSeriesProps<T, C> & ChartSource<T>)
  const { series, rows, format } = chart
  const marked = markers ?? rows.length <= MAX_MARKED_POINTS

  // Lines differ by dash, and by marker when there are markers. The legend
  // shows whichever tells them apart.
  const cues = series.map((item) => `${item.id}:${item.cue}`).join()
  const icons = React.useMemo(
    () =>
      cues.split(",").map((entry) => {
        const [id = "", cue] = entry.split(":")
        const Icon = DASH_ICONS[Number(cue) % DASHES.length]!
        return () => <Icon id={id} />
      }),
    [cues]
  )
  const config: ChartConfig = {}
  series.forEach(({ id, label, color, cue }, index) => {
    config[id] = marked
      ? { label, color, marker: MARKERS[cue % MARKERS.length] }
      : { label, color, icon: icons[index] }
  })

  return (
    <ChartFrame slot="line-chart" {...chart.frame}>
      <ChartContainer config={config} className={chart.plotClassName}>
        <RechartsLineChart {...chart.name} data={rows} margin={{ left: 0, right: 12, top: 8 }}>
          <ChartAxes formatTick={chart.formatTick} formatValue={format.axis} />
          <ChartRowTooltip
            indicator="line"
            formatValue={format.value}
            formatCategory={chart.formatCategory}
          />
          <ChartKey position={chart.legend} />
          {series.map(({ id, cue }) => {
            const marker = chartMarkers[MARKERS[cue % MARKERS.length]!]
            return (
              <Line
                key={id}
                dataKey={id}
                name={id}
                type={CURVES[curve]}
                stroke={`var(--color-${id})`}
                strokeWidth={2}
                strokeDasharray={DASHES[cue % DASHES.length]}
                dot={marked ? marker : false}
                activeDot={marker}
                isAnimationActive={false}
              />
            )
          })}
          {children}
        </RechartsLineChart>
      </ChartContainer>
    </ChartFrame>
  )
}

export { LineChart }
export type { LineChartProps }
