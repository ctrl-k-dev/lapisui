import { expect, it } from "vitest"

import { agentQueries, chartExample } from "./chart-examples"
import { parseA2uiChartQuery } from "@ctrl-k/lapis-react/lib/a2ui-query"
import { executeChartQuery } from "./chart-query"
import { applyMessage, initialSurface, replay } from "@ctrl-k/lapis-react/lib/a2ui"

it("runs the agent's daily production p95 query against host data", () => {
  const result = executeChartQuery(agentQueries[0])
  expect(result.kind).toBe("line")
  expect(result.points).toHaveLength(6)
  expect(result.points.slice(0, 3)).toEqual([
    { label: "2026-06-02", value: 173 },
    { label: "2026-06-03", value: 201 },
    { label: "2026-06-04", value: null },
  ])
})

it("runs the agent's invoice totals and request counts with distinct units", () => {
  expect(executeChartQuery(agentQueries[1])).toMatchObject({
    kind: "bar", unit: "USD",
    points: [{ label: "Unit price", value: 375 }, { label: "Quantity", value: 240 }, { label: "Shipping", value: 95 }],
  })
  expect(executeChartQuery(agentQueries[2]).points.map((point) => point.value)).toEqual([20, 20, null, 20, 20, 20])
})

it("rejects inline chart rows, unknown sources and aggregates outside the catalog", () => {
  const input = chartExample("latency", "result_1")
  const result = executeChartQuery(agentQueries[0])
  const initial = initialSurface({ chartResults: new Map([["result_1", { surfaceId: "latency", result }]]) })
  expect(() => replay(input.replace('"resultId":', '"data": [{"label":"Monday","value":42}], "resultId":'), initial)).toThrow()
  expect(() => replay(input.replace('"resultId":', '"query": "select(other)", "resultId":'), initial)).toThrow()
  expect(() => replay(input)).toThrow("Chart result unavailable")
  expect(() => replay(chartExample("other", "result_1"), initial)).toThrow("Chart result unavailable")
  expect(replay(input, initial).reduce(applyMessage, initial).chartResults?.get("result_1")?.result).toBe(result)
  expect(() => executeChartQuery(agentQueries[0].replace("checkout_reqs", "account_signups"))).toThrow("Dataset unavailable")
  expect(() => executeChartQuery(agentQueries[0].replace("p95(latency_ms)", "sum(latency_ms)"))).toThrow("Use one aggregate")
  expect(() => executeChartQuery(`${agentQueries[1]}.execute()`)).toThrow()
})

it("rejects misspelled dimensions and requires explicit USD for USD totals", () => {
  expect(() => executeChartQuery(agentQueries[0].replace("production", "prd"))).toThrow("production, staging")
  expect(() => executeChartQuery(agentQueries[1].replace('"USD"', '"CAD"'))).toThrow("USD totals require")
  expect(() => executeChartQuery(agentQueries[1].replace('.filter(currency == "USD")', ""))).toThrow("USD totals require")
})

it("preserves leading missing days and discloses when environments are combined", () => {
  const startingOnGap = executeChartQuery(agentQueries[0].replace("2026-06-02", "2026-06-04"))
  expect(startingOnGap.range).toEqual(["2026-06-04", "2026-06-07"])
  expect(startingOnGap.points[0]).toEqual({ label: "2026-06-04", value: null })

  const allEnvironments = executeChartQuery(agentQueries[0].replace('.filter(environment == "production")', ""))
  expect(allEnvironments.filters).toContain("environment: all")
  expect(allEnvironments.points[0].value).toBeGreaterThan(173)
})

it("parses queries into typed plans before the data provider sees them", () => {
  expect(parseA2uiChartQuery('select( events2 ).filter(type == "A.B").group(type).aggregate(count())')).toEqual({
    source: "events2",
    filters: [{ field: "type", operator: "==", value: "A.B" }],
    partition: { kind: "group", field: "type" },
    aggregate: { name: "count" },
  })
  expect(() => parseA2uiChartQuery("select(events).group(kind).aggregate(sum(value, other))")).toThrow("column")
  expect(() => parseA2uiChartQuery("select(events).group(kind).aggregate(count()).sort()")).toThrow("end of query")
})
