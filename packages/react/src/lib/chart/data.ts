/**
 * The pure half of the data-first charts: turns rows and column names into
 * the series, slices, colors and formats that `BarChart`, `LineChart`,
 * `AreaChart` and `DonutChart` draw. No React here, and nothing of the library
 * that draws them.
 */
import type { ReactNode } from "react"

import type { Tone } from "@ctrl-k/lapis-react/lib/tone"

import { createDurationFormatter, createShortDurationFormatter } from "./duration"
import type { ChartDurationFormat, ChartValueFormat } from "./types"

/** Series and slices that get a color of their own. */
export const MAX_COLORS = 5
/** Rows in the hidden table. */
export const MAX_TABLE_ROWS = 100

const OVERFLOW_COLOR = "var(--muted-foreground)"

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
  /** Tooltip and labels. */
  value: (value: number) => string
  /** Axis ticks. `step` is the distance between two of them. */
  axis: (value: number, step?: number) => string
  /** Where even the text of the axis has no room. */
  short: (value: number) => string
  /** The table and list for screen readers, which would read "2h 44m" as letters. */
  spoken: (value: number) => string
}

/** The unit of the values, if they are durations. */
export function durationUnit(format: ChartValueFormat | undefined): ChartDurationFormat["unit"] | undefined {
  return typeof format === "object" && format.style === "duration" ? format.unit : undefined
}

/**
 * A function formats everything. Options (or nothing) format values as given
 * and axis ticks in compact notation. Ticks keep three significant digits:
 * compact notation alone would round a tick at 1,650 to "1.7K". Durations are
 * short as they are, and spelled out for screen readers.
 */
export function createValueFormatters(
  format: ChartValueFormat | undefined,
  locale: Intl.LocalesArgument
): ChartValueFormatters {
  if (typeof format === "function") return { value: format, axis: (n) => format(n), short: format, spoken: format }
  if (format?.style === "duration") {
    const narrow = createDurationFormatter(format.unit, locale, "narrow")
    return {
      value: narrow,
      axis: narrow,
      short: createShortDurationFormatter(format.unit, locale, narrow),
      spoken: createDurationFormatter(format.unit, locale, "long"),
    }
  }
  const value = new Intl.NumberFormat(locale, format)
  const setsDigits = Object.keys(format ?? {}).some((option) => option.endsWith("Digits"))
  const axis = new Intl.NumberFormat(locale, {
    notation: "compact",
    ...(setsDigits ? undefined : { maximumSignificantDigits: 3 }),
    ...format,
  })
  const formatOne = (n: number) => value.format(n)
  const formatTick = (n: number) => axis.format(n)
  return { value: formatOne, axis: formatTick, short: formatTick, spoken: formatOne }
}

/** The default category label. Missing values are blank, not "null". */
export function formatCategory(value: unknown): string {
  return value == null ? "" : String(value)
}

/* ------------------------------------------------------------------ */
/* Series                                                              */
/* ------------------------------------------------------------------ */

export type ResolvedSeries = {
  /** `s0`, `s1`… The only name that reaches CSS, ids and the chart library. */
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
 * What the plot gets instead of the caller's rows. Recharts spreads each row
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
 * One pass over the rows. The axis uses the category values. If a value repeats
 * or is not a string, number or date, it uses row indexes for the whole chart:
 * Recharts finds the hovered row by its category and would show the first
 * match's numbers.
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

/**
 * How a chart stacks its series. Bars put values below zero under the axis and
 * the others on top of it (`apart`); areas add every value to the sum of the
 * series before it (`running`).
 */
export type ChartStacking = "apart" | "running" | undefined

/** The lowest and highest point that the marks reach, zero included, and whether there are any marks. */
export function findExtent(rows: readonly ChartRow[], series: number, stacking: ChartStacking) {
  let min = 0
  let max = 0
  let hasValues = false
  for (const row of rows) {
    let below = 0
    let above = 0
    for (let index = 0; index < series; index++) {
      const value = row[`s${index}`] ?? 0
      hasValues ||= row[`s${index}`] != null
      if (stacking === "running") below = above += value
      else if (!stacking) below = above = value
      else if (value < 0) below += value
      else above += value
      if (below < min) min = below
      if (above > max) max = above
    }
  }
  return { min, max, hasValues }
}

/** The first column that has values but not one number, such as decimals sent as strings. */
export function findTextColumn(data: readonly unknown[], keys: readonly string[]): string | undefined {
  return keys.find((key) => {
    const values = data.map((item) => (item as Record<string, unknown>)[key])
    return values.some((value) => value != null) && values.every((value) => toValue(value) === null)
  })
}

/* ------------------------------------------------------------------ */
/* Reference lines                                                     */
/* ------------------------------------------------------------------ */

export type ResolvedReferenceLine = {
  axis: "value" | "category"
  /** Position on that axis. */
  position: string | number
  /** The value or category itself, for the formats. */
  raw: unknown
  label?: string
}

type ReferenceLineInput = { value?: number; category?: unknown; label?: string }

/** The lines to draw, and the categories that no row has. A value that is not finite is left out. */
export function resolveReferenceLines(lines: readonly ReferenceLineInput[], rows: readonly ChartRow[]) {
  const time = (value: unknown) => (value instanceof Date ? value.getTime() : value)
  const drawn: ResolvedReferenceLine[] = []
  const unmatched: unknown[] = []
  for (const { value, category, label } of lines) {
    if (value !== undefined) {
      if (Number.isFinite(value)) drawn.push({ axis: "value", position: value, raw: value, label })
      continue
    }
    const row = rows.find((item) => time(item.raw) === time(category))
    if (row) drawn.push({ axis: "category", position: row.category, raw: row.raw, label })
    else unmatched.push(category)
  }
  return { drawn, unmatched }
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
 *
 * Up to five rows, a slice's id and color follow the row, so the others keep
 * theirs when a value drops to zero.
 */
export function buildSlices(data: readonly unknown[], category: string, value: string): ChartSlice[] {
  const items = data
    .map((item, row) => {
      const source = item as Record<string, unknown>
      return { row, raw: source[category], value: toValue(source[value]) ?? 0 }
    })
    .filter((item) => item.value > 0)

  const folds = items.length > MAX_COLORS
  const largest = folds
    ? new Set([...items].sort((a, b) => b.value - a.value).slice(0, MAX_COLORS - 1))
    : undefined
  const slices: ChartSlice[] = items
    .filter((item) => !largest || largest.has(item))
    .map((item, index) => {
      const slot = data.length > MAX_COLORS ? index : item.row
      return {
        id: `s${slot}`,
        raw: item.raw,
        other: false,
        value: item.value,
        color: `var(--chart-${slot + 1})`,
      }
    })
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

/* ------------------------------------------------------------------ */
/* Props                                                               */
/* ------------------------------------------------------------------ */

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== "object" || value === null || "$$typeof" in value) return false
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/**
 * Plain objects, arrays and dates by value; everything else, such as functions
 * and React elements (which can be cyclic), by identity.
 */
function isSame(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((item, index) => isSame(item, b[index]))
  }
  if (a instanceof Date) return b instanceof Date && Object.is(a.getTime(), b.getTime())
  if (!isPlainObject(a) || !isPlainObject(b)) return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && isSame(a[key], b[key]))
  )
}

/** Compared by identity whatever they hold: rows can be many, and a ref object is itself. */
const BY_IDENTITY = new Set(["data", "ref"])

/**
 * Whether a chart with these props would draw the same. Options that are
 * usually written inline, such as `series` and `referenceLines`, are compared by value.
 */
export function sameChartProps(a: object, b: object): boolean {
  const [before, after] = [a as Record<string, unknown>, b as Record<string, unknown>]
  const keys = Object.keys(before)
  return (
    keys.length === Object.keys(after).length &&
    keys.every(
      (key) =>
        Object.hasOwn(after, key) &&
        (BY_IDENTITY.has(key) ? Object.is(before[key], after[key]) : isSame(before[key], after[key]))
    )
  )
}

/* ------------------------------------------------------------------ */
/* Fonts                                                               */
/* ------------------------------------------------------------------ */

const familyName = (name: string) => name.trim().replace(/^(["'])(.*)\1$/, "$2").toLowerCase()

/**
 * Whether text in the CSS `font-family` list may be drawn with one of these
 * font faces: the family is in the list, and the face has one of the text's
 * characters. Large families are split into faces by `unicode-range`.
 */
export function usesFontFace(
  fontFamily: string,
  text: string,
  faces: readonly Pick<FontFace, "family" | "unicodeRange">[]
): boolean {
  const families = new Set(fontFamily.match(/"[^"]*"|'[^']*'|[^,]+/g)?.map(familyName))
  return faces.some((face) => {
    if (!families.has(familyName(face.family))) return false
    const ranges = [...face.unicodeRange.matchAll(/U\+([\da-f]+)(?:-([\da-f]+))?/gi)].map(
      ([, from = "", to = from]) => [parseInt(from, 16), parseInt(to, 16)] as const
    )
    if (!ranges.length) return true
    return [...text].some((character) => {
      const code = character.codePointAt(0)!
      return ranges.some(([from, to]) => code >= from && code <= to)
    })
  })
}
