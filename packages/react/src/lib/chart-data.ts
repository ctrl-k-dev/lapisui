/**
 * The pure half of the data-first charts: turns rows and column names into
 * the series, slices, colors and formats that `BarChart`, `LineChart`,
 * `AreaChart` and `DonutChart` draw. No React and no Recharts here.
 */
import type { ReactNode } from "react"

import type { Tone } from "@ctrl-k/lapis-react/lib/tone"

/** String keys of `T`. */
export type ChartCategoryKey<T> = Extract<keyof T, string>

/** Keys of `T` whose values are numbers, `null` and `undefined` allowed. */
export type ChartValueKey<T> = {
  [K in ChartCategoryKey<T>]-?: NonNullable<T[K]> extends number ? K : never
}[ChartCategoryKey<T>]

/** One series: a column key, or an object where the key needs a label or a fixed color. */
export type ChartSeries<T> =
  | ChartValueKey<T>
  | {
      /** The column to read. */
      key: ChartValueKey<T>
      /** Name in the legend, tooltip and table. Defaults to the key in sentence case. */
      label?: ReactNode
      /**
       * Color, as `--chart-N`. Defaults to the position in `series`. Set it when
       * a filter can remove series, so the others keep their colors.
       */
      tone?: Tone
    }

/**
 * A query result, described by shape. TanStack Query's `useQuery(...)` fits;
 * so does any object with these fields.
 */
export type ChartQuery<T> = {
  /** The rows. Rows from an earlier request keep being drawn while a new one runs or fails. */
  data: readonly T[] | undefined
  /** Waiting for the first rows. With no `data` and no `error`, only `false` means there is nothing to wait for. */
  isPending?: boolean
  /** Why the last request failed. Any truthy value shows the error state. */
  error?: unknown
  /** A request is running, first or not. */
  isFetching?: boolean
  /** Called with no arguments by the Retry button. Without it there is no button. */
  refetch?: () => unknown
}

/** `Intl.NumberFormat` options, or a function that formats one value. */
export type ChartValueFormat = Intl.NumberFormatOptions | ((value: number) => string)

/** Series and slices that get a color of their own. */
export const MAX_COLORS = 5
/** Rows in the hidden table. */
export const MAX_TABLE_ROWS = 100

const OVERFLOW_COLOR = "var(--muted-foreground)"

/* ------------------------------------------------------------------ */
/* Query state                                                         */
/* ------------------------------------------------------------------ */

export type ChartState<T> = {
  status: "loading" | "error" | "empty" | "ready"
  rows: readonly T[]
  /** The last refresh failed, but there is data from before it. */
  failedRefresh: boolean
  /** Fetching while there is data to show. */
  busy: boolean
}

const NO_ROWS: readonly never[] = []

export function resolveChartState<T>(
  data: readonly T[] | undefined,
  query: ChartQuery<T> | undefined
): ChartState<T> {
  const rows = (query ? query.data : data) ?? undefined
  const failed = Boolean(query?.error)
  if (rows) {
    return {
      status: rows.length ? "ready" : "empty",
      rows,
      failedRefresh: failed,
      busy: Boolean(query?.isFetching),
    }
  }
  const status = failed ? "error" : query && query.isPending !== false ? "loading" : "empty"
  return { status, rows: NO_ROWS, failedRefresh: false, busy: false }
}

/* ------------------------------------------------------------------ */
/* Labels and formats                                                  */
/* ------------------------------------------------------------------ */

/**
 * A column key as a label: `returningUsers` and `returning_users` become
 * "Returning users". Acronyms keep their case (`userID` is "User ID"), and a
 * key that already has spaces only gets a capital.
 */
export function humanizeKey(key: string): string {
  const trimmed = key.trim()
  let words = trimmed
  if (!/\s/.test(trimmed)) {
    const shouting = !/[a-z]/.test(trimmed) && /[_-]/.test(trimmed)
    words = (shouting ? trimmed.toLowerCase() : trimmed)
      // Separators, but not the point in a number ("v1.2").
      .replace(/[_-]+|\.(?!\d)|(?<!\d)\./g, " ")
      .replace(/([a-z\d])([A-Z])/g, "$1 $2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
      .split(" ")
      .filter(Boolean)
      .map((word) => (/[a-z]/.test(word) ? word.toLowerCase() : word))
      .join(" ")
  }
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key
}

export type ChartValueFormatters = {
  /** Tooltip, labels and table. */
  value: (value: number) => string
  /** Axis ticks. */
  axis: (value: number) => string
}

/**
 * A function formats everything. Options (or nothing) format values as given
 * and axis ticks in compact notation. Ticks keep three significant digits:
 * compact notation alone would round a tick at 1,650 to "1.7K".
 */
export function createValueFormatters(
  format: ChartValueFormat | undefined,
  locale: Intl.LocalesArgument
): ChartValueFormatters {
  if (typeof format === "function") return { value: format, axis: format }
  const value = new Intl.NumberFormat(locale, format)
  const setsDigits = Object.keys(format ?? {}).some((option) => option.endsWith("Digits"))
  const axis = new Intl.NumberFormat(locale, {
    notation: "compact",
    ...(setsDigits ? undefined : { maximumSignificantDigits: 3 }),
    ...format,
  })
  return { value: (n) => value.format(n), axis: (n) => axis.format(n) }
}

/** The default category label. Missing values are blank, not "null". */
export function formatCategory(value: unknown): string {
  return value == null ? "" : String(value)
}

/* ------------------------------------------------------------------ */
/* Series                                                              */
/* ------------------------------------------------------------------ */

export type ResolvedSeries = {
  /** `s0`, `s1`… The only name that reaches CSS, ids and Recharts. */
  id: string
  /** The column. */
  key: string
  label: ReactNode
  color: string
  /** Picks the dash and marker. Follows the color, and is never shared by two series. */
  cue: number
}

type SeriesInput = string | { key: string; label?: ReactNode; tone?: Tone }

/**
 * Gives each series its tone, else the color of its position. If another
 * series holds that color it takes the first free one, and when none is free,
 * the muted overflow color: a color never stands for two series unless the
 * caller pins the same tone twice.
 */
export function resolveSeries(series: readonly SeriesInput[]): ResolvedSeries[] {
  const items = series.map((item) => (typeof item === "string" ? { key: item } : item)) as {
    key: string
    label?: ReactNode
    tone?: Tone
  }[]
  const slots: (number | undefined)[] = items.map((item) => (item.tone ? item.tone - 1 : undefined))
  const pinned = new Set(slots)
  items.forEach((_, index) => {
    if (slots[index] === undefined && index < MAX_COLORS && !pinned.has(index)) slots[index] = index
  })
  const used = new Set(slots)
  for (let index = 0; index < items.length; index++) {
    if (slots[index] !== undefined) continue
    for (let slot = 0; slot < MAX_COLORS; slot++) {
      if (used.has(slot)) continue
      slots[index] = slot
      used.add(slot)
      break
    }
  }

  const cues = new Set<number>()
  let nextCue = MAX_COLORS
  return items.map((item, index) => {
    const slot = slots[index]
    let cue = slot ?? nextCue++
    if (cues.has(cue)) cue = nextCue++
    cues.add(cue)
    return {
      id: `s${index}`,
      key: item.key,
      label: item.label ?? humanizeKey(item.key),
      color: slot === undefined ? OVERFLOW_COLOR : `var(--chart-${slot + 1})`,
      cue,
    }
  })
}

/* ------------------------------------------------------------------ */
/* Rows                                                                */
/* ------------------------------------------------------------------ */

/** A finite number, or `null` for anything else, so a gap is drawn as a gap. */
export function toValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

/**
 * What Recharts gets instead of the caller's rows. Recharts spreads each row
 * into its shapes' props, so a column called `fill`, `width` or `style` would
 * otherwise change the drawing.
 */
export type ChartRow = {
  /** Position on the category axis: the value itself, or the row index (see `buildRows`). */
  category: string | number
  /** The caller's category value, for `categoryFormat`. */
  raw: unknown
} & { [id: `s${number}`]: number | null }

/**
 * One pass over the rows. The axis uses the category values, so a
 * `ReferenceLine x="Mar"` works. If a value repeats or is not a string,
 * number or date, it uses row indexes for the whole chart: Recharts finds the
 * hovered row by its category and would show the first match's numbers.
 */
export function buildRows(
  data: readonly unknown[],
  category: string,
  keys: readonly string[]
): ChartRow[] {
  const seen = new Set<string | number>()
  let usable = true
  const rows = data.map((item) => {
    const source = item as Record<string, unknown>
    const raw = source[category]
    const position = raw instanceof Date ? raw.getTime() : raw
    if (
      (typeof position !== "string" && typeof position !== "number") ||
      Number.isNaN(position) ||
      seen.has(position)
    ) {
      usable = false
    } else {
      seen.add(position)
    }
    const row = { category: position, raw } as ChartRow
    keys.forEach((key, index) => {
      row[`s${index}`] = toValue(source[key])
    })
    return row
  })
  if (!usable) rows.forEach((row, index) => (row.category = index))
  return rows
}

/** The first column that has values but not one number, such as decimals sent as strings. */
export function findTextColumn(data: readonly unknown[], keys: readonly string[]): string | undefined {
  return keys.find((key) => {
    const values = data.map((item) => (item as Record<string, unknown>)[key])
    return values.some((value) => value != null) && values.every((value) => toValue(value) === null)
  })
}

/* ------------------------------------------------------------------ */
/* Slices                                                              */
/* ------------------------------------------------------------------ */

export type ChartSlice = {
  id: string
  /** The caller's category value; `undefined` for "Other". */
  raw: unknown
  /** The folded tail, rather than a row. */
  other: boolean
  value: number
  color: string
}

/**
 * The slices of a donut: rows with a value above zero, at most five. Past
 * that, the four largest keep their data order and the rest are summed into
 * an "other" slice in the muted color, which no real category has.
 */
export function buildSlices(data: readonly unknown[], category: string, value: string): ChartSlice[] {
  const items = data
    .map((item) => {
      const source = item as Record<string, unknown>
      return { raw: source[category], value: toValue(source[value]) ?? 0 }
    })
    .filter((item) => item.value > 0)

  const folds = items.length > MAX_COLORS
  const largest = folds
    ? new Set([...items].sort((a, b) => b.value - a.value).slice(0, MAX_COLORS - 1))
    : undefined
  const slices: ChartSlice[] = items
    .filter((item) => !largest || largest.has(item))
    .map((item, index) => ({
      id: `s${index}`,
      raw: item.raw,
      other: false,
      value: item.value,
      color: `var(--chart-${index + 1})`,
    }))
  if (largest) {
    slices.push({
      id: `s${slices.length}`,
      raw: undefined,
      other: true,
      value: items.reduce((sum, item) => (largest.has(item) ? sum : sum + item.value), 0),
      color: OVERFLOW_COLOR,
    })
  }
  return slices
}
