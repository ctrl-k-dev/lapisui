/**
 * The ticks of a value axis. The first and last tick are the ends of the axis,
 * so they decide how much of the plot the data fills. No React here, and
 * nothing of the library that draws the charts.
 */
import { MILLISECONDS } from "./duration"
import type { ChartDurationFormat } from "./types"

/** Most gaps between ticks: more labels don't make an axis easier to read. */
const MAX_INTERVALS = 5
/** Past these, sums and logarithms leave the range of a number. */
const HUGE = 1e300
const TINY = 1e-300
/** Of a step. A sum such as 0.1 + 0.2 lands a hair past the tick it stands for. */
const TOLERANCE = 1e-9

/** Round steps in ascending order, 1, 2, 2.5 and 5 times a power of ten, from at most `least` upwards. */
function* decimalSteps(least: number): Generator<number, never> {
  for (let power = Math.floor(Math.log10(least)); ; power++) {
    // Parsed, because 2.5 * 10 ** -7 is not exactly 2.5e-7.
    for (const factor of [1, 2, 2.5, 5]) yield Number(`${factor}e${power}`)
  }
}

const { day, hour, minute, second } = MILLISECONDS
const CLOCK_STEPS = [
  ...[1, 2, 5, 10, 15, 30].map((count) => count * second),
  ...[1, 2, 5, 10, 15, 30].map((count) => count * minute),
  ...[1, 2, 3, 6, 12].map((count) => count * hour),
]

/** Steps of time in milliseconds, in ascending order: 1, 2 and 5 times a power of ten below a second and from a day. */
function* timeSteps(least: number): Generator<number, void> {
  for (let power = Math.floor(Math.log10(least)); power < 3; power++) {
    for (const factor of [1, 2, 5]) yield Number(`${factor}e${power}`)
  }
  yield* CLOCK_STEPS
  for (let power = Math.max(0, Math.floor(Math.log10(least / day))); ; power++) {
    for (const factor of [1, 2, 5]) yield Number(`${factor}e${power}`) * day
  }
}

/**
 * Evenly spaced ticks that include zero, from the first one at or below `min`
 * to the first one at or above `max`. The step is the smallest round one that
 * needs at most five intervals. For durations, `unit` is the unit of the
 * values, and the steps are those of a clock.
 */
export function axisTicks(min: number, max: number, unit?: ChartDurationFormat["unit"]): number[] {
  // Steps of time are whole milliseconds, but not whole hours or days.
  const scale = unit ? MILLISECONDS[unit] : 1
  const below = Math.min(HUGE, Math.max(0, -min)) * scale
  const above = Math.min(HUGE, Math.max(0, max)) * scale
  const span = below + above
  if (!(span > TINY)) return [0, 1]

  const count = (length: number, step: number) => Math.ceil(length / step - TOLERANCE)
  // Ends: a step as long as the longer side needs two intervals at most.
  const least = span / MAX_INTERVALS
  for (const step of unit ? timeSteps(least) : decimalSteps(least)) {
    const first = count(below, step)
    const intervals = first + count(above, step)
    if (intervals > MAX_INTERVALS) continue
    // Rounded, because 3 * 0.05 is 0.15000000000000002.
    return Array.from(
      { length: intervals + 1 },
      (_, index) => Number(((index - first) * step).toPrecision(15)) / scale
    )
  }
  return [0, 1] // Never reached: the steps don't end.
}
