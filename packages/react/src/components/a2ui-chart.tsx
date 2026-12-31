"use client"

import { memo } from "react"
import { AreaChart } from "@ctrl-k/lapis-react/components/area-chart"
import { DonutChart } from "@ctrl-k/lapis-react/components/donut-chart"
import { BarChart } from "@ctrl-k/lapis-react/components/bar-chart"
import { LineChart } from "@ctrl-k/lapis-react/components/line-chart"

export type A2uiChartResult = {
  title: string
  source: string
  unit: string
  kind: "line" | "bar" | "area" | "donut" | "pie"
  categoryLabel: string
  filters: readonly string[]
  range?: readonly [string, string]
  points: ReadonlyArray<{ label: string; value: number | null }>
  valueFormat?: Intl.NumberFormatOptions
}

export const A2uiChart = memo(function A2uiChart({ result }: { result: A2uiChartResult }) {
  const valueFormat: Intl.NumberFormatOptions = result.valueFormat ?? (result.unit === "USD"
    ? { style: "currency", currency: "USD" }
    : result.unit === "ms" ? { style: "unit", unit: "millisecond" } : {})
  const range = result.range ? `${result.range[0]} to ${result.range[1]} (UTC)` : ""
  const description = [
    `Source: ${result.source}`,
    ...result.filters,
    range,
    result.points.some((point) => point.value === null) ? "Gaps indicate missing observations" : "",
  ].filter(Boolean).join(" · ")
  const props = {
    title: result.title,
    description,
    data: result.points,
    category: "label" as const,
    valueFormat,
    labels: { category: result.categoryLabel, empty: "No rows match the chart query." },
  }
  const series = [{ key: "value" as const, label: result.unit }]
  let chart
  switch (result.kind) {
    case "line":
      chart = <LineChart {...props} series={series} curve="linear" />
      break
    case "bar":
      chart = <BarChart {...props} series={series} />
      break
    case "area":
      chart = <AreaChart {...props} series={series} curve="linear" stacked={false} />
      break
    case "donut":
    case "pie":
      chart = <DonutChart {...props} value="value" variant={result.kind}
        labels={{ ...props.labels, value: result.unit }} />
      break
  }

  return <div className="w-full min-w-0">{chart}</div>
})
