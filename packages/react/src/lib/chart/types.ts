/**
 * The types of the bar, line, area and donut charts that apps can see. Nothing
 * here, or imported here, may depend on the library that draws the charts:
 * `scripts/bundle-check.mjs` checks the built declarations.
 */
import type * as React from "react"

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
      label?: React.ReactNode
      /**
       * Color, as `--chart-N`. Defaults to the position in `series`. Set it when
       * a filter can remove series, so the others keep their colors.
       */
      tone?: Tone
    }

/**
 * The rows, or a promise for them. Any object with a `then` works, including a
 * promise passed from a React Server Component.
 */
export type ChartData<T> = readonly T[] | PromiseLike<readonly T[]>

/**
 * Values that are durations, written in their two largest units in the chart's
 * locale: 9,828 seconds are "2h 44m". The axis has steps of 15 minutes, 6 hours
 * or a day, rather than round numbers.
 */
export interface ChartDurationFormat {
  style: "duration"
  /** The unit of the values in the rows. The chart picks the units it writes. */
  unit: "millisecond" | "second" | "minute" | "hour" | "day"
}

/** `Intl.NumberFormat` options, a duration, or a function that formats one value. */
export type ChartValueFormat = Intl.NumberFormatOptions | ChartDurationFormat | ((value: number) => string)

/** Where the legend goes; `false` for none. `start` and `end` follow the text direction set by `DirectionProvider`. */
export type ChartLegendPosition = "top" | "bottom" | "start" | "end" | false

/** The chart's own words, for translation. */
export interface ChartLabels {
  /** Announced while the first rows load. @default "Loading chart" */
  loading?: React.ReactNode
  /** Shown when there are no rows. @default "No data" */
  empty?: React.ReactNode
  /** Shown when the promise was rejected. @default "Couldn't load the data" */
  error?: React.ReactNode
  /** The button that calls `onRetry`. @default "Retry" */
  retry?: React.ReactNode
  /**
   * Caption of the screen reader table when it is cut short.
   * @default "First 100 of 250 rows"
   */
  truncated?: (shown: number, total: number) => React.ReactNode
  /**
   * Heading of the category column in the screen reader table.
   * @default the `category` key in sentence case
   */
  category?: React.ReactNode
  /** Heading of the reference lines for screen readers. @default "Reference lines" */
  referenceLines?: React.ReactNode
}

/**
 * A line across the plot, such as a target: at a `value` of the value axis, or
 * at a `category`. A value outside the data extends the axis.
 */
export type ChartReferenceLine<T, C extends ChartCategoryKey<T> = ChartCategoryKey<T>> = {
  /** Written beside the line, and read by screen readers with its value or category. */
  label?: string
} & (
  | {
      /** Where the line crosses the value axis. */
      value: number
      category?: never
    }
  | {
      /**
       * The category to draw the line at, as it is in the rows. Dates match by
       * time. Where rows share a category, the first one counts.
       */
      category: T[C]
      value?: never
    }
)

/** Props every data-first chart takes. */
export interface ChartBaseProps<T, C extends ChartCategoryKey<T>>
  extends Omit<React.ComponentProps<"figure">, "title" | "children"> {
  /**
   * The rows, one per point, bar or slice, or a promise for them. The chart
   * draws a promise's loading, error and empty states, and keeps the last rows
   * while a new one is pending. `undefined` shows the loading state, so
   * `query.data` from TanStack Query fits. Pass a new array or promise to update the
   * chart, and otherwise keep the same one between renders.
   */
  data: ChartData<T> | undefined
  /**
   * Called by the Retry button of a rejected promise, which is shown only with
   * this prop. Pass a new promise as `data` in response.
   */
  onRetry?: () => void
  /** The column that names each point, bar or slice. */
  category: C
  /**
   * Shown above the chart, and its accessible name. Where a Card already has
   * a title, pass `aria-label` or `aria-labelledby` instead.
   */
  title?: React.ReactNode
  /** The takeaway, under the title. */
  description?: React.ReactNode
  /** Legend position. @default "bottom" with two or more series or slices, else `false` */
  legend?: ChartLegendPosition
  /**
   * Format of the values in the tooltip, labels and table. The axis uses it
   * too: in compact notation for options, unchanged for a function.
   * `{ style: "duration", unit: "second" }` writes seconds as "2h 44m", and
   * gives the axis steps of time.
   * @default the locale's number format
   */
  valueFormat?: ChartValueFormat
  /** Format of the category in the axis, tooltip, legend and table. @default String */
  categoryFormat?: (value: T[C]) => string
  /** Locale for `valueFormat` options and durations. @default the runtime's locale */
  locale?: Intl.LocalesArgument
  /** Texts to translate. */
  labels?: ChartLabels
  /** Layout classes for the root `figure`. */
  className?: string
  /**
   * Size of the plot. Loading, empty and error states use it too, so nothing jumps.
   * By default a chart with horizontal bars is higher when its rows need it.
   * A legend of long names can make any chart higher.
   * @default "h-64 w-full"
   */
  chartClassName?: string
}

/** Props of the bar, line and area charts. */
export interface ChartSeriesProps<T, C extends ChartCategoryKey<T>> extends ChartBaseProps<T, C> {
  /** The columns to draw, in order: keys, or `{ key, label, tone }`. More than five is a sign to group them. */
  series: readonly ChartSeries<T>[]
  /** Lines that mark a target, a limit or an event. */
  referenceLines?: readonly ChartReferenceLine<T, C>[]
}
