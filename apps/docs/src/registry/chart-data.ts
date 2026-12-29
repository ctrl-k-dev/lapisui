/**
 * Sample rows shared by the Chart page and the bar, line, area and donut chart
 * pages. Static, so previews are deterministic.
 */
import type { ChartData, ChartLegendPosition } from "@ctrl-k/lapis-react"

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

export const UPLOAD_FAILURES = [
  { reason: "Upload rejected, file too large", uploads: 184 },
  { reason: "Upload rejected, file type not allowed", uploads: 131 },
  { reason: "Connection lost before the upload finished", uploads: 96 },
  { reason: "Storage quota reached", uploads: 58 },
  { reason: "Virus scan timed out", uploads: 23 },
  { reason: "Cancelled", uploads: 12 },
]

/** Seconds that each CI job spent in each phase. */
export const CI_JOBS = [
  { job: "Lint", queued: 35, building: 190, testing: 25 },
  { job: "Unit tests", queued: 80, building: 610, testing: 1740 },
  { job: "Browser tests", queued: 140, building: 960, testing: 7530 },
  { job: "Package", queued: 55, building: 3600, testing: 420 },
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

/** What a chart draws for a promise. */
export const PROMISE_STATES = ["loading", "error", "empty", "stale", "ready"] as const
export type PromiseState = (typeof PROMISE_STATES)[number]

type VisitorData = ChartData<(typeof VISITORS)[number]>

const failed: VisitorData = Promise.reject(new Error("Network error"))
failed.then(undefined, () => {}) // not every page that loads this module draws it

/** A promise in each state. `stale` is the rejected one, passed after rows. */
export const PROMISES: Record<PromiseState, VisitorData> = {
  loading: new Promise(() => {}),
  error: failed,
  empty: Promise.resolve([]),
  stale: failed,
  ready: Promise.resolve(VISITORS),
}

/* ------------------------------------------------------------------ */
/* Pieces the data-first chart pages share                             */
/* ------------------------------------------------------------------ */

export const LEGEND_OPTIONS = ["top", "bottom", "start", "end", "none"] as const
export const LEGEND_TYPE = `"top" | "bottom" | "start" | "end" | false`

/** The `legend` control value as a prop, omitted when it is the default. */
export function legendProp(value: (typeof LEGEND_OPTIONS)[number], defaultValue: ChartLegendPosition = "bottom") {
  const prop = value === "none" ? false : value
  if (prop === defaultValue) return undefined
  return prop === false ? { __expr: "false" } : prop
}

/** The `legend` control value as the prop, for rendering. */
export function legendValue(value: (typeof LEGEND_OPTIONS)[number]) {
  return value === "none" ? false : value
}

/** The accessibility notes every data-first chart shares, first. */
export const SHARED_ARIA = [
  "The root is a `<figure>` named by `title`, or by `aria-label` or `aria-labelledby` when a Card already has a title. A development warning fires when there is no name.",
  "The same rows are rendered as a visually hidden `<table>` with formatted values, capped at 100 rows. Its caption says when it is cut short.",
  "While loading, the chart shows a skeleton with `role=\"status\"`. A rejected promise uses `role=\"alert\"`, with a Retry button when you pass `onRetry`. While a new promise is pending, the figure has `aria-busy`.",
  "New rows are not announced and don't move focus. The table always has the rows that are drawn.",
]

export const SHARED_KEYBOARD = [
  { key: "Tab", action: "Moves to the plot, which shows a focus outline, then to the Retry button when there is one." },
  { key: "ArrowLeft / ArrowRight", action: "With the plot focused, moves the tooltip to the previous or next row." },
  { key: "Escape", action: "Hides the tooltip. Focus stays on the plot." },
]
