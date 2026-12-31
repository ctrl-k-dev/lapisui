import { memo } from "react"
import { BarChart } from "@ctrl-k/lapis-react/components/bar-chart"
import { LineChart } from "@ctrl-k/lapis-react/components/line-chart"

import type { ChartResult } from "./chart-query"

export default memo(function QueryChart({ result }: { result: ChartResult }) {
  const valueFormat: Intl.NumberFormatOptions = result.unit === "USD"
    ? { style: "currency", currency: "USD" }
    : result.unit === "ms" ? { style: "unit", unit: "millisecond" } : {}
  const range = result.range ? `${result.range[0]} to ${result.range[1]} (UTC)` : ""
  const description = [
    `Demo data from ${result.source}`,
    ...result.filters,
    range,
    result.points.some((point) => point.value === null) ? "Gaps indicate missing observations" : "",
  ].filter(Boolean).join(" · ")
  const props = {
    title: result.title,
    description,
    data: result.points,
    category: "label" as const,
    series: [{ key: "value" as const, label: result.unit }],
    valueFormat,
    labels: { category: result.categoryLabel, empty: "No rows match the chart query." },
  }
  return (
    <div className="w-full min-w-0">
      {result.kind === "line" ? <LineChart {...props} curve="linear" /> : <BarChart {...props} />}
    </div>
  )
})
