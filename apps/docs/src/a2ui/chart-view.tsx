import { BarChart } from "@ctrl-k/lapis-react/components/bar-chart"
import { LineChart } from "@ctrl-k/lapis-react/components/line-chart"

import { executeChartQuery } from "./chart-query"

export default function QueryChart({ query }: { query: string }) {
  let result: ReturnType<typeof executeChartQuery>
  try {
    result = executeChartQuery(query)
  } catch (error) {
    return <p role="alert" className="text-sm text-destructive">
      {error instanceof Error ? error.message : "Chart query failed."}
    </p>
  }

  const Chart = result.kind === "line" ? LineChart : BarChart
  const valueFormat: Intl.NumberFormatOptions = result.unit === "USD"
    ? { style: "currency", currency: "USD" }
    : result.unit === "ms" ? { style: "unit", unit: "millisecond" } : {}
  const description = `Demo data from ${result.source}${result.filters.length ? ` · ${result.filters.join(" · ")}` : ""}`
  return (
    <div className="w-full min-w-0">
      {result.points.length ? (
        <Chart title={result.title} description={description} data={result.points}
          category="label" series={[{ key: "value", label: result.unit }]} valueFormat={valueFormat} />
      ) : <p role="status" className="text-sm text-muted-foreground">No rows match the chart query.</p>}
    </div>
  )
}
