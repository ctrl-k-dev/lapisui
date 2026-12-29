"use client"

/**
 * What the data-first charts share around the plot: the figure with its name,
 * data states and hidden data table. Nothing here knows the library that draws
 * the plot; that is in `plot.tsx`.
 */
import * as React from "react"
import { cn } from "cn"
import { flushSync } from "react-dom"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Empty, EmptyDescription } from "@ctrl-k/lapis-react/components/empty"
import { Skeleton } from "@ctrl-k/lapis-react/components/skeleton"

import {
  MAX_COLORS,
  MAX_TABLE_ROWS,
  buildRows,
  createValueFormatters,
  durationUnit,
  findExtent,
  findTextColumn,
  formatCategory,
  humanizeKey,
  resolveReferenceLines,
  resolveSeries,
  sameChartProps,
  type ChartStacking,
} from "./data"
import { axisTicks } from "./scale"
import type {
  ChartBaseProps,
  ChartCategoryKey,
  ChartData,
  ChartLabels,
  ChartSeriesProps,
} from "./types"

// Bundlers replace this; Lapis does not depend on Node types.
declare const process: { env: { NODE_ENV?: string } }

/* ------------------------------------------------------------------ */
/* Hooks                                                               */
/* ------------------------------------------------------------------ */

/**
 * `React.memo` for a chart, which keeps its generic type. An inline `onRetry`
 * does not redraw the chart: nothing is drawn from it, so the chart gets a
 * stable function that calls the latest one.
 */
export function memoChart<Chart extends (props: never) => React.ReactNode>(chart: Chart): Chart {
  type Props = { onRetry?: () => void }
  const MemoChart = React.memo(chart as unknown as React.FunctionComponent<Props>, sameChartProps)
  function StableChart({ onRetry, ...props }: Props) {
    const latest = React.useRef(onRetry)
    React.useLayoutEffect(() => {
      latest.current = onRetry
    })
    const retry = React.useCallback(() => latest.current?.(), [])
    return <MemoChart {...props} onRetry={onRetry && retry} />
  }
  StableChart.displayName = chart.name
  return StableChart as unknown as Chart
}

/** Logs once per message, in development only. */
export function useChartWarning(message: string | false) {
  React.useEffect(() => {
    if (process.env.NODE_ENV !== "production" && message) console.warn(`Lapis ${message}`)
  }, [message])
}

type ChartState = {
  status: "loading" | "error" | "empty" | "ready"
  rows: readonly unknown[]
  /** The last promise was rejected, but there are rows from before it. */
  failedRefresh: boolean
  /** Waiting for a promise while there are rows to show. */
  busy: boolean
}

const NO_ROWS: readonly never[] = []

/** The rows to draw for an array or a promise, and what became of the promise. */
function useChartData(data: ChartData<unknown> | undefined): ChartState {
  const promise = data && "then" in data ? data : undefined
  let [current, setCurrent] = React.useState<{
    data?: ChartData<unknown>
    /** What is on screen. It stays while the next promise is pending or rejected. */
    rows?: readonly unknown[]
    promise?: "pending" | "rejected"
  }>({})
  if (current.data !== data) {
    current = promise
      ? { data, rows: current.rows, promise: "pending" }
      : { data, rows: data as readonly unknown[] | undefined }
    setCurrent(current)
  }

  // Rows that are already there replace the skeleton before the browser paints
  // it: the promise answers right after this layout effect, and flushSync draws
  // the answer at once.
  React.useLayoutEffect(() => {
    if (!promise) return
    let active = true
    let subscribed = false
    const settle = (next: typeof current) => {
      if (!active) return
      const update = () => setCurrent((last) => ({ rows: last.rows, ...next, data: promise }))
      // A resolved promise from a Server Component answers inside `then`, where
      // React is still committing and updates before the paint anyway.
      if (subscribed) flushSync(update)
      else update()
    }
    // Not chained: `then` returns nothing on a promise from a Server Component.
    promise.then(
      (rows) => settle({ rows: rows ?? NO_ROWS }),
      () => settle({ promise: "rejected" })
    )
    subscribed = true
    return () => {
      active = false
    }
  }, [promise])

  const { rows } = current
  const rejected = current.promise === "rejected"
  return {
    status: rows ? (rows.length ? "ready" : "empty") : rejected ? "error" : "loading",
    rows: rows ?? NO_ROWS,
    failedRefresh: rejected && rows !== undefined,
    busy: current.promise === "pending" && rows !== undefined,
  }
}

/** A stable, id-safe prefix for `url(#…)` references. */
export function useChartId() {
  return `lapis-chart-${React.useId().replace(/[^\w-]/g, "")}`
}

type ChartName = { "aria-label"?: string; "aria-labelledby"?: string }

type ChartOptions = Omit<ChartBaseProps<Record<string, unknown>, string>, "categoryFormat"> & {
  categoryFormat?: (value: never) => string
}

/** The part of a chart that does not depend on its shape. */
export function useChartBase(component: string, props: ChartOptions) {
  const {
    data,
    onRetry,
    category,
    title,
    description,
    legend,
    valueFormat,
    categoryFormat = formatCategory,
    locale,
    labels,
    className,
    chartClassName,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledby,
    ...figure
  } = props
  const id = useChartId()
  const hasTitle = title != null && title !== false && title !== true && title !== ""

  const name: ChartName = {}
  if (ariaLabelledby) name["aria-labelledby"] = ariaLabelledby
  else if (ariaLabel) name["aria-label"] = ariaLabel
  else if (hasTitle) name["aria-labelledby"] = `${id}-title`
  useChartWarning(
    !ariaLabel &&
      !ariaLabelledby &&
      !hasTitle &&
      `${component}: a chart needs a name. Pass \`title\`, or \`aria-label\` or \`aria-labelledby\` when the title is elsewhere.`
  )

  const state = useChartData(data)
  const plotClassName = cn("h-64 w-full", chartClassName)
  const formatCategoryValue = categoryFormat as (value: unknown) => string
  return {
    name,
    state,
    category,
    legend,
    format: createValueFormatters(valueFormat, locale),
    formatCategory: formatCategoryValue,
    plotClassName,
    frame: {
      ...figure,
      name,
      state,
      title: hasTitle ? title : undefined,
      titleId: `${id}-title`,
      description,
      descriptionId: `${id}-description`,
      labels,
      onRetry,
      className,
      plotClassName,
    },
  }
}

/** Series, rows, value ticks and table for the charts with axes. */
export function useCartesianChart<T, C extends ChartCategoryKey<T>>(
  component: string,
  props: ChartSeriesProps<T, C>,
  stacking?: ChartStacking
) {
  const { series: seriesProp, referenceLines, category, ...rest } = props
  const base = useChartBase(component, { ...rest, category } as unknown as ChartOptions)
  const { rows: data } = base.state
  const { formatCategory } = base

  const series = resolveSeries(
    seriesProp as readonly (string | { key: string })[]
  )
  // One string, so an inline `series` array does not rebuild the rows each render.
  const keyList = `${JSON.stringify(series.map((item) => item.key))}`
  const rows = React.useMemo(
    () => buildRows(data, category, JSON.parse(keyList) as string[]),
    [data, category, keyList]
  )
  const rawByCategory = React.useMemo(
    () => new Map(rows.map((row) => [row.category, row.raw])),
    [rows]
  )

  useChartWarning(
    series.length > MAX_COLORS &&
      `${component}: ${series.length} series, but only ${MAX_COLORS} have a color of their own; the rest are gray. Group the small ones, or split this into several charts.`
  )
  const textColumn = React.useMemo(
    () => findTextColumn(data, JSON.parse(keyList) as string[]),
    [data, keyList]
  )
  useChartWarning(
    textColumn !== undefined &&
      `${component}: the column "${textColumn}" has no numbers, so nothing is drawn for it. Convert strings to numbers first.`
  )

  const { drawn, unmatched } = resolveReferenceLines(referenceLines ?? [], rows)
  useChartWarning(
    base.state.status === "ready" &&
      unmatched.length > 0 &&
      `${component}: no row has the category "${formatCategory(unmatched[0])}", so its reference line is not drawn.`
  )

  const extent = React.useMemo(
    () => findExtent(rows, series.length, stacking),
    [rows, series.length, stacking]
  )
  const marked = drawn.filter(({ axis }) => axis === "value").map(({ raw }) => raw as number)
  const min = Math.min(extent.min, ...marked)
  const max = Math.max(extent.max, ...marked)
  const unit = durationUnit(rest.valueFormat)
  const valueTicks = React.useMemo(() => axisTicks(min, max, unit), [min, max, unit])
  const step = valueTicks[1]! - valueTicks[0]!

  const table: ChartTableData = {
    headers: [rest.labels?.category ?? humanizeKey(category), ...series.map((item) => item.label)],
    rows: rows.slice(0, MAX_TABLE_ROWS).map((row) => [
      formatCategory(row.raw),
      ...series.map((item) => {
        const value = row[item.id as "s0"]
        return value === null || value === undefined ? "" : base.format.spoken(value)
      }),
    ]),
    total: rows.length,
    referenceLines: drawn.map(({ axis, raw, label }) => {
      const at = axis === "value" ? base.format.spoken(raw as number) : formatCategory(raw)
      return label ? `${label}: ${at}` : at
    }),
  }

  return {
    ...base,
    series,
    rows,
    referenceLines: drawn,
    /** As the category axis writes it. */
    lastName: rows.length ? formatCategory(rows.at(-1)!.raw) : "",
    /** The plot's `config`. */
    config: Object.fromEntries(series.map(({ id, label, color }) => [id, { label, color }])),
    legend: base.legend ?? (series.length > 1 ? ("bottom" as const) : false),
    /** Props of `ChartAxes`. */
    axes: {
      rowCount: rows.length,
      firstTick: rows[0]?.category ?? "",
      valueTicks,
      hasValues: extent.hasValues,
      formatTick: (tick: string | number) =>
        formatCategory(rawByCategory.has(tick) ? rawByCategory.get(tick) : tick),
      formatValue: (value: number) => base.format.axis(value, step),
    },
    frame: { ...base.frame, table },
  }
}

/* ------------------------------------------------------------------ */
/* Figure                                                              */
/* ------------------------------------------------------------------ */

type ChartTableData = {
  headers: React.ReactNode[]
  /** Formatted cells; the first is the row's header. */
  rows: string[][]
  /** Rows before the cap. */
  total: number
  /** The reference lines as text. Their labels in the plot are hidden from screen readers. */
  referenceLines?: string[]
}

type ChartFrameProps = Omit<React.ComponentProps<"figure">, "title"> & {
  slot: string
  name: ChartName
  state: ChartState
  title?: React.ReactNode
  titleId: string
  description?: React.ReactNode
  descriptionId: string
  labels?: ChartLabels
  onRetry?: () => void
  plotClassName: string
  table: ChartTableData
}

/** The `<figure>`: title, the plot or its state, and the table. */
export function ChartFrame({
  slot,
  name,
  state,
  title,
  titleId,
  description,
  descriptionId,
  labels,
  onRetry,
  plotClassName,
  table,
  className,
  children,
  ...props
}: ChartFrameProps) {
  const { status, failedRefresh, busy } = state
  const hasDescription = description != null && description !== false && description !== ""
  const errorMessage = labels?.error ?? "Couldn't load the data"

  const retry = onRetry && (
    <Button
      variant="outline"
      size="sm"
      onClick={(event) => {
        // The button goes away with the next promise: keep focus in the chart.
        event.currentTarget.closest("figure")?.focus()
        onRetry()
      }}
    >
      {labels?.retry ?? "Retry"}
    </Button>
  )

  return (
    <figure
      data-slot={slot}
      data-state={status}
      aria-describedby={hasDescription ? descriptionId : undefined}
      aria-busy={busy || undefined}
      tabIndex={-1}
      className={cn("relative flex w-full min-w-0 flex-col gap-3 outline-none", className)}
      {...props}
      {...name}
    >
      {(title != null || hasDescription) && (
        <figcaption data-slot="chart-caption" className="flex flex-col gap-1">
          {title != null && (
            <span id={titleId} data-slot="chart-title" className="text-sm font-medium">
              {title}
            </span>
          )}
          {hasDescription && (
            <span
              id={descriptionId}
              data-slot="chart-description"
              className="text-xs text-muted-foreground"
            >
              {description}
            </span>
          )}
        </figcaption>
      )}

      {status === "loading" && (
        <div role="status" data-slot="chart-loading" className={plotClassName}>
          <Skeleton className="size-full" />
          <span className="sr-only">{labels?.loading ?? "Loading chart"}</span>
        </div>
      )}
      {status === "error" && (
        <Empty data-slot="chart-error" className={cn(plotClassName, "flex-none p-4")}>
          <EmptyDescription role="alert">{errorMessage}</EmptyDescription>
          {retry}
        </Empty>
      )}
      {status === "empty" && (
        <Empty data-slot="chart-empty" className={cn(plotClassName, "flex-none p-4")}>
          <EmptyDescription>{labels?.empty ?? "No data"}</EmptyDescription>
        </Empty>
      )}
      {status === "ready" && children}

      {failedRefresh && (
        <div data-slot="chart-refresh-error" className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span role="alert" className="text-sm text-destructive">
            {errorMessage}
          </span>
          {retry}
        </div>
      )}

      {status === "ready" && <ChartTable data={table} name={name} labels={labels} />}
    </figure>
  )
}

/** The rows and reference lines for screen readers. The wrapper keeps the wide table from growing the page. */
function ChartTable({
  data,
  name,
  labels,
}: {
  data: ChartTableData
  name: ChartName
  labels?: ChartLabels
}) {
  const truncated = labels?.truncated ?? ((shown, total) => `First ${shown} of ${total} rows`)
  const [rowHeader, ...headers] = data.headers
  return (
    <div data-slot="chart-table" className="sr-only">
      {data.referenceLines && data.referenceLines.length > 0 && (
        <div data-slot="chart-reference-list">
          <p>{labels?.referenceLines ?? "Reference lines"}</p>
          <ul>
            {data.referenceLines.map((line, index) => (
              // oxlint-disable-next-line react/no-array-index-key
              <li key={index} suppressHydrationWarning>
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}
      {/* The server may format numbers in another locale than the browser. */}
      <table {...name}>
        {data.total > data.rows.length && (
          <caption>{truncated(data.rows.length, data.total)}</caption>
        )}
        <thead>
          <tr>
            <th scope="col">{rowHeader}</th>
            {headers.map((header, index) => (
              // Columns are positional: two series may read the same key.
              // oxlint-disable-next-line react/no-array-index-key
              <th key={index} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map(([header, ...cells], index) => (
            // oxlint-disable-next-line react/no-array-index-key
            <tr key={index}>
              <th scope="row" suppressHydrationWarning>
                {header}
              </th>
              {cells.map((cell, column) => (
                // oxlint-disable-next-line react/no-array-index-key
                <td key={column} suppressHydrationWarning>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
