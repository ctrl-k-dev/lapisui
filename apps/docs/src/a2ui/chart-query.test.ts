import { expect, it } from "vitest"

import { agentQueries, chartExample } from "./chart-examples"
import { executeChartQuery } from "./chart-query"
import { replay } from "./profile"

it("runs the agent's daily production p95 query against host data", () => {
  const result = executeChartQuery(agentQueries[0])
  expect(result.kind).toBe("line")
  expect(result.points).toHaveLength(6)
  expect(result.points.slice(0, 2)).toEqual([
    { label: "2026-06-02", value: 173 },
    { label: "2026-06-03", value: 201 },
  ])
})

it("runs the agent's invoice totals and request counts with distinct units", () => {
  expect(executeChartQuery(agentQueries[1])).toMatchObject({
    kind: "bar", unit: "USD",
    points: [{ label: "Unit price", value: 375 }, { label: "Quantity", value: 240 }, { label: "Shipping", value: 95 }],
  })
  expect(executeChartQuery(agentQueries[2]).points.map((point) => point.value)).toEqual(Array(6).fill(20))
})

it("rejects inline chart rows, unknown sources and aggregates outside the catalog", () => {
  const input = chartExample("latency", agentQueries[0])
  expect(() => replay(input.replace('"query":', '"data": [{"label":"Monday","value":42}], "query":'))).toThrow()
  expect(() => executeChartQuery(agentQueries[0].replace("checkout_reqs", "account_signups"))).toThrow("Dataset unavailable")
  expect(() => executeChartQuery(agentQueries[0].replace("p95(latency_ms)", "sum(latency_ms)"))).toThrow("Use one aggregate")
  expect(() => executeChartQuery(`${agentQueries[1]}.execute()`)).toThrow()
})
