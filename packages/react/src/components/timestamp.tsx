"use client"

import * as React from "react"

/**
 * - `absolute`: the date and time, such as "Dec 15, 2026, 9:41 AM". Never updates.
 * - `relative`: how long ago or how far off, such as "5 hours ago" or "in 2 days".
 * - `age`: how old, short, in the largest of days, hours and minutes, such as "5h".
 */
type TimestampFormat = "absolute" | "relative" | "age"

type DateInput = Date | string | number

/* ------------------------------------------------------------------ */
/* Clock: one timer per provider, woken at the next change            */
/* ------------------------------------------------------------------ */

type Entry = { notify: () => void; next: (now: number) => number; due: number }

/**
 * Keeps one timeout for every Timestamp that reads it. Each subscriber says
 * when its text next changes; the clock sleeps until the earliest of those.
 */
class Clock {
  private entries = new Set<Entry>()
  private timer: ReturnType<typeof setTimeout> | undefined

  subscribe(notify: () => void, next: (now: number) => number) {
    const entry: Entry = { notify, next, due: next(Date.now()) }
    this.entries.add(entry)
    this.schedule()
    return () => {
      this.entries.delete(entry)
      this.schedule()
    }
  }

  private schedule() {
    clearTimeout(this.timer)
    this.timer = undefined
    let due = Infinity
    for (const entry of this.entries) due = Math.min(due, entry.due)
    if (!Number.isFinite(due)) return
    // setTimeout overflows past 2^31-1 ms (~24.8 days).
    const delay = Math.min(Math.max(0, due - Date.now()), 2_147_483_647)
    this.timer = setTimeout(() => this.tick(), delay)
  }

  private tick() {
    const now = Date.now()
    const woken: Entry[] = []
    for (const entry of this.entries) {
      if (entry.due <= now) {
        entry.due = entry.next(now)
        woken.push(entry)
      }
    }
    this.schedule()
    for (const entry of woken) entry.notify()
  }
}

let defaultClock: Clock | undefined

type TimestampContextValue = {
  clock?: Clock
  now?: number
  initialNow?: number
  locale?: Intl.LocalesArgument
}

const TimestampContext = React.createContext<TimestampContextValue>({})

interface TimestampProviderProps {
  /**
   * A fixed time for every Timestamp inside. Nothing ticks. For tests,
   * screenshots and pages that show a snapshot.
   */
  now?: DateInput
  /**
   * The time the server rendered with. Timestamps render with it on the
   * server and while hydrating, so the HTML matches, then follow the live clock.
   * Absolute timestamps also need the same `options.timeZone` on server and
   * client, or a UTC server and a browser elsewhere print different times.
   */
  initialNow?: DateInput
  /** Locale for every Timestamp inside, unless one sets its own. */
  locale?: Intl.LocalesArgument
  children?: React.ReactNode
}

/** Shares one clock, and optionally a fixed time and a locale, with the Timestamps inside. */
function TimestampProvider({ now, initialNow, locale, children }: TimestampProviderProps) {
  const [clock] = React.useState(() => new Clock())
  const fixed = now === undefined ? undefined : toTime(now)
  const initial = initialNow === undefined ? undefined : toTime(initialNow)
  const value = React.useMemo(
    () => ({ clock, now: fixed, initialNow: initial, locale }),
    [clock, fixed, initial, locale]
  )
  return <TimestampContext.Provider value={value}>{children}</TimestampContext.Provider>
}

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Units for relative times, largest first. Months and years are approximate. */
const RELATIVE_UNITS = [
  ["year", 365 * DAY],
  ["month", 30 * DAY],
  ["day", DAY],
  ["hour", HOUR],
  ["minute", MINUTE],
  ["second", SECOND],
] as const satisfies readonly (readonly [Intl.RelativeTimeFormatUnit, number])[]

/** Units for ages, largest first. Under a minute is "0m". */
const AGE_UNITS = [
  ["day", DAY],
  ["hour", HOUR],
  ["minute", MINUTE],
] as const

const DEFAULT_ABSOLUTE: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" }

const formatters = new Map<string, Intl.DateTimeFormat | Intl.RelativeTimeFormat | Intl.NumberFormat>()

/** Intl formatters are slow to build and a table can hold hundreds of timestamps. */
function cached<T extends Intl.DateTimeFormat | Intl.RelativeTimeFormat | Intl.NumberFormat>(
  kind: string,
  locale: Intl.LocalesArgument,
  options: object,
  create: () => T
): T {
  const key = `${kind}|${String(locale ?? "")}|${JSON.stringify(options)}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = create()
    if (formatters.size > 200) formatters.clear()
    formatters.set(key, formatter)
  }
  return formatter as T
}

function toTime(input: DateInput): number {
  return input instanceof Date ? input.getTime() : new Date(input).getTime()
}

/** Rounds half away from zero, so past and future times change at the same points. */
const round = (x: number) => Math.sign(x) * Math.round(Math.abs(x))

function relativeParts(time: number, now: number) {
  const diff = time - now
  const rounded = round(diff / SECOND) * SECOND
  const [unit, size] = RELATIVE_UNITS.find(([, ms]) => Math.abs(rounded) >= ms) ?? RELATIVE_UNITS[5]
  // `|| 0` turns -0 into 0, which Intl would print as "0 seconds ago".
  return { unit, size, value: round(diff / size) || 0 }
}

function ageParts(time: number, now: number) {
  const elapsed = Math.max(0, now - time)
  const [unit, size] = AGE_UNITS.find(([, ms]) => elapsed >= ms) ?? AGE_UNITS[2]
  return { unit, size, value: Math.floor(elapsed / size) }
}

interface FormatOptions {
  format: TimestampFormat
  locale: Intl.LocalesArgument
  options?: Intl.DateTimeFormatOptions
  numeric: "auto" | "always"
  unitDisplay: "narrow" | "short" | "long"
}

/** The text a Timestamp shows for `time` when the time now is `now`. */
function formatTimestamp(time: number, now: number, o: FormatOptions): string {
  if (Number.isNaN(time)) return ""
  if (o.format === "absolute") {
    const options = o.options ?? DEFAULT_ABSOLUTE
    return cached("date", o.locale, options, () => new Intl.DateTimeFormat(o.locale, options)).format(time)
  }
  if (o.format === "relative") {
    const { unit, value } = relativeParts(time, now)
    const options = { numeric: o.numeric }
    return cached("rel", o.locale, options, () => new Intl.RelativeTimeFormat(o.locale, options)).format(
      value,
      unit
    )
  }
  const { unit, value } = ageParts(time, now)
  const options = { style: "unit", unit, unitDisplay: o.unitDisplay } as const
  return cached("num", o.locale, options, () => new Intl.NumberFormat(o.locale, options)).format(value)
}

/**
 * When the text next changes, after `now`. Relative times round, so they
 * change half a unit before each whole one, and switch unit as they cross
 * the size of the next unit. Ages floor, so they change on each whole unit.
 */
function nextChange(time: number, now: number, format: TimestampFormat): number {
  if (format === "absolute" || Number.isNaN(time)) return Infinity
  if (format === "age") {
    const { size } = ageParts(time, now)
    const elapsed = Math.max(0, now - time)
    return time + (Math.floor(elapsed / size) + 1) * size
  }
  const { size } = relativeParts(time, now)
  const index = RELATIVE_UNITS.findIndex(([, ms]) => ms === size)
  // Position in units since `time`. The rounded value changes at each n + 0.5.
  const x = (now - time) / size
  let due: number
  if (now >= time) {
    // Past: half rounds away from zero, so the larger value starts on the boundary.
    due = time + (Math.floor(x - 0.5) + 1.5) * size
    // Grows into the next larger unit.
    if (index > 0) due = Math.min(due, time + RELATIVE_UNITS[index - 1]![1] - SECOND / 2)
  } else {
    // Future: the larger value holds through the boundary, so the text changes
    // 1 ms after it. A boundary at or after now is still to come.
    const boundary = Math.ceil(x - 0.5) + 0.5
    due = time + boundary * size + (boundary < 0 ? 1 : 0)
    // Shrinks into the next smaller unit, 1 ms after the remaining time
    // rounds to under one of this unit. Seconds have no smaller unit.
    if (index < RELATIVE_UNITS.length - 1) due = Math.min(due, time - size + SECOND / 2 + 1)
  }
  return Math.max(due, now + 1)
}

/* ------------------------------------------------------------------ */
/* Timestamp                                                           */
/* ------------------------------------------------------------------ */

interface TimestampProps extends Omit<React.ComponentProps<"time">, "dateTime" | "children"> {
  /** The time to show: a Date, an ISO 8601 string or epoch milliseconds. */
  date: DateInput
  /** @default "absolute" */
  format?: TimestampFormat
  /**
   * A fixed time to measure `relative` and `age` from. Nothing ticks.
   * Overrides the provider's.
   */
  now?: DateInput
  /** Defaults to the provider's locale, then the runtime's. */
  locale?: Intl.LocalesArgument
  /**
   * Intl.DateTimeFormat options for `absolute`. Without `timeZone` the
   * runtime's zone is used; set it when server rendering, so the server and
   * the browser print the same time.
   * @default { dateStyle: "medium", timeStyle: "short" }
   */
  options?: Intl.DateTimeFormatOptions
  /** For `relative`: "auto" says "yesterday", "always" says "1 day ago". @default "auto" */
  numeric?: "auto" | "always"
  /** For `age`: "narrow" is "5h", "short" "5 hr", "long" "5 hours". @default "narrow" */
  unitDisplay?: "narrow" | "short" | "long"
}

const noop = () => () => {}

/**
 * A localised time in a `<time dateTime>` element. `relative` and `age`
 * re-render when their text changes, from a clock shared per
 * TimestampProvider (or one shared default clock without a provider).
 */
function Timestamp({
  date,
  format = "absolute",
  now: nowProp,
  locale: localeProp,
  options,
  numeric = "auto",
  unitDisplay = "narrow",
  ...props
}: TimestampProps) {
  const context = React.useContext(TimestampContext)
  const time = toTime(date)
  const fixed = nowProp !== undefined ? toTime(nowProp) : context.now
  const locale = localeProp ?? context.locale
  const live = fixed === undefined && format !== "absolute"
  // Used on the server and while hydrating without `initialNow`: read once per instance.
  const [mountNow] = React.useState(() => context.initialNow ?? Date.now())

  const formatOptions: FormatOptions = { format, locale, options, numeric, unitDisplay }
  const textAt = (now: number) => formatTimestamp(time, now, formatOptions)

  const subscribe = React.useCallback(
    (notify: () => void) => {
      if (!live) return noop()
      const clock = context.clock ?? (defaultClock ??= new Clock())
      return clock.subscribe(notify, (now) => nextChange(time, now, format))
    },
    [live, context.clock, time, format]
  )
  // Strings compare by value, so the snapshot is stable until the text changes.
  const text = React.useSyncExternalStore(
    subscribe,
    () => textAt(fixed ?? Date.now()),
    () => textAt(fixed ?? mountNow)
  )

  return (
    <time data-slot="timestamp" dateTime={Number.isNaN(time) ? undefined : new Date(time).toISOString()} {...props}>
      {text}
    </time>
  )
}

export { Timestamp, TimestampProvider }
export type { TimestampProps, TimestampProviderProps, TimestampFormat }
