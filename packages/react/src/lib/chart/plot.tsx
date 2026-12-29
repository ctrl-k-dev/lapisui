"use client"

/**
 * The plot of the data-first charts, drawn with Recharts: the container with
 * its colors, patterns and markers, and the axes, reference lines, tooltip and
 * legend in the Lapis style. Only this file and the four chart components
 * import Recharts, and none of its types may reach their props.
 */
import * as React from "react"
import { useDirection } from "@base-ui/react/direction-provider"
import { cn } from "cn"
import {
  CartesianGrid,
  DefaultZIndexes,
  LabelList,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Text,
  Tooltip,
  XAxis,
  YAxis,
  ZIndexLayer,
  useChartWidth,
  useIsTooltipActive,
  usePlotArea,
  type CartesianViewBox,
  type LegendPayload,
  type TooltipContentProps,
  type XAxisTickContentProps,
  type YAxisTickContentProps,
} from "recharts"

import { usesFontFace, type ChartRow, type ResolvedReferenceLine } from "./data"
import { useChartId } from "./frame"
import { fitName, textWidth } from "./names"
import type { ChartLegendPosition } from "./types"

const INITIAL_DIMENSION = { width: 320, height: 200 } as const

/** What the plot, tooltip and legend need to know about each series or slice, by its id. */
export type ChartConfig = Record<
  string,
  {
    label?: React.ReactNode
    color: string
    /** Marker shape for this series. The legend draws it instead of a square swatch. */
    marker?: ChartMarkerShape
    /** Drawn in the legend and tooltip instead of a swatch. */
    icon?: React.ComponentType
  }
>

type LegendSize = { width: number; height: number; besidePlot: boolean }

const ChartContext = React.createContext<{
  config: ChartConfig
  patterns: boolean
  /** The legend as drawn, once it is at the chart's real width. */
  legendSize?: LegendSize
  setLegendSize: React.Dispatch<React.SetStateAction<LegendSize | undefined>>
}>({
  config: {},
  patterns: false,
  setLegendSize: () => {},
})

/** Recharts' key for the same move, in a chart whose rows run down. */
const ROW_KEYS: Record<string, string> = {
  ArrowDown: "ArrowLeft",
  ArrowRight: "ArrowLeft",
  ArrowUp: "ArrowRight",
  ArrowLeft: "ArrowRight",
}

// Recharts moves the tooltip with Left and Right only, and with rows that run
// down it has the two backwards: Right goes up. It has no option for either, so
// it gets the key it expects in place of the one that was pressed.
function useRowKeys(enabled: boolean) {
  const sending = React.useRef(false)
  if (!enabled) return undefined
  return {
    onKeyDownCapture: (event: React.KeyboardEvent) => {
      const key = ROW_KEYS[event.key]
      // With a modifier the keys belong to the browser, such as Cmd+Down.
      if (!key || sending.current || event.ctrlKey || event.metaKey || event.altKey) return
      event.preventDefault() // the page would scroll
      event.stopPropagation()
      sending.current = true
      event.target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }))
      sending.current = false
    },
    // The app must not see a key that nobody pressed.
    onKeyDown: (event: React.KeyboardEvent) => {
      if (sending.current) event.stopPropagation()
    },
  }
}

/**
 * Sizes the Recharts chart inside it. Each id in `config` gets its color as
 * `--color-<id>` and, with `patterns`, its texture as `--pattern-<id>`.
 */
export function ChartPlot({
  className,
  children,
  config,
  patterns = false,
  horizontal = false,
  height,
}: {
  className: string
  children: React.ReactElement
  config: ChartConfig
  patterns?: boolean
  /** Categories on the Y axis. */
  horizontal?: boolean
  /** A CSS length for `h-(--plot-height)` in `className`. */
  height?: string
}) {
  const chartId = useChartId()
  const rowKeys = useRowKeys(horizontal)
  const [legendSize, setLegendSize] = React.useState<LegendSize>()
  const variables: Record<`--${string}`, string> = {}
  if (legendSize) {
    const { height, besidePlot } = legendSize
    variables["--legend-height"] = `${height}px`
    variables["--legend-room"] = `${besidePlot ? height : height / MAX_LEGEND_SHARE}px`
  }
  if (height) variables["--plot-height"] = height
  for (const [id, { color }] of Object.entries(config)) {
    variables[`--color-${id}`] = color
    if (patterns) variables[`--pattern-${id}`] = `url(#${chartId}-${id})`
  }

  return (
    <ChartContext.Provider value={{ config, patterns, legendSize, setLegendSize }}>
      <div
        data-slot="chart"
        {...rowKeys}
        style={variables}
        className={cn(
          "flex min-h-(--legend-room) justify-center text-xs [&_.recharts-cartesian-axis-tick-value]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-layer]:outline-hidden [&_.recharts-sector]:outline-hidden [&_.recharts-surface]:outline-hidden [&_.recharts-tooltip-wrapper]:before:absolute [&_.recharts-tooltip-wrapper]:before:inset-0 [&_.recharts-tooltip-wrapper]:before:-z-1 [&_.recharts-tooltip-wrapper-bottom]:before:-top-2.5 [&_.recharts-tooltip-wrapper-left]:before:-right-2.5 [&_.recharts-tooltip-wrapper-right]:before:-left-2.5 [&_.recharts-tooltip-wrapper-top]:before:-bottom-2.5 [&_:is(.recharts-surface,.recharts-layer):focus-visible]:outline-2 [&_:is(.recharts-surface,.recharts-layer):focus-visible]:outline-ring [&_:is(.recharts-surface,.recharts-layer):focus-visible]:outline-solid",
          // The plot is drawn left to right; in a right-to-left page SVG text would
          // otherwise grow the other way from its anchor, over the plot.
          "[&_.recharts-surface]:[direction:ltr]",
          className
        )}
      >
        {patterns && <ChartPatterns chartId={chartId} ids={Object.keys(config)} />}
        <ResponsiveContainer initialDimension={INITIAL_DIMENSION}>{children}</ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  )
}

/* ------------------------------------------------------------------ */
/* Patterns                                                            */
/* ------------------------------------------------------------------ */

/**
 * Pattern tiles, in series order. Each tile is the series color with thin
 * knock-out marks in the background color covering roughly 15-35% of the
 * area, so the fill still reads as the series color (and keeps its 3:1
 * contrast against the background) while the texture tells series apart
 * without color.
 */
const PATTERNS = [
  { name: "diagonal", size: 8, rotate: 45, marks: [{ type: "line", x: 0, width: 2 }] },
  { name: "dots", size: 8, rotate: 0, marks: [{ type: "dot", r: 1.75 }] },
  {
    name: "crosshatch",
    size: 8,
    rotate: 45,
    marks: [
      { type: "line", x: 0, width: 1.5 },
      { type: "hline", y: 0, width: 1.5 },
    ],
  },
  { name: "horizontal", size: 6, rotate: 0, marks: [{ type: "hline", y: 0, width: 1.5 }] },
  { name: "dense-diagonal", size: 4, rotate: -45, marks: [{ type: "line", x: 0, width: 1 }] },
] as const

const PATTERN_SURFACE = "var(--background)"

/** `fill` value that paints a mark with the series pattern. Needs `<ChartPlot patterns>`. */
export function chartPattern(id: string) {
  return `var(--pattern-${id})`
}

function ChartPatterns({ chartId, ids }: { chartId: string; ids: string[] }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      data-slot="chart-patterns"
      className="pointer-events-none absolute"
    >
      <defs>
        {ids.map((id, index) => {
          const pattern = PATTERNS[index % PATTERNS.length]!
          const { size } = pattern
          return (
            <pattern
              key={id}
              id={`${chartId}-${id}`}
              data-pattern={pattern.name}
              width={size}
              height={size}
              patternUnits="userSpaceOnUse"
              patternTransform={pattern.rotate ? `rotate(${pattern.rotate})` : undefined}
            >
              <rect width={size} height={size} fill={`var(--color-${id})`} />
              {pattern.marks.map((mark, i) =>
                mark.type === "dot" ? (
                  <circle key={i} cx={size / 2} cy={size / 2} r={mark.r} fill={PATTERN_SURFACE} />
                ) : mark.type === "line" ? (
                  <line
                    key={i}
                    x1={mark.x}
                    y1={0}
                    x2={mark.x}
                    y2={size}
                    stroke={PATTERN_SURFACE}
                    strokeWidth={mark.width * 2}
                  />
                ) : (
                  <line
                    key={i}
                    x1={0}
                    y1={mark.y}
                    x2={size}
                    y2={mark.y}
                    stroke={PATTERN_SURFACE}
                    strokeWidth={mark.width * 2}
                  />
                )
              )}
            </pattern>
          )
        })}
      </defs>
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Markers                                                             */
/* ------------------------------------------------------------------ */

type ChartMarkerProps = {
  cx?: number
  cy?: number
  stroke?: string
  fill?: string
}

const MARKER_RADIUS = 4

function markerGeometry(shape: ChartMarkerShape, cx: number, cy: number, r: number) {
  switch (shape) {
    case "square":
      return `M${cx - r * 0.9},${cy - r * 0.9}h${r * 1.8}v${r * 1.8}h${-r * 1.8}Z`
    case "triangle": {
      const h = r * 1.15
      return `M${cx},${cy - h}L${cx + h},${cy + h * 0.8}L${cx - h},${cy + h * 0.8}Z`
    }
    case "diamond":
      return `M${cx},${cy - r * 1.25}L${cx + r * 1.25},${cy}L${cx},${cy + r * 1.25}L${cx - r * 1.25},${cy}Z`
    default:
      return null
  }
}

/**
 * Builds a marker renderer for `Line`/`Area` `dot` and `activeDot`. The shape
 * is filled with the series color (the line's `stroke`) and ringed 2px in the
 * background color so it stays legible where lines cross.
 */
function createMarker(shape: ChartMarkerShape) {
  function Marker({ cx, cy, stroke, fill }: ChartMarkerProps) {
    if (cx == null || cy == null || Number.isNaN(cx) || Number.isNaN(cy)) {
      return <g />
    }
    const color = stroke && stroke !== "none" && stroke !== "#fff" ? stroke : fill
    const common = {
      fill: color,
      stroke: PATTERN_SURFACE,
      strokeWidth: 2,
      "data-marker": shape,
    }
    const d = markerGeometry(shape, cx, cy, MARKER_RADIUS)
    return d ? <path d={d} {...common} /> : <circle cx={cx} cy={cy} r={MARKER_RADIUS} {...common} />
  }
  Marker.displayName = `ChartMarker(${shape})`
  return Marker
}

export type ChartMarkerShape = "circle" | "square" | "triangle" | "diamond"

export const chartMarkers: Record<ChartMarkerShape, (props: ChartMarkerProps) => React.ReactElement> = {
  circle: createMarker("circle"),
  square: createMarker("square"),
  triangle: createMarker("triangle"),
  diamond: createMarker("diamond"),
}

/** Legend/tooltip glyph for a marker shape, drawn in a 12px box. */
function MarkerGlyph({ shape, color }: { shape: ChartMarkerShape; color: string }) {
  const d = markerGeometry(shape, 6, 6, 4.2)
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 shrink-0">
      {d ? <path d={d} fill={color} /> : <circle cx={6} cy={6} r={4.5} fill={color} />}
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Axes                                                                */
/* ------------------------------------------------------------------ */

/**
 * Counts loads of the font that the value axis labels use, so labels measured
 * in a fallback font can be measured again. Other fonts don't count: the first
 * tooltip on a page loads the monospace font, and measuring is slow. `marker`
 * goes on an element in the plot.
 */
function useAxisFontLoads(marker: React.RefObject<SVGElement | null>) {
  const [loads, setLoads] = React.useState(0)
  React.useLayoutEffect(() => {
    const fonts = document.fonts as FontFaceSet | undefined // not in jsdom
    if (!fonts) return
    // `fontfaces` leaves out fonts that failed, so it can be empty.
    const onLoad = ({ fontfaces }: FontFaceSetLoadEvent) => {
      if (!fontfaces.length) return
      const labels = marker.current?.ownerSVGElement?.querySelectorAll(".recharts-yAxis-tick-labels text")
      if (!labels?.length) return
      const text = Array.from(labels, (label) => label.textContent).join("")
      if (usesFontFace(getComputedStyle(labels[0]!).fontFamily, text, fontfaces)) {
        setLoads((count) => count + 1)
      }
    }
    fonts.addEventListener("loadingdone", onLoad)
    return () => fonts.removeEventListener("loadingdone", onLoad)
  }, [marker])
  return loads
}

/** Recharts wraps text at spaces to fit a bar or tick; no-break spaces keep it on one line. */
export const unbroken = (text: string) => text.replace(/\s/g, "\u00a0")

/** Of the chart's width. Names take at most this much, so the bars keep about half beside their labels. */
const MAX_NAME_SHARE = 1 / 3
const MAX_NAME_LINES = 3
/** Lines are closer to each other than to the next name, so it is clear where a name ends. */
const NAME_LINE_HEIGHT = 14
const NAME_LINE_ROOM = 15

/** The x axis and the margins above and below the plot. */
const PLOT_SURROUNDINGS = 43
/** A legend above or below the plot, on one line. `ChartPlot` sets the variable to its real height. */
const LEGEND_ROOM = "var(--legend-height, 28px)"
/** Enough for a name on one line, and for a bar that is easy to see and to point at. */
const ROW_ROOM = 24

/**
 * The default height of a chart with horizontal bars, as a CSS length: that of
 * every chart, or more where the rows need it. `barRoom` is what each of the
 * `bars` in a row needs.
 */
export function heightForRows(rowCount: number, bars: number, barRoom: number, legend: ChartLegendPosition) {
  const rows = rowCount * Math.max(ROW_ROOM, bars * barRoom)
  const legendRoom = legend === "top" || legend === "bottom" ? LEGEND_ROOM : "0px"
  return `max(calc(var(--spacing) * 64), ${rows + PLOT_SURROUNDINGS}px + ${legendRoom})`
}

/** The category names beside horizontal bars, each centered on its row. */
function SideNames({ rowCount, formatTick }: { rowCount: number; formatTick: (tick: string | number) => string }) {
  // Not the plot's size: that depends on this axis.
  const chartWidth = useChartWidth() ?? INITIAL_DIMENSION.width
  // The height does not depend on this axis.
  const plotHeight = usePlotArea()?.height
  // The plot changes with this axis, which renders this component again. The axis
  // must then get the same props, or the two would update each other forever. A
  // new width gives a new function, so that Recharts measures the names again.
  const tick = React.useCallback(
    ({ x, y, height, payload, className, textAnchor, fill }: YAxisTickContentProps) => {
      // `height` is the plot's.
      const room = Math.floor(Number(height) / rowCount / NAME_LINE_ROOM)
      const lines = fitName(
        formatTick(payload.value as string | number),
        chartWidth * MAX_NAME_SHARE,
        Math.min(MAX_NAME_LINES, Math.max(1, room))
      )
      const top = Number(y) - ((lines.length - 1) / 2) * NAME_LINE_HEIGHT
      return (
        <text className={className} textAnchor={textAnchor} fill={fill}>
          {lines.map((line, index) => (
            // oxlint-disable-next-line react/no-array-index-key
            <tspan key={index} x={x} y={top + index * NAME_LINE_HEIGHT} dy="0.355em">
              {line.trimEnd()}
              {/* Between words for screen readers, without moving the line. */}
              {line.endsWith(" ") && <tspan fontSize={0}> </tspan>}
            </tspan>
          ))}
        </text>
      )
    },
    [chartWidth, rowCount, formatTick]
  )
  return (
    <YAxis
      tickLine={false}
      axisLine={false}
      type="category"
      dataKey="category"
      width="auto"
      // A bar without a name says nothing, so names are left out only where the rows
      // are lower than a line. Recharts would want more room than the text takes.
      interval={plotHeight ? Math.max(0, Math.ceil((rowCount * NAME_LINE_HEIGHT) / plotHeight) - 1) : 0}
      tick={tick}
    />
  )
}

/** Between two labels on the same axis. */
const TICK_GAP = 5
/** Of a line or area chart, at the right. */
const MIN_END_ROOM = 12
/** A longer last name is left out rather than pushing the plot further in. */
const MAX_END_ROOM = 40

/**
 * Half of a label, for one that is centered on the end of the plot. Without
 * this room it would be cut off, or left out and others with it.
 */
export const roomForEnd = (text: string) => Math.ceil(textWidth(text) / 2) + 3

/** The right margin of a chart whose last category is at the very end of the plot. */
export const roomForLastName = (text: string) => Math.min(MAX_END_ROOM, Math.max(MIN_END_ROOM, roomForEnd(text)))

/**
 * The category names below the plot. Where they don't all fit, only every
 * second or third one is drawn, so that they stay evenly spaced.
 */
function BottomNames({
  rowCount,
  banded,
  firstTick,
  formatTick,
}: {
  rowCount: number
  /** Each name is below the middle of its share of the plot, rather than the first and last at its ends. */
  banded: boolean
  firstTick: string | number
  formatTick: (tick: string | number) => string
}) {
  const plot = usePlotArea()
  // The first name is always drawn. If it is longer than the room at its left, it
  // moves to the right, and the names keep that much more distance.
  const center = plot ? plot.x + (banded || rowCount === 1 ? plot.width / rowCount / 2 : 0) : Infinity
  const shift = Math.max(0, roomForEnd(formatTick(firstTick)) - center)
  // Stable for the same reason as in `SideNames`.
  const tick = React.useCallback(
    ({ x, y, width, index, payload, className, textAnchor, verticalAnchor, fill }: XAxisTickContentProps) => (
      <Text
        x={Number(x) + (index === 0 ? shift : 0)}
        {...{ y, width, className, textAnchor, verticalAnchor, fill }}
      >
        {formatTick(payload.value as string | number)}
      </Text>
    ),
    [shift, formatTick]
  )
  return (
    <XAxis
      tickLine={false}
      axisLine={false}
      dataKey="category"
      interval="equidistantPreserveStart"
      minTickGap={TICK_GAP + shift}
      tickMargin={8}
      tickFormatter={formatTick}
      tick={shift === 0 || tick}
    />
  )
}

/** Grid lines across the value axis, and two bare axes. */
export function ChartAxes({
  horizontal = false,
  banded = false,
  rowCount,
  firstTick,
  valueTicks,
  hasValues,
  roomBelow = 0,
  formatTick,
  formatValue,
}: {
  /** Categories on the Y axis. */
  horizontal?: boolean
  /** Each category has a share of the axis, for its bars. */
  banded?: boolean
  rowCount: number
  /** The first row's tick on the category axis. */
  firstTick: string | number
  /** Ticks of the value axis. The first and last are its ends. */
  valueTicks: readonly number[]
  /** Whether the rows have any number to draw. */
  hasValues: boolean
  /** Pixels to leave free before the first value tick. */
  roomBelow?: number
  /** Label of a tick on the category axis. */
  formatTick: (tick: string | number) => string
  formatValue: (value: number) => string
}) {
  // Recharts measures an "auto" width again when the ticks change, but not when
  // a web font arrives. Its wider labels would be cut off, so a new key does it.
  const marker = React.useRef<SVGGElement>(null)
  const fontLoads = useAxisFontLoads(marker)
  const bare = { tickLine: false, axisLine: false } as const
  const value = {
    ...bare,
    type: "number",
    ticks: valueTicks,
    domain: [valueTicks[0]!, valueTicks.at(-1)!],
    niceTicks: "none",
    // Without a number, Recharts draws no axis unless it may ignore the data. It
    // would also cut off marks at the ends of the axis, so only then.
    allowDataOverflow: !hasValues,
    tickFormatter: formatValue,
  } as const
  // A line at every tick. Recharts leaves out the ones it has no room to label,
  // but measures those labels in another size than the axis does.
  const linesOn = (axis: { scale?: { map: (tick: number) => unknown } } | undefined) =>
    valueTicks.map((tick) => axis?.scale?.map(tick)).filter((at) => typeof at === "number")
  return horizontal ? (
    <>
      <g ref={marker} />
      <CartesianGrid horizontal={false} verticalCoordinatesGenerator={({ xAxis }) => linesOn(xAxis)} />
      <SideNames key={fontLoads} rowCount={rowCount} formatTick={formatTick} />
      <XAxis
        {...value}
        padding={{ left: roomBelow }}
        // Where labels don't fit, leave out every second one, rather than any that
        // collide. Counted from the end, because that is how far the scale goes.
        interval="equidistantPreserveEnd"
        tickFormatter={(tick: number) => unbroken(formatValue(tick))}
      />
    </>
  ) : (
    <>
      <g ref={marker} />
      <CartesianGrid vertical={false} horizontalCoordinatesGenerator={({ yAxis }) => linesOn(yAxis)} />
      <BottomNames rowCount={rowCount} banded={banded} firstTick={firstTick} formatTick={formatTick} />
      <YAxis key={fontLoads} {...value} padding={{ bottom: roomBelow }} width="auto" />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Value labels                                                        */
/* ------------------------------------------------------------------ */

/** The part of a category's share of the axis that stays empty on each side of its bars. */
const BAND_PADDING = 0.1
const BAR_GAP = 4
/** Spacing of the bars, for the chart. `barDistance` relies on it. */
export const barSpacing = { barGap: BAR_GAP, barCategoryGap: `${BAND_PADDING * 100}%` } as const

/** From the middle of a bar to that of the next one, where each category has `bars` of them side by side. */
function barDistance(plotLength: number, rowCount: number, bars: number) {
  const band = plotLength / rowCount
  if (bars === 1) return band
  const room = band * (1 - 2 * BAND_PADDING)
  // Recharts draws whole pixels.
  const size = Math.floor((room - (bars - 1) * BAR_GAP) / bars)
  return size > 0 ? size + BAR_GAP : room / bars
}

const VALUE_LABEL_HEIGHT = 14

/**
 * The value at the end of each bar of a series. All labels of a chart are drawn
 * or none: a label that only shows where the next bar happens to be shorter
 * looks like missing data. So whether they fit depends on the widest one and
 * the distance between bars, not on the bars' lengths.
 */
export function ValueLabels({
  horizontal,
  rowCount,
  bars,
  widest,
  text,
}: {
  horizontal: boolean
  rowCount: number
  /** How many bars each category has side by side. */
  bars: number
  /** Width of the chart's widest label. */
  widest: number
  text: (row: ChartRow) => string | undefined
}) {
  const plot = usePlotArea()
  if (!plot) return null
  const distance = barDistance(horizontal ? plot.height : plot.width, rowCount, bars)
  if (distance < (horizontal ? VALUE_LABEL_HEIGHT : widest + BAR_GAP)) return null
  return (
    <LabelList
      dataKey={text}
      position={horizontal ? "right" : "top"}
      offset={horizontal ? 8 : 6}
      className="fill-foreground"
      fontSize={12}
      stroke="none"
    />
  )
}

/* ------------------------------------------------------------------ */
/* Reference lines                                                     */
/* ------------------------------------------------------------------ */

export function ChartReferenceLines({
  lines,
  horizontal = false,
}: {
  lines: readonly ResolvedReferenceLine[]
  /** Categories on the Y axis. */
  horizontal?: boolean
}) {
  return lines.map(({ axis, position, label }, index) => (
    <ReferenceLine
      // oxlint-disable-next-line react/no-array-index-key
      key={index}
      data-slot="chart-reference-line"
      {...((axis === "category") === horizontal ? { y: position } : { x: position })}
      ifOverflow="extendDomain"
      stroke="var(--muted-foreground)"
      strokeWidth={1.5}
      label={label ? <ReferenceLabel text={label} /> : undefined}
    />
  ))
}

const LABEL_GAP = 5

/**
 * A label at the end of its line, on a side with room for it, so it stays
 * inside the plot wherever the line is. A long one wraps. Hidden from screen
 * readers, which get it from the list beside the table.
 */
function ReferenceLabel({
  text,
  viewBox,
}: {
  text: string
  /** The line, from Recharts. */
  viewBox?: CartesianViewBox
}) {
  const plot = usePlotArea()
  if (!plot || viewBox?.x === undefined || viewBox.y === undefined) return null
  const upright = viewBox.width === 0
  const left = viewBox.x - plot.x
  const right = plot.width - left
  // To the right if it fits there in about two lines: past the end of
  // horizontal bars it covers nothing.
  const needed = 7 * Math.max(text.length / 2, ...text.split(" ").map((word) => word.length))
  const toRight = right >= Math.min(left, needed + LABEL_GAP)
  // Above if it fits there: data mostly runs below a limit or a target.
  const rows = Math.ceil((7 * text.length) / (plot.width - 2 * LABEL_GAP))
  const below = viewBox.y - plot.y < rows * 16 + LABEL_GAP
  const place = upright
    ? ({
        x: viewBox.x + (toRight ? LABEL_GAP : -LABEL_GAP),
        y: plot.y + LABEL_GAP,
        textAnchor: toRight ? "start" : "end",
        verticalAnchor: "start",
        width: (toRight ? right : left) - LABEL_GAP,
      } as const)
    : ({
        x: plot.x + plot.width - LABEL_GAP,
        y: viewBox.y + (below ? LABEL_GAP : -LABEL_GAP),
        textAnchor: "end",
        verticalAnchor: below ? "start" : "end",
        width: plot.width - 2 * LABEL_GAP,
      } as const)
  return (
    <ZIndexLayer zIndex={DefaultZIndexes.label}>
      <Text
        {...place}
        data-slot="chart-reference-label"
        aria-hidden="true"
        fill="var(--muted-foreground)"
        // A halo keeps it readable over bars and lines.
        stroke="var(--background)"
        strokeWidth={4}
        strokeLinejoin="round"
        // Recharts measures the text with this style to wrap it.
        style={{ fontSize: 12, paintOrder: "stroke" }}
      >
        {text}
      </Text>
    </ZIndexLayer>
  )
}

/* ------------------------------------------------------------------ */
/* Tooltip                                                             */
/* ------------------------------------------------------------------ */

// Recharts animates the tooltip box with a CSS transform whenever
// `isAnimationActive && active`. On first activation the box is still at its
// initial/stale translate, so it would slide in from the chart's top-left
// corner (or from where it was last shown). Keep the transition off for the
// first frame after the tooltip activates so it snaps to the cursor, then
// restore Recharts' default ("auto", which respects prefers-reduced-motion) so
// moves between data points still glide. Going inactive resets this, so the
// next appearance snaps again.
function useTooltipAnimation() {
  const active = useIsTooltipActive()
  const [settled, setSettled] = React.useState(false)

  React.useEffect(() => {
    if (!active) return
    const frame = requestAnimationFrame(() => setSettled(true))
    return () => {
      cancelAnimationFrame(frame)
      setSettled(false)
    }
  }, [active])

  return active && settled ? "auto" : false
}

/** Narrower than this, a name beside a value would be mostly line breaks. */
const MIN_TOOLTIP_ROOM = 256

/**
 * Keeps the tooltip in the chart. Recharts starts one that is wider than the
 * plot at the plot's left edge, so there is room from there to the right edge
 * of the chart. Where that is too little, the content may be wider than its
 * box, and sticks out of it to the left.
 */
function useTooltipRoom() {
  const chart = useChartWidth()
  const plot = usePlotArea()
  if (!chart || !plot) return {}
  // Recharts hides a box without a width.
  const room = Math.max(1, chart - plot.x)
  return {
    maxWidth: Math.max(room, Math.min(chart, MIN_TOOLTIP_ROOM)),
    // Not "end", which is on the left in a right-to-left page.
    wrapperStyle: { display: "flex", justifyContent: "right", maxWidth: room },
  }
}

/** The tooltip for charts with axes. Its heading is the hovered row's category. */
export function ChartRowTooltip({
  formatValue,
  formatCategory,
  indicator,
  cursor,
}: {
  formatValue: (value: number) => string
  formatCategory: (value: unknown) => string
  indicator: "dot" | "line"
  /** `false` hides the hover cursor. */
  cursor?: false
}) {
  const { maxWidth, wrapperStyle } = useTooltipRoom()
  return (
    <Tooltip
      cursor={cursor}
      wrapperStyle={wrapperStyle}
      isAnimationActive={useTooltipAnimation()}
      content={
        <TooltipContent
          indicator={indicator}
          maxWidth={maxWidth}
          formatValue={formatValue}
          heading={(row) => formatCategory(row?.raw)}
        />
      }
    />
  )
}

/** The tooltip for a pie, which the pointer can move onto. */
export function ChartSliceTooltip({ formatValue }: { formatValue: (value: number) => string }) {
  const anchor = React.useRef<SVGGElement>(null)
  const hoverable = useHoverablePieTooltip(anchor)
  const { maxWidth, wrapperStyle } = useTooltipRoom()
  return (
    <>
      <g ref={anchor} />
      <Tooltip
        isAnimationActive={useTooltipAnimation()}
        wrapperStyle={hoverable ? { ...wrapperStyle, pointerEvents: "auto" } : wrapperStyle}
        content={<TooltipContent indicator="dot" maxWidth={maxWidth} formatValue={formatValue} />}
      />
    </>
  )
}

/** Recharts clones this with `active` and `payload`. Each item is named by its series or slice id. */
function TooltipContent({
  active,
  payload,
  indicator,
  maxWidth,
  formatValue,
  heading,
}: Partial<Pick<TooltipContentProps, "active" | "payload">> & {
  indicator: "dot" | "line"
  maxWidth?: number
  formatValue: (value: number) => string
  heading?: (row: ChartRow | undefined) => string
}) {
  const { config } = React.useContext(ChartContext)
  if (!active || !payload?.length) return null

  // One line needs no row for its heading.
  const nested = payload.length === 1 && indicator === "line"
  // As high as `leading-none` on one line, with more space between several.
  const wrapping = "-my-0.5 leading-4 wrap-anywhere"
  const title = heading && (
    <div className={cn("font-medium wrap-anywhere", nested && wrapping)}>
      {heading(payload[0]?.payload as ChartRow | undefined)}
    </div>
  )

  return (
    <div
      data-slot="chart-tooltip"
      style={{ maxWidth }}
      className="grid min-w-32 shrink-0 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl"
    >
      {!nested && title}
      <div className="grid gap-1.5">
        {payload
          .filter((item) => item.type !== "none")
          .map((item) => {
            const id = String(item.name)
            const { label, icon: Icon } = config[id] ?? {}
            return (
              <div
                key={id}
                className={cn(
                  "flex w-full flex-wrap gap-2 [&>svg]:h-2.5 [&>svg]:w-2.5 [&>svg]:text-muted-foreground",
                  indicator === "dot" ? "items-center" : "items-stretch"
                )}
              >
                {Icon ? (
                  <Icon />
                ) : (
                  <div
                    className={cn("shrink-0 rounded-xs", indicator === "dot" ? "h-2.5 w-2.5" : "w-1")}
                    style={{ backgroundColor: `var(--color-${id})` }}
                  />
                )}
                <div
                  className={cn(
                    "flex flex-1 justify-between gap-4 leading-none",
                    nested ? "items-end" : "items-center"
                  )}
                >
                  <div className="grid gap-1.5">
                    {nested && title}
                    <span className={cn("text-muted-foreground", wrapping)}>{label}</span>
                  </div>
                  {typeof item.value === "number" && (
                    // The name gives way first. Only a value that would leave it no room wraps.
                    <span
                      style={{ maxWidth: maxWidth && maxWidth * 0.6 }}
                      className="shrink-0 text-end font-mono font-medium wrap-anywhere text-foreground tabular-nums"
                    >
                      {formatValue(item.value)}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
      </div>
    </div>
  )
}

const PIE_SLICE = ".recharts-pie-sector"

// WCAG 1.4.13: a pie's tooltip must stay open while the pointer is on it. Bar,
// line and area charts follow the pointer anywhere in the plot, but a pie closes
// its tooltip as soon as the pointer leaves the slice. So the tooltip counts as
// part of its slice: Recharts hears that the slice was left only once the pointer
// leaves the tooltip too. React derives `onMouseLeave` from `mouseout`, so that is
// the event to hold back. Returns whether the tooltip should take the pointer.
function useHoverablePieTooltip(anchor: React.RefObject<SVGGElement | null>) {
  const [hoverable, setHoverable] = React.useState(false)

  React.useEffect(() => {
    const chart = anchor.current?.closest(".recharts-wrapper")
    if (!chart) return
    const find = (target: EventTarget | null, selector: string) => {
      const match = target instanceof Element ? target.closest(selector) : null
      return match && chart.contains(match) ? match : null
    }
    /** The slice whose tooltip the pointer is on. */
    let slice: Element | null = null

    // Touch has no hover: taps keep going through the tooltip.
    const onPointerOver = (event: Event) => {
      if ((event as PointerEvent).pointerType === "touch") setHoverable(false)
      else if (find(event.target, PIE_SLICE)) setHoverable(true)
    }
    const onMouseOut = (event: Event) => {
      const { target, relatedTarget } = event as MouseEvent
      const from = find(target, ".recharts-tooltip-wrapper")
      const to = find(relatedTarget, ".recharts-tooltip-wrapper")
      if (!from) {
        const left = find(target, PIE_SLICE)
        if (left && to) {
          slice = left
          event.stopPropagation()
        }
      } else if (slice && !to) {
        event.stopPropagation()
        // After Escape the pointer is on whatever was under the tooltip. That
        // must not open the next tooltip before the pointer has moved there.
        const dismissed = getComputedStyle(from).visibility === "hidden"
        if (!dismissed || !find(relatedTarget, PIE_SLICE)) {
          // New data can remove the slice. Leaving any other one closes the tooltip too.
          const mark = slice.isConnected ? slice : chart.querySelector(PIE_SLICE)
          mark?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget }))
        }
        slice = null
      }
    }
    chart.addEventListener("pointerover", onPointerOver)
    // While capturing, because React listens on this element too (the tooltip is a portal in it).
    chart.addEventListener("mouseout", onMouseOut, true)
    return () => {
      chart.removeEventListener("pointerover", onPointerOver)
      chart.removeEventListener("mouseout", onMouseOut, true)
    }
  }, [anchor])

  return hoverable
}

/* ------------------------------------------------------------------ */
/* Legend                                                              */
/* ------------------------------------------------------------------ */

const LEGEND_LAYOUT = {
  top: { verticalAlign: "top" },
  bottom: { verticalAlign: "bottom" },
  start: { layout: "vertical", verticalAlign: "middle" },
  end: { layout: "vertical", verticalAlign: "middle" },
} as const

/** Of the chart's height, for a legend above or below the plot. A higher one makes the chart higher. */
const MAX_LEGEND_SHARE = 1 / 2
/** `max-w-36`, the widest a legend beside the plot gets. */
const SIDE_LEGEND_WIDTH = 144
/** Padding, swatch and gap. */
const SIDE_LEGEND_SPACING = 30
/** Of a narrow chart's width, for a legend beside the plot with a name that wraps anyway. */
const MAX_SIDE_LEGEND_SHARE = 0.4

/** The legend at one of its four positions, in series order. */
export function ChartKey({
  position,
  formatValue,
}: {
  position: ChartLegendPosition
  /** Writes a slice's value after its name; `null` leaves it out. */
  formatValue?: (value: number) => string | null
}) {
  const rtl = useDirection() === "rtl"
  const { legendSize } = React.useContext(ChartContext)
  // Recharts measures the legend when its items change, but not when they wrap
  // onto more lines in a narrower chart, and the plot would be under them. A new
  // sorter, which keeps the order, makes it measure again.
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const keepOrder = React.useMemo(() => () => 0, [legendSize])
  if (!position) return null
  const side = position === "start" || position === "end"
  // Recharts only knows physical sides.
  const align = side ? ((position === "start") === rtl ? "right" : "left") : undefined
  return (
    <Legend
      {...LEGEND_LAYOUT[position]}
      align={align}
      itemSorter={keepOrder}
      content={<LegendContent position={position} formatValue={formatValue} />}
    />
  )
}

const LEGEND_CLASS = {
  top: "flex-wrap justify-center gap-x-4 gap-y-1 pb-3",
  bottom: "flex-wrap justify-center gap-x-4 gap-y-1 pt-3",
  start: "max-w-36 flex-col gap-2 pe-4",
  end: "max-w-36 flex-col gap-2 ps-4",
} as const

type LegendContentProps = {
  position: Exclude<ChartLegendPosition, false>
  formatValue?: (value: number) => string | null
  payload?: readonly LegendPayload[]
}

/** Recharts clones this with the payload. Each item's `value` is its series or slice id. */
function LegendContent({ payload, ...props }: LegendContentProps) {
  return payload?.length ? <LegendItems {...props} payload={payload} /> : null
}

function LegendItems({ position, formatValue, payload }: LegendContentProps & { payload: readonly LegendPayload[] }) {
  const { config, setLegendSize } = React.useContext(ChartContext)
  const chartWidth = useChartWidth() ?? INITIAL_DIMENSION.width
  const ref = React.useRef<HTMLDivElement>(null)
  const besidePlot = position === "start" || position === "end"
  const items = payload.filter((item) => item.type !== "none")

  // The size depends on the names and the chart's width, never on its height or
  // on the plot, so giving the chart more height for it can't start a loop.
  React.useLayoutEffect(() => {
    const legend = ref.current
    const container = legend?.closest(".recharts-responsive-container")
    if (!legend || !container) return
    const measure = () => {
      // Recharts first draws in a made-up size. The chart must not jump to fit that.
      if (Math.abs(container.clientWidth - chartWidth) > 1) return
      const { offsetWidth: width, offsetHeight: height } = legend
      setLegendSize((last) =>
        last?.width === width && last.height === height && last.besidePlot === besidePlot
          ? last
          : { width, height, besidePlot }
      )
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    // For new names, and fonts that load late.
    const observer = new ResizeObserver(measure)
    observer.observe(legend)
    return () => observer.disconnect()
  }, [chartWidth, besidePlot, setLegendSize])
  React.useLayoutEffect(() => () => setLegendSize(undefined), [setLegendSize])

  // Names that fit keep their one line, however narrow the chart is.
  const wraps =
    besidePlot &&
    items.some(({ value }) => {
      const label = config[String(value)]?.label
      return typeof label === "string" && textWidth(label) > SIDE_LEGEND_WIDTH - SIDE_LEGEND_SPACING
    })

  return (
    <div
      ref={ref}
      data-slot="chart-legend"
      style={wraps ? { maxWidth: Math.min(SIDE_LEGEND_WIDTH, chartWidth * MAX_SIDE_LEGEND_SHARE) } : undefined}
      className={cn("flex items-start", LEGEND_CLASS[position])}
    >
      {items.map((item) => {
        const id = String(item.value)
        // Only a pie has a row per item.
        const value = formatValue?.((item.payload as { value: number }).value)
        return (
          <div key={id} data-slot="chart-legend-item" className="flex gap-1.5">
            {/* As high as a line, so it stays beside the first one. */}
            <div className="flex h-lh shrink-0 items-center [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-muted-foreground">
              <LegendSwatch id={id} />
            </div>
            {/* The value follows the last word, or goes below it in one piece. */}
            <div className="min-w-0 wrap-anywhere">
              <span className={cn(value != null && "me-1.5")}>{config[id]?.label}</span>
              {value != null && (
                <span data-slot="chart-legend-value" className="inline-block max-w-full font-medium tabular-nums">
                  {value}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function LegendSwatch({ id }: { id: string }) {
  const { config, patterns } = React.useContext(ChartContext)
  const { icon: Icon, marker } = config[id] ?? {}
  if (Icon) return <Icon />
  if (marker) return <MarkerGlyph shape={marker} color={`var(--color-${id})`} />
  if (patterns) {
    return (
      <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 shrink-0" data-slot="chart-legend-swatch">
        <rect width={12} height={12} rx={2} fill={chartPattern(id)} className="[rx:calc(0.125rem*var(--radius-scale))]" />
      </svg>
    )
  }
  return <div className="h-2 w-2 shrink-0 rounded-xs" style={{ backgroundColor: `var(--color-${id})` }} />
}
