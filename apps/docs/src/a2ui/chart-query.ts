// Synthetic data owned by the demo host. Agents only receive the names and fields.
const datasets: Record<string, Dataset> = {
  checkout_reqs: {
    filters: { date: [], environment: ["production", "staging"] },
    partition: "bucket(date, day)",
    aggregates: {
      "p95(latency_ms)": { title: "Checkout p95 latency", field: "latency_ms", unit: "ms" },
      "count()": { title: "Checkout requests", field: "", unit: "requests" },
    },
    category: "date",
    coverage: ["2026-06-01", "2026-06-07"],
    rows: Array.from({ length: 7 }, (_, day) =>
      Array.from({ length: 24 }, (_, sample) => ({
        date: `2026-06-0${day + 1}`,
        environment: sample % 6 === 0 ? "staging" : "production",
        latency_ms: 85 + [0, 22, 50, 38, 19, 9, 4][day] + sample * 3 + (sample % 6 === 0 ? 100 : 0),
      })),
    ).flat().filter((row) => row.date !== "2026-06-04"),
  },
  invoice_exceptions: {
    filters: { currency: ["USD", "CAD"], reason: ["Unit price", "Quantity", "Shipping"] },
    partition: "group(reason)",
    aggregates: {
      "sum(mismatch_usd)": { title: "Invoice mismatch by reason", field: "mismatch_usd", unit: "USD" },
      "count()": { title: "Invoice exceptions by reason", field: "", unit: "exception rows" },
    },
    category: "reason",
    rows: [
      { currency: "USD", reason: "Unit price", mismatch_usd: 150 },
      { currency: "USD", reason: "Unit price", mismatch_usd: 225 },
      { currency: "USD", reason: "Quantity", mismatch_usd: 240 },
      { currency: "USD", reason: "Shipping", mismatch_usd: 95 },
      { currency: "CAD", reason: "Shipping", mismatch_cad: 650 },
    ],
  },
}

type Dataset = {
  filters: Record<string, readonly string[]>
  partition: string
  aggregates: Record<string, { title: string; field: string; unit: string }>
  category: string
  coverage?: [string, string]
  rows: ReadonlyArray<Record<string, string | number>>
}

export const chartCapabilities = Object.entries(datasets).map(([name, dataset]) => ({
  name,
  partition: dataset.partition,
  filters: Object.entries(dataset.filters).map(([field, values]) => values.length
    ? `${field} (${values.join(" / ")})`
    : `${field} (YYYY-MM-DD)`),
  measures: Object.keys(dataset.aggregates),
}))

export function executeChartQuery(query: string) {
  if (query.length > 360) throw new Error("Use a chart query of at most 360 characters.")
  const source = /^select\(([a-z_]+)\)/.exec(query)
  if (!source) throw new Error("Start the chart query with select(dataset).")
  const name = source[1]
  if (!Object.hasOwn(datasets, name)) throw new Error(`Dataset unavailable: ${name}. Use ${Object.keys(datasets).join(" or ")}.`)
  const dataset = datasets[name]
  let tail = query.slice(source[0].length)
  let rows = dataset.rows
  const filters: string[] = []
  const selected = new Map<string, string>()
  let dateOperator = ""

  for (let filter = /^\.filter\(([a-z_]+)\s*(==|>=)\s*"([^"\r\n]*)"\)/.exec(tail);
    filter;
    filter = /^\.filter\(([a-z_]+)\s*(==|>=)\s*"([^"\r\n]*)"\)/.exec(tail)) {
    const [expression, field, operator, value] = filter
    const fields = dataset.filters
    if (!Object.hasOwn(fields, field)) {
      throw new Error(`Filter field unavailable: ${field}. Use ${Object.keys(fields).join(" or ")}.`)
    }
    if (selected.has(field)) throw new Error(`Use only one filter per field: ${field}.`)
    if (field === "date") {
      const date = new Date(value)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.valueOf())
        || date.toISOString().slice(0, 10) !== value) {
        throw new Error("Use a valid date in YYYY-MM-DD format.")
      }
    } else if (operator !== "==") {
      throw new Error(`Use == to compare ${field}.`)
    } else if (!fields[field].includes(value)) {
      throw new Error(`Use one ${field}: ${fields[field].join(", ")}.`)
    }
    selected.set(field, value)
    if (field === "date") dateOperator = operator
    rows = rows.filter((row) => operator === "==" ? row[field] === value : String(row[field]) >= value)
    filters.push(`${field} ${operator} ${value}`)
    tail = tail.slice(expression.length)
  }

  const partition = `.${dataset.partition}`
  if (!tail.startsWith(partition)) throw new Error(`Expected ${partition} after filters.`)
  const aggregate = /^\.aggregate\(([a-z0-9]+\([a-z_]*\))\)$/.exec(tail.slice(partition.length))
  const measures = dataset.aggregates
  if (!aggregate || !Object.hasOwn(measures, aggregate[1])) {
    throw new Error(`Use one aggregate: ${Object.keys(measures).join(", ")}.`)
  }
  const operation = aggregate[1]
  const measure = measures[operation]
  if (measure.unit === "USD" && selected.get("currency") !== "USD") {
    throw new Error('USD totals require .filter(currency == "USD").')
  }
  const groups = new Map<string, number[]>()
  for (const row of rows) {
    const category = String(row[dataset.category])
    const group = groups.get(category) ?? []
    group.push(measure.field ? Number(row[measure.field]) : 1)
    groups.set(category, group)
  }

  let range: [string, string] | undefined
  if (dataset.coverage) {
    const [first, last] = dataset.coverage
    const bound = selected.get("date") ?? first
    const from = bound > first ? bound : first
    const to = dateOperator === "==" && bound < last ? bound : last
    if (from <= to) {
      range = [from, to]
      if (groups.size) {
        for (let day = Date.parse(from); day <= Date.parse(to); day += 86_400_000) {
          const label = new Date(day).toISOString().slice(0, 10)
          if (!groups.has(label)) groups.set(label, [])
        }
      }
    }
  }
  for (const [field, choices] of Object.entries(dataset.filters)) {
    if (choices.length && !selected.has(field)) filters.push(`${field}: all`)
  }

  const points = Array.from(groups, ([label, values]) => ({
    label,
    value: !values.length ? null : operation.startsWith("p95(")
      ? values.sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1]
      : values.reduce((sum, value) => sum + value, 0),
  })).sort((a, b) => dataset.category === "date" ? a.label.localeCompare(b.label) : (b.value ?? 0) - (a.value ?? 0))
  return {
    title: measure.title,
    unit: measure.unit,
    source: name,
    filters,
    range,
    kind: dataset.category === "date" ? "line" as const : "bar" as const,
    categoryLabel: dataset.category === "date" ? "Day (UTC)" : "Reason",
    points,
  }
}

export type ChartResult = ReturnType<typeof executeChartQuery>
export type ChartBinding = { surfaceId: string; result: ChartResult }
