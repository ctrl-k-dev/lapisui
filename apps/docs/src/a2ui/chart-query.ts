// Synthetic data owned by the demo host. Agents only receive the names and fields.
const datasets = {
  checkout_reqs: {
    filters: ["date", "environment"],
    partition: "bucket(date, day)",
    aggregates: {
      "p95(latency_ms)": { title: "Checkout p95 latency", field: "latency_ms", unit: "ms" },
      "count()": { title: "Checkout requests", field: "", unit: "requests" },
    },
    category: "date",
    rows: Array.from({ length: 7 }, (_, day) =>
      Array.from({ length: 24 }, (_, sample) => ({
        date: `2026-06-0${day + 1}`,
        environment: sample % 6 === 0 ? "staging" : "production",
        latency_ms: 85 + [0, 22, 50, 38, 19, 9, 4][day] + sample * 3,
      })),
    ).flat(),
  },
  invoice_exceptions: {
    filters: ["currency", "reason"],
    partition: "group(reason)",
    aggregates: {
      "sum(mismatch_usd)": { title: "Invoice mismatch by reason", field: "mismatch_usd", unit: "USD" },
      "count()": { title: "Invoice exceptions by reason", field: "", unit: "invoices" },
    },
    category: "reason",
    rows: [
      { currency: "USD", reason: "Unit price", mismatch_usd: 150 },
      { currency: "USD", reason: "Unit price", mismatch_usd: 225 },
      { currency: "USD", reason: "Quantity", mismatch_usd: 240 },
      { currency: "USD", reason: "Shipping", mismatch_usd: 95 },
      { currency: "CAD", reason: "Shipping", mismatch_usd: 0 },
    ],
  },
} satisfies Record<string, {
  filters: string[]
  partition: string
  aggregates: Record<string, { title: string; field: string; unit: string }>
  category: string
  rows: ReadonlyArray<Record<string, string | number>>
}>

const catalog: Record<string, (typeof datasets)[keyof typeof datasets]> = datasets

export function executeChartQuery(query: string) {
  if (query.length > 360) throw new Error("Use a chart query of at most 360 characters.")
  const source = /^select\(([a-z_]+)\)/.exec(query)
  if (!source) throw new Error("Start the chart query with select(dataset).")
  const name = source[1]
  if (!Object.hasOwn(catalog, name)) throw new Error(`Dataset unavailable: ${name}`)
  const dataset = catalog[name]
  let tail = query.slice(source[0].length)
  let rows: ReadonlyArray<Record<string, string | number>> = dataset.rows
  const filters: string[] = []

  for (let filter = /^\.filter\(([a-z_]+)\s*(==|>=)\s*"([^"\r\n]*)"\)/.exec(tail);
    filter;
    filter = /^\.filter\(([a-z_]+)\s*(==|>=)\s*"([^"\r\n]*)"\)/.exec(tail)) {
    const [expression, field, operator, value] = filter
    if (!(dataset.filters as readonly string[]).includes(field)) {
      throw new Error(`Filter field unavailable: ${field}`)
    }
    if (field === "date") {
      const date = new Date(value)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.valueOf())
        || date.toISOString().slice(0, 10) !== value) {
        throw new Error("Use a valid date in YYYY-MM-DD format.")
      }
    } else if (operator !== "==") {
      throw new Error(`Use == to compare ${field}.`)
    }
    rows = rows.filter((row) => operator === "==" ? row[field] === value : String(row[field]) >= value)
    filters.push(`${field} ${operator} ${value}`)
    tail = tail.slice(expression.length)
  }

  const partition = `.${dataset.partition}`
  if (!tail.startsWith(partition)) throw new Error(`Expected ${partition} after filters.`)
  const aggregate = /^\.aggregate\(([a-z0-9]+\([a-z_]*\))\)$/.exec(tail.slice(partition.length))
  const measures: Record<string, { title: string; field: string; unit: string }> = dataset.aggregates
  if (!aggregate || !Object.hasOwn(measures, aggregate[1])) {
    throw new Error(`Use one aggregate: ${Object.keys(measures).join(", ")}.`)
  }
  const operation = aggregate[1]
  const measure = measures[operation]
  const groups = new Map<string, number[]>()
  for (const row of rows) {
    const category = String(row[dataset.category])
    const group = groups.get(category) ?? []
    group.push(measure.field ? Number(row[measure.field]) : 1)
    groups.set(category, group)
  }

  const points = Array.from(groups, ([label, values]) => ({
    label,
    value: operation.startsWith("p95(")
      ? values.sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1]
      : values.reduce((sum, value) => sum + value, 0),
  })).sort((a, b) => dataset.category === "date" ? a.label.localeCompare(b.label) : b.value - a.value)
  return {
    title: measure.title,
    unit: measure.unit,
    source: name,
    filters,
    kind: dataset.category === "date" ? "line" as const : "bar" as const,
    points,
  }
}
