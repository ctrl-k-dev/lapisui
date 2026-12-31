import { a2uiCatalogId as catalogId, a2uiChartCatalogId } from "@ctrl-k/lapis-react/lib/a2ui"

export const agentQueries = [
  'select(checkout_reqs).filter(environment == "production").filter(date >= "2026-06-02").bucket(date, day).aggregate(p95(latency_ms))',
  'select(invoice_exceptions).filter(currency == "USD").group(reason).aggregate(sum(mismatch_usd))',
  'select(checkout_reqs).filter(environment == "production").filter(date >= "2026-06-02").bucket(date, day).aggregate(count())',
  null,
] as const

export function chartExample(surfaceId: string, resultId: string) {
  return JSON.stringify([{
    version: "1.0",
    createSurface: { surfaceId, catalogId, components: [{ id: "root", component: "MetricChart", "@catalogId": a2uiChartCatalogId, resultId }] },
  }], null, 2)
}
