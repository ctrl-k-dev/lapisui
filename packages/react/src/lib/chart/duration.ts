/**
 * Durations as text, such as "2h 44m". The words and how they join come from
 * `Intl`, in the way that `Intl.DurationFormat` is specified, which is too new
 * to rely on. No React here, and nothing of the library that draws the charts.
 */
import type { ChartDurationFormat } from "./types"

type Unit = ChartDurationFormat["unit"]

/** The length of each unit, largest first. */
export const MILLISECONDS = {
  day: 86_400_000,
  hour: 3_600_000,
  minute: 60_000,
  second: 1000,
  millisecond: 1,
} as const satisfies Record<Unit, number>

const UNITS = Object.keys(MILLISECONDS) as Unit[]
/** Digits of a duration under a minute, which has one unit. */
const DIGITS = 3

/** Keeps Arabic and Hebrew text right to left. The plot never is, and would put the first number last. */
const isolate = (text: string) =>
  /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(text) ? `\u2067${text}\u2069` : text

type Part = { unit: Unit; amount: number }

/** At most the two largest units of a length above zero, without a part that is zero. */
function split(length: number): Part[] {
  const { day, hour, minute, second } = MILLISECONDS
  // Rounded before it is split, so that 59m 59.7s is 1h and not 59m 60s.
  const smallest = length >= day ? hour : length >= hour ? minute : second
  const rounded =
    length < minute ? Number(length.toPrecision(DIGITS)) : Math.round(length / smallest) * smallest

  const unit = UNITS.find((name) => rounded >= MILLISECONDS[name]) ?? "millisecond"
  const amount = rounded / MILLISECONDS[unit]
  if (rounded < minute) return [{ unit, amount }]
  const next = UNITS[UNITS.indexOf(unit) + 1]!
  const whole = Math.floor(amount)
  const rest = Math.round((rounded - whole * MILLISECONDS[unit]) / MILLISECONDS[next])
  return [{ unit, amount: whole }, ...(rest ? [{ unit: next, amount: rest }] : [])]
}

/**
 * Formats values that are durations in `unit`. Zero has the largest unit of
 * `step`, the distance between two ticks, or else the unit of the data.
 */
export function createDurationFormatter(
  unit: Unit,
  locale: Intl.LocalesArgument,
  display: "narrow" | "long"
): (value: number, step?: number) => string {
  const list = new Intl.ListFormat(locale, { type: "unit", style: display })
  // Made when first needed: a chart uses two or three of them.
  const numbers = new Map<Unit, Intl.NumberFormat>()
  const formatPart = ({ unit, amount }: Part) => {
    let number = numbers.get(unit)
    if (!number) {
      const digits = MILLISECONDS[unit] < MILLISECONDS.minute ? { maximumSignificantDigits: DIGITS } : undefined
      number = new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: display, ...digits })
      numbers.set(unit, number)
    }
    return number.format(amount)
  }

  return (value, step) => {
    const parts = split(Math.abs(value || step || 0) * MILLISECONDS[unit])
    // One sign, for the whole duration.
    if (value < 0) parts[0]!.amount *= -1
    const text = value
      ? list.format(parts.map(formatPart))
      : formatPart({ unit: step ? parts[0]!.unit : unit, amount: 0 })
    return isolate(text)
  }
}

/** Shortens the text of `format` to one unit, "2.7h" for "2h 44m", for where two have no room. */
export function createShortDurationFormatter(
  unit: Unit,
  locale: Intl.LocalesArgument,
  format: (value: number) => string
): (value: number) => string {
  return (value) => {
    const length = Math.abs(value) * MILLISECONDS[unit]
    const [largest, rest] = split(length)
    if (!largest || !rest) return format(value)
    const size = MILLISECONDS[largest.unit]
    const amount = (Math.sign(value) * Math.round((length / size) * 10)) / 10
    // 59m 58s is 60 minutes by now, and 1h in the text.
    if (Number.isInteger(amount)) return format((amount * size) / MILLISECONDS[unit])
    const options = { style: "unit", unit: largest.unit, unitDisplay: "narrow" } as const
    return isolate(new Intl.NumberFormat(locale, options).format(amount))
  }
}
