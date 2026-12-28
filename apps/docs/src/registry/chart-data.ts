/**
 * Sample rows shared by the Chart page and the data-first chart pages, so the
 * two ways to build a chart can be compared on the same data. Static, so
 * previews are deterministic.
 */
import type { ChartQuery } from "@ctrl-k/lapis-react/lib/chart-data"

export const VISITORS = [
  { month: "Jan", new: 1240, returning: 860 },
  { month: "Feb", new: 1380, returning: 920 },
  { month: "Mar", new: 1610, returning: 1050 },
  { month: "Apr", new: 1470, returning: 1180 },
  { month: "May", new: 1820, returning: 1290 },
  { month: "Jun", new: 2050, returning: 1420 },
]

export const LATENCY = [
  { day: "Mon", api: 182, search: 240, checkout: 310 },
  { day: "Tue", api: 176, search: 228, checkout: 296 },
  { day: "Wed", api: 205, search: 262, checkout: 288 },
  { day: "Thu", api: 191, search: 251, checkout: 342 },
  { day: "Fri", api: 168, search: 219, checkout: 305 },
  { day: "Sat", api: 152, search: 197, checkout: 271 },
  { day: "Sun", api: 148, search: 190, checkout: 264 },
]

export const STORAGE = [
  { quarter: "Q1 2025", images: 4.2, video: 6.1, documents: 1.8 },
  { quarter: "Q2 2025", images: 4.8, video: 7.0, documents: 2.0 },
  { quarter: "Q3 2025", images: 5.5, video: 8.4, documents: 2.1 },
  { quarter: "Q4 2025", images: 6.1, video: 9.2, documents: 2.4 },
  { quarter: "Q1 2026", images: 6.9, video: 10.5, documents: 2.6 },
  { quarter: "Q2 2026", images: 7.4, video: 11.8, documents: 2.9 },
]

export const LANGUAGES = [
  { language: "TypeScript", repos: 412 },
  { language: "Python", repos: 318 },
  { language: "Go", repos: 196 },
  { language: "Rust", repos: 141 },
  { language: "Java", repos: 87 },
  { language: "Ruby", repos: 42 },
]

export const BROWSERS = [
  { browser: "Chrome", visitors: 4620 },
  { browser: "Safari", visitors: 2310 },
  { browser: "Firefox", visitors: 1180 },
  { browser: "Edge", visitors: 940 },
  { browser: "Other", visitors: 450 },
]

/** The same rows with the long tail split out, to show the fold into "Other". */
export const BROWSERS_LONG = [
  { browser: "Chrome", visitors: 4620 },
  { browser: "Safari", visitors: 2310 },
  { browser: "Firefox", visitors: 1180 },
  { browser: "Edge", visitors: 940 },
  { browser: "Samsung Internet", visitors: 260 },
  { browser: "Opera", visitors: 120 },
  { browser: "Brave", visitors: 70 },
]

/** Rows as source text: `const name = [ { … }, ],` one row per line. */
export function dataCode(name: string, rows: readonly object[]) {
  return `const ${name} = [\n${rows
    .map((row) => `  ${JSON.stringify(row).replace(/"(\w+)":/g, "$1: ").replace(/,/g, ", ")},`)
    .join("\n")}\n]`
}

/** A static query result for each state a chart draws. */
export const QUERY_STATES = ["loading", "error", "empty", "stale", "ready"] as const
export type QueryState = (typeof QUERY_STATES)[number]

const failure = new Error("Network error")
const retry = () => undefined

export const QUERIES: Record<QueryState, ChartQuery<(typeof VISITORS)[number]>> = {
  loading: { data: undefined, isPending: true },
  error: { data: undefined, isPending: false, error: failure, refetch: retry },
  empty: { data: [], isPending: false },
  stale: { data: VISITORS, isPending: false, error: failure, refetch: retry },
  ready: { data: VISITORS, isPending: false },
}

/* ------------------------------------------------------------------ */
/* Pieces the data-first chart pages share                             */
/* ------------------------------------------------------------------ */

export const LEGEND_OPTIONS = ["top", "right", "bottom", "left", "none"] as const
export const LEGEND_TYPE = `"top" | "right" | "bottom" | "left" | false`

/** The `legend` control value as a prop, omitted when it is the default. */
export function legendProp(value: (typeof LEGEND_OPTIONS)[number], defaultValue: "top" | "right" | "bottom" | "left" | false = "bottom") {
  const prop = value === "none" ? false : value
  if (prop === defaultValue) return undefined
  return prop === false ? { __expr: "false" } : prop
}

/** The `legend` control value as a Recharts-free prop value for rendering. */
export function legendValue(value: (typeof LEGEND_OPTIONS)[number]) {
  return value === "none" ? false : value
}

/** The accessibility notes every data-first chart shares, first. */
export const SHARED_ARIA = [
  "The root is a `<figure>` named by `title`, or by `aria-label` or `aria-labelledby` when a Card already has a title. A development warning fires when there is no name.",
  "The same rows are rendered as a visually hidden `<table>` with formatted values, capped at 100 rows. Its caption says when it is cut short.",
  "While loading, the chart shows a skeleton with `role=\"status\"`. A failed request uses `role=\"alert\"`, with a Retry button when the query has `refetch`. A refresh in flight sets `aria-busy` on the figure.",
]
