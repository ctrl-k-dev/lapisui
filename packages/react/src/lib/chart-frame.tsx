"use client"

/**
 * What the data-first charts share: the figure with its name, query states and
 * hidden data table, and the axes, tooltip and legend in their fixed style.
 */
import * as React from "react"
import { cn } from "cn"
import { CartesianGrid, XAxis, YAxis } from "recharts"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  chartPattern,
  type ChartConfig,
} from "@ctrl-k/lapis-react/components/chart"
import { Empty, EmptyDescription } from "@ctrl-k/lapis-react/components/empty"
import { Skeleton } from "@ctrl-k/lapis-react/components/skeleton"
import {
  MAX_COLORS,
  MAX_TABLE_ROWS,
  buildRows,
  createValueFormatters,
  findTextColumn,
  formatCategory,
  humanizeKey,
  resolveChartState,
  resolveSeries,
  type ChartCategoryKey,
  type ChartQuery,
  type ChartRow,
  type ChartSeries,
  type ChartState,
  type ChartValueFormat,
  type ChartValueFormatters,
} from "@ctrl-k/lapis-react/lib/chart-data"

// Bundlers replace this; Lapis does not depend on Node types.
declare const process: { env: { NODE_ENV?: string } }

/* ------------------------------------------------------------------ */
/* Public prop types                                                   */
/* ------------------------------------------------------------------ */

/** Where the legend goes; `false` for none. */
export type ChartLegendPosition = "top" | "right" | "bottom" | "left" | false

/** The chart's own words, for translation. */
export interface ChartLabels {
  /** Announced while the first rows load. @default "Loading chart" */
  loading?: React.ReactNode
  /** Shown when there are no rows. @default "No data" */
  empty?: React.ReactNode
  /** Shown when the query failed. @default "Couldn't load the data" */
  error?: React.ReactNode
  /** The button that calls `query.refetch`. @default "Retry" */
  retry?: React.ReactNode
  /**
   * Caption of the screen reader table when it is cut short.
   * @default "First 100 of 250 rows"
   */
  truncated?: (shown: number, total: number) => React.ReactNode
}

/** Rows, or a query that returns them. Exactly one. */
export type ChartSource<T> =
  | {
      /** The rows, one per point, bar or slice. Keep the array's identity stable between renders. */
      data: readonly T[]
      query?: undefined
    }
  | {
      /** A query result, such as TanStack Query's `useQuery(...)`. The chart draws its loading, error and empty states. */
      query: ChartQuery<T>
      data?: undefined
    }

/** Props every data-first chart takes, besides `data` or `query`. */
export interface ChartBaseProps<T, C extends ChartCategoryKey<T>>
  extends Omit<React.ComponentProps<"figure">, "title" | "children"> {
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
   * @default the locale's number format
   */
  valueFormat?: ChartValueFormat
  /** Format of the category in the axis, tooltip, legend and table. @default String */
  categoryFormat?: (value: T[C]) => string
  /** Locale for `valueFormat` options. @default the runtime's locale */
  locale?: Intl.LocalesArgument
  /** Texts to translate. */
  labels?: ChartLabels
  /** Layout classes for the root `figure`. */
  className?: string
  /** Size of the plot. Loading, empty and error states use it too, so nothing jumps. @default "h-64 w-full" */
  chartClassName?: string
}

/** Props of the bar, line and area charts, besides `data` or `query`. */
export interface ChartSeriesProps<T, C extends ChartCategoryKey<T>> extends ChartBaseProps<T, C> {
  /** The columns to draw, in order: keys, or `{ key, label, tone }`. More than five is a sign to group them. */
  series: readonly ChartSeries<T>[]
  /**
   * Recharts elements drawn in the same chart, such as a `ReferenceLine`.
   * They share the axes, not the rows: position them by category and value.
   */
  children?: React.ReactNode
}

/* ------------------------------------------------------------------ */
/* Hooks                                                               */
/* ------------------------------------------------------------------ */

/** Logs once per message, in development only. */
export function useChartWarning(message: string | false) {
  React.useEffect(() => {
    if (process.env.NODE_ENV !== "production" && message) console.warn(`Lapis ${message}`)
  }, [message])
}

/** Counts finished font loads, so text measured in a fallback font can be measured again. */
function useFontLoads() {
  const [loads, setLoads] = React.useState(0)
  React.useLayoutEffect(() => {
    const fonts = document.fonts as FontFaceSet | undefined // not in jsdom
    if (!fonts) return
    const onLoad = () => setLoads((count) => count + 1)
    fonts.addEventListener("loadingdone", onLoad)
    return () => fonts.removeEventListener("loadingdone", onLoad)
  }, [])
  return loads
}

/** A stable, id-safe prefix for `url(#…)` references. */
export function useChartId() {
  return `lapis-chart-${React.useId().replace(/[^\w-]/g, "")}`
}

type ChartName = { "aria-label"?: string; "aria-labelledby"?: string }

type ChartOptions = Omit<ChartBaseProps<Record<string, unknown>, string>, "categoryFormat"> & {
  data?: readonly unknown[]
  query?: ChartQuery<unknown>
  categoryFormat?: (value: never) => string
}

/** The part of a chart that does not depend on its shape. */
export function useChartBase(component: string, props: ChartOptions) {
  const {
    data,
    query,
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

  const state = resolveChartState(data, query)
  const formatCategoryValue = categoryFormat as (value: unknown) => string
  return {
    name,
    state,
    category,
    legend,
    format: createValueFormatters(valueFormat, locale),
    formatCategory: formatCategoryValue,
    plotClassName: cn("aspect-auto h-64 w-full", chartClassName),
    frame: {
      ...figure,
      name,
      state,
      title: hasTitle ? title : undefined,
      titleId: `${id}-title`,
      description,
      descriptionId: `${id}-description`,
      labels,
      refetch: query?.refetch,
      className,
      plotClassName: cn("aspect-auto h-64 w-full", chartClassName),
    },
  }
}

/** Series, rows and table for the charts with axes. */
export function useCartesianChart<T, C extends ChartCategoryKey<T>>(
  component: string,
  props: ChartSeriesProps<T, C> & ChartSource<T>
) {
  const { series: seriesProp, children: _children, category, ...rest } = props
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

  const config: ChartConfig = {}
  for (const item of series) config[item.id] = { label: item.label, color: item.color }

  const table: ChartTableData = {
    headers: [humanizeKey(category), ...series.map((item) => item.label)],
    rows: rows.slice(0, MAX_TABLE_ROWS).map((row) => [
      formatCategory(row.raw),
      ...series.map((item) => {
        const value = row[item.id as "s0"]
        return value === null || value === undefined ? "" : base.format.value(value)
      }),
    ]),
    total: rows.length,
  }

  return {
    ...base,
    series,
    rows,
    config,
    legend: base.legend ?? (series.length > 1 ? ("bottom" as const) : false),
    /** Axis tick to label. */
    formatTick: (tick: string | number) =>
      formatCategory(rawByCategory.has(tick) ? rawByCategory.get(tick) : tick),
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
}

type ChartFrameProps = Omit<React.ComponentProps<"figure">, "title"> & {
  slot: string
  name: ChartName
  state: ChartState<unknown>
  title?: React.ReactNode
  titleId: string
  description?: React.ReactNode
  descriptionId: string
  labels?: ChartLabels
  refetch?: () => unknown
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
  refetch,
  plotClassName,
  table,
  className,
  children,
  ...props
}: ChartFrameProps) {
  const { status, failedRefresh, busy } = state
  const hasDescription = description != null && description !== false && description !== ""
  const errorMessage = labels?.error ?? "Couldn't load the data"

  const retry = refetch && (
    <Button
      variant="outline"
      size="sm"
      onClick={(event) => {
        // Without rows the skeleton replaces this button: keep focus in the chart.
        if (!failedRefresh) event.currentTarget.closest("figure")?.focus()
        refetch()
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

      {status === "ready" && <ChartTable data={table} name={name} truncated={labels?.truncated} />}
    </figure>
  )
}

/** The rows for screen readers. The wrapper keeps the wide table from growing the page. */
function ChartTable({
  data,
  name,
  truncated = (shown, total) => `First ${shown} of ${total} rows`,
}: {
  data: ChartTableData
  name: ChartName
  truncated?: ChartLabels["truncated"]
}) {
  const [rowHeader, ...headers] = data.headers
  return (
    <div data-slot="chart-table" className="sr-only">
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

/* ------------------------------------------------------------------ */
/* Recharts parts in the Lapis style                                   */
/* ------------------------------------------------------------------ */

/** Recharts wraps text at spaces to fit a bar or tick; no-break spaces keep it on one line. */
export const unbroken = (text: string) => text.replace(/\s/g, "\u00a0")

/** Horizontal bars put category names beside the plot, where a long one would push it off the chart. */
const MAX_SIDE_LABEL = 24
const shorten = (text: string) =>
  text.length > MAX_SIDE_LABEL ? `${text.slice(0, MAX_SIDE_LABEL - 1).trimEnd()}…` : text

/** Grid lines across the value axis, and two bare axes. */
export function ChartAxes({
  horizontal = false,
  formatTick,
  formatValue,
}: {
  /** Categories on the Y axis. */
  horizontal?: boolean
  formatTick: (tick: string | number) => string
  formatValue: (value: number) => string
}) {
  // Recharts measures an "auto" width once. A web font that arrives later has
  // wider labels, which would be cut off, so a new key measures them again.
  const fontLoads = useFontLoads()
  const bare = { tickLine: false, axisLine: false } as const
  // Round steps (0, 500, 1,000), which stay exact in compact notation.
  const value = { ...bare, type: "number", niceTicks: "snap125", tickCount: 6, tickFormatter: formatValue } as const
  return horizontal ? (
    <>
      <CartesianGrid horizontal={false} />
      <YAxis
        key={fontLoads}
        {...bare}
        type="category"
        dataKey="category"
        width="auto"
        tickFormatter={(tick: string | number) => shorten(formatTick(tick)).replace(/\s/g, " ")}
      />
      <XAxis {...value} tickFormatter={(tick: number) => unbroken(formatValue(tick))} />
    </>
  ) : (
    <>
      <CartesianGrid vertical={false} />
      <XAxis
        {...bare}
        dataKey="category"
        interval="preserveStartEnd"
        tickMargin={8}
        tickFormatter={formatTick}
      />
      <YAxis key={fontLoads} {...value} width="auto" />
    </>
  )
}

/** The tooltip for charts with axes. Its heading is the hovered row's category. */
export function ChartRowTooltip({
  formatValue,
  formatCategory,
  indicator,
  cursor,
}: {
  formatValue: ChartValueFormatters["value"]
  formatCategory: (value: unknown) => string
  indicator: "dot" | "line"
  /** `false` hides the hover cursor. */
  cursor?: false
}) {
  return (
    <ChartTooltip
      cursor={cursor}
      content={
        <ChartTooltipContent
          indicator={indicator}
          valueFormatter={formatValue}
          labelFormatter={(_, payload) => {
            const row = payload[0]?.payload as ChartRow | undefined
            return formatCategory(row?.raw)
          }}
        />
      }
    />
  )
}

const LEGEND_LAYOUT = {
  top: { verticalAlign: "top" },
  bottom: { verticalAlign: "bottom" },
  left: { layout: "vertical", align: "left", verticalAlign: "middle" },
  right: { layout: "vertical", align: "right", verticalAlign: "middle" },
} as const

/** The legend at one of its four positions, in series order. */
export function ChartKey({
  position,
  patterns = false,
  nameKey,
}: {
  position: ChartLegendPosition
  /** Swatches show the pattern even where the mark's stroke is a plain color. */
  patterns?: boolean
  nameKey?: string
}) {
  if (!position) return null
  const side = position === "left" || position === "right"
  return (
    <ChartLegend
      {...LEGEND_LAYOUT[position]}
      itemSorter={null}
      content={
        <ChartKeyContent
          nameKey={nameKey}
          patterns={patterns}
          orientation={side ? "vertical" : "horizontal"}
          wrap
          className={side ? cn("max-w-36", position === "left" ? "pr-4" : "pl-4") : undefined}
        />
      }
    />
  )
}

/** Recharts clones this with the payload. */
function ChartKeyContent({
  patterns,
  payload,
  ...props
}: React.ComponentProps<typeof ChartLegendContent> & { patterns: boolean }) {
  return (
    <ChartLegendContent
      {...props}
      payload={
        patterns
          ? payload?.map((item) => {
              const id = /^var\(--color-(s\d+)\)$/.exec(item.color ?? "")?.[1]
              return id ? { ...item, color: chartPattern(id) } : item
            })
          : payload
      }
    />
  )
}
