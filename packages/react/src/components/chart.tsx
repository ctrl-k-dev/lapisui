import * as React from "react"
import { cn } from "cn"
import * as RechartsPrimitive from "recharts"
import type { TooltipValueType } from "recharts"

// Format: { THEME_NAME: CSS_SELECTOR }
const THEMES = { light: "", dark: ".dark" } as const

const INITIAL_DIMENSION = { width: 320, height: 200 } as const
type TooltipNameType = number | string

export type ChartConfig = Record<
  string,
  {
    label?: React.ReactNode
    icon?: React.ComponentType
    /** Marker shape for this series. The legend draws it instead of a square swatch. */
    marker?: ChartMarkerShape
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<keyof typeof THEMES, string> }
  )
>

type ChartContextProps = {
  config: ChartConfig
  patterns: boolean
}

const ChartContext = React.createContext<ChartContextProps | null>(null)

function useChart() {
  const context = React.useContext(ChartContext)

  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />")
  }

  return context
}

function ChartContainer({
  id,
  className,
  children,
  config,
  initialDimension = INITIAL_DIMENSION,
  patterns = false,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  ...props
}: React.ComponentProps<"div"> & {
  config: ChartConfig
  /**
   * Names the chart. It goes on the chart surface, the element that takes
   * keyboard focus, unless the chart inside has a name of its own.
   */
  "aria-label"?: string
  /** Names the chart by the id of a visible title. See `aria-label`. */
  "aria-labelledby"?: string
  /**
   * Render one SVG fill pattern per colored config key and expose it as
   * `--pattern-<key>` (use `chartPattern(key)` as a mark's `fill`). Patterns
   * give each series a non-color cue for color-vision deficiency, grayscale
   * printing and forced colors.
   */
  patterns?: boolean
  children: React.ComponentProps<
    typeof RechartsPrimitive.ResponsiveContainer
  >["children"]
  initialDimension?: {
    width: number
    height: number
  }
}) {
  const uniqueId = React.useId()
  const chartId = `chart-${id ?? uniqueId.replace(/:/g, "")}`
  const name = {
    ...(ariaLabel && { "aria-label": ariaLabel }),
    ...(ariaLabelledby && { "aria-labelledby": ariaLabelledby }),
  }

  return (
    <ChartContext.Provider value={{ config, patterns }}>
      <div
        data-slot="chart"
        data-chart={chartId}
        className={cn(
          "flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick-value]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-hidden [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector]:outline-hidden [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-surface]:outline-hidden [&_.recharts-tooltip-wrapper]:before:absolute [&_.recharts-tooltip-wrapper]:before:inset-0 [&_.recharts-tooltip-wrapper]:before:-z-1 [&_.recharts-tooltip-wrapper-bottom]:before:-top-2.5 [&_.recharts-tooltip-wrapper-left]:before:-right-2.5 [&_.recharts-tooltip-wrapper-right]:before:-left-2.5 [&_.recharts-tooltip-wrapper-top]:before:-bottom-2.5 [&_:is(.recharts-surface,.recharts-layer):focus-visible]:outline-2 [&_:is(.recharts-surface,.recharts-layer):focus-visible]:outline-ring [&_:is(.recharts-surface,.recharts-layer):focus-visible]:outline-solid",
          className
        )}
        // A div without a role can't have a name.
        {...(props.role && name)}
        {...props}
      >
        <ChartStyle id={chartId} config={config} patterns={patterns} />
        {patterns && <ChartPatterns id={chartId} config={config} />}
        <RechartsPrimitive.ResponsiveContainer
          initialDimension={initialDimension}
        >
          {nameChart(children, name)}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  )
}

type ChartName = { "aria-label"?: string; "aria-labelledby"?: string }

/** Recharts passes ARIA props of the chart element on to its focusable `<svg>`. */
function nameChart(chart: React.ReactNode, name: ChartName) {
  if (!Object.keys(name).length || !React.isValidElement<ChartName>(chart)) return chart
  if (chart.props["aria-label"] || chart.props["aria-labelledby"]) return chart
  return React.cloneElement(chart, name)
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

function patternId(chartId: string, key: string) {
  return `lapis-pattern-${chartId}-${key}`.replace(/[^\w-]/g, "")
}

/** `fill` value that paints a mark with the series pattern. Requires `<ChartContainer patterns>`. */
function chartPattern(key: string) {
  return `var(--pattern-${key})`
}

function colorEntries(config: ChartConfig) {
  return Object.entries(config).filter(([, item]) => item.theme ?? item.color)
}

function ChartPatterns({ id, config }: { id: string; config: ChartConfig }) {
  const entries = colorEntries(config)
  if (!entries.length) return null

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
        {entries.map(([key], index) => {
          const pattern = PATTERNS[index % PATTERNS.length]!
          const { size } = pattern
          return (
            <pattern
              key={key}
              id={patternId(id, key)}
              data-pattern={pattern.name}
              width={size}
              height={size}
              patternUnits="userSpaceOnUse"
              patternTransform={pattern.rotate ? `rotate(${pattern.rotate})` : undefined}
            >
              <rect width={size} height={size} fill={`var(--color-${key})`} />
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
  r?: number | string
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
  function Marker({ cx, cy, r, stroke, fill }: ChartMarkerProps) {
    if (cx == null || cy == null || Number.isNaN(cx) || Number.isNaN(cy)) {
      return <g />
    }
    const radius = Math.max(MARKER_RADIUS, Number(r) || 0)
    const color = stroke && stroke !== "none" && stroke !== "#fff" ? stroke : fill
    const common = {
      fill: color,
      stroke: PATTERN_SURFACE,
      strokeWidth: 2,
      "data-marker": shape,
      className: "recharts-dot",
    }
    const d = markerGeometry(shape, cx, cy, radius)
    return d ? <path d={d} {...common} /> : <circle cx={cx} cy={cy} r={radius} {...common} />
  }
  Marker.displayName = `ChartMarker(${shape})`
  return Marker
}

type ChartMarkerShape = "circle" | "square" | "triangle" | "diamond"

/**
 * Distinct marker shapes for line and area series. Pass one per series:
 * `dot={chartMarkers.square}`. Use them with `strokeDasharray` variation so
 * lines differ by more than color.
 */
const chartMarkers: Record<ChartMarkerShape, (props: ChartMarkerProps) => React.ReactElement> = {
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

/** Swaps a pattern fill for its solid series color (for HTML swatches). */
function solidColor(color: string | undefined) {
  return color?.replace(/var\(--pattern-([^)]+)\)/, "var(--color-$1)")
}

/* ------------------------------------------------------------------ */
/* Style                                                               */
/* ------------------------------------------------------------------ */

const ChartStyle = ({
  id,
  config,
  patterns = false,
}: {
  id: string
  config: ChartConfig
  /** Also emit `--pattern-<key>: url(#…)` for each colored key. */
  patterns?: boolean
}) => {
  const colorConfig = colorEntries(config)

  if (!colorConfig.length) {
    return null
  }

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: Object.entries(THEMES)
          .map(
            ([theme, prefix]) => `
${prefix} [data-chart=${id}] {
${colorConfig
  .map(([key, itemConfig]) => {
    const color =
      itemConfig.theme?.[theme as keyof typeof itemConfig.theme] ??
      itemConfig.color
    if (!color) return null
    const pattern = patterns ? `\n  --pattern-${key}: url(#${patternId(id, key)});` : ""
    return `  --color-${key}: ${color};${pattern}`
  })
  .join("\n")}
}
`
          )
          .join("\n"),
      }}
    />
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

// Recharts animates the tooltip box with a CSS transform whenever
// `isAnimationActive && active`. On first activation the box is still at its
// initial/stale translate, so it would slide in from the chart's top-left
// corner (or from where it was last shown). Keep the transition off for the
// first frame after the tooltip activates so it snaps to the cursor, then
// restore Recharts' default ("auto", which respects prefers-reduced-motion) so
// moves between data points still glide. Going inactive resets this, so the
// next appearance snaps again. An explicit `isAnimationActive` is honored.
function ChartTooltip({
  isAnimationActive,
  wrapperStyle,
  ...props
}: React.ComponentProps<typeof RechartsPrimitive.Tooltip>) {
  const active = RechartsPrimitive.useIsTooltipActive()
  const [settled, setSettled] = React.useState(false)
  const anchor = React.useRef<SVGGElement>(null)
  const hoverable = useHoverablePieTooltip(anchor)

  React.useEffect(() => {
    if (!active) return
    const frame = requestAnimationFrame(() => setSettled(true))
    return () => {
      cancelAnimationFrame(frame)
      setSettled(false)
    }
  }, [active])

  const resolved =
    isAnimationActive !== undefined
      ? isAnimationActive
      : active && settled
        ? "auto"
        : false

  return (
    <>
      <g ref={anchor} />
      <RechartsPrimitive.Tooltip
        {...props}
        isAnimationActive={resolved}
        wrapperStyle={hoverable ? { pointerEvents: "auto", ...wrapperStyle } : wrapperStyle}
      />
    </>
  )
}

function ChartTooltipContent({
  active,
  payload,
  className,
  indicator = "dot",
  hideLabel = false,
  hideIndicator = false,
  label,
  labelFormatter,
  labelClassName,
  formatter,
  valueFormatter,
  color,
  nameKey,
  labelKey,
}: React.ComponentProps<typeof RechartsPrimitive.Tooltip> &
  React.ComponentProps<"div"> & {
    hideLabel?: boolean
    hideIndicator?: boolean
    indicator?: "line" | "dot" | "dashed"
    nameKey?: string
    labelKey?: string
    /**
     * Formats each numeric value and leaves the rest of the row alone.
     * `formatter` replaces the whole row and wins when both are set.
     * @default toLocaleString
     */
    valueFormatter?: (value: number) => React.ReactNode
  } & Omit<
    RechartsPrimitive.DefaultTooltipContentProps<
      TooltipValueType,
      TooltipNameType
    >,
    "accessibilityLayer"
  >) {
  const { config } = useChart()

  const tooltipLabel = React.useMemo(() => {
    if (hideLabel || !payload?.length) {
      return null
    }

    const [item] = payload
    const key = `${labelKey ?? item?.dataKey ?? item?.name ?? "value"}`
    const itemConfig = getPayloadConfigFromPayload(config, item, key)
    const value =
      !labelKey && typeof label === "string"
        ? (config[label]?.label ?? label)
        : itemConfig?.label

    if (labelFormatter) {
      return (
        <div className={cn("font-medium", labelClassName)}>
          {labelFormatter(value, payload)}
        </div>
      )
    }

    if (!value) {
      return null
    }

    return <div className={cn("font-medium", labelClassName)}>{value}</div>
  }, [
    label,
    labelFormatter,
    payload,
    hideLabel,
    labelClassName,
    config,
    labelKey,
  ])

  if (!active || !payload?.length) {
    return null
  }

  const nestLabel = payload.length === 1 && indicator !== "dot"

  return (
    <div
      className={cn(
        "grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl",
        className
      )}
    >
      {!nestLabel ? tooltipLabel : null}
      <div className="grid gap-1.5">
        {payload
          .filter((item) => item.type !== "none")
          .map((item, index) => {
            const key = `${nameKey ?? item.name ?? item.dataKey ?? "value"}`
            const itemConfig = getPayloadConfigFromPayload(config, item, key)
            const indicatorColor = solidColor(
              color ?? item.payload?.fill ?? item.color
            )

            return (
              <div
                key={index}
                className={cn(
                  "flex w-full flex-wrap items-stretch gap-2 [&>svg]:h-2.5 [&>svg]:w-2.5 [&>svg]:text-muted-foreground",
                  indicator === "dot" && "items-center"
                )}
              >
                {formatter && item?.value !== undefined && item.name ? (
                  formatter(item.value, item.name, item, index, item.payload)
                ) : (
                  <>
                    {itemConfig?.icon ? (
                      <itemConfig.icon />
                    ) : (
                      !hideIndicator && (
                        <div
                          className={cn(
                            "shrink-0 rounded-xs border-(--color-border) bg-(--color-bg)",
                            {
                              "h-2.5 w-2.5": indicator === "dot",
                              "w-1": indicator === "line",
                              "w-0 border-[1.5px] border-dashed bg-transparent":
                                indicator === "dashed",
                              "my-0.5": nestLabel && indicator === "dashed",
                            }
                          )}
                          style={
                            {
                              "--color-bg": indicatorColor,
                              "--color-border": indicatorColor,
                            } as React.CSSProperties
                          }
                        />
                      )
                    )}
                    <div
                      className={cn(
                        "flex flex-1 justify-between leading-none",
                        nestLabel ? "items-end" : "items-center",
                        valueFormatter && "gap-4"
                      )}
                    >
                      <div className="grid gap-1.5">
                        {nestLabel ? tooltipLabel : null}
                        <span className="text-muted-foreground">
                          {itemConfig?.label ?? item.name}
                        </span>
                      </div>
                      {item.value != null && (
                        <span className="font-mono font-medium text-foreground tabular-nums">
                          {typeof item.value === "number"
                            ? (valueFormatter?.(item.value) ?? item.value.toLocaleString())
                            : String(item.value)}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            )
          })}
      </div>
    </div>
  )
}

const ChartLegend = RechartsPrimitive.Legend

function ChartLegendContent({
  className,
  hideIcon = false,
  payload,
  verticalAlign = "bottom",
  nameKey,
  valueKey,
  valueFormatter = (value) => value.toLocaleString(),
  orientation = "horizontal",
}: React.ComponentProps<"div"> & {
  hideIcon?: boolean
  nameKey?: string
  /**
   * The column to write after each label, for a pie whose slices have no room
   * for their values. Only a pie has a row per legend item.
   */
  valueKey?: string
  /**
   * Formats the value from `valueKey`. Return `null` to leave one out.
   * @default toLocaleString
   */
  valueFormatter?: (value: number) => React.ReactNode
  /**
   * `vertical` stacks the items in a list, for a legend beside the plot. Use
   * it with `layout="vertical"` and `align` on `ChartLegend`.
   * @default "horizontal"
   */
  orientation?: "horizontal" | "vertical"
} & RechartsPrimitive.DefaultLegendContentProps) {
  const { config, patterns } = useChart()

  if (!payload?.length) {
    return null
  }

  return (
    <div
      className={cn(
        orientation === "vertical"
          ? "flex flex-col items-start gap-2"
          : [
              "flex flex-wrap items-center justify-center gap-x-4 gap-y-1",
              verticalAlign === "top" ? "pb-3" : "pt-3",
            ],
        className
      )}
    >
      {payload
        .filter((item) => item.type !== "none")
        .map((item, index) => {
          const key = `${nameKey ?? item.dataKey ?? "value"}`
          const itemConfig = getPayloadConfigFromPayload(config, item, key)
          const row = item.payload as Record<string, unknown> | undefined
          const number = valueKey ? row?.[valueKey] : undefined
          const value = typeof number === "number" ? valueFormatter(number) : null

          return (
            <div
              key={index}
              className={cn(
                "flex items-center gap-1.5 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-muted-foreground"
              )}
            >
              {itemConfig?.icon && !hideIcon ? (
                <itemConfig.icon />
              ) : itemConfig?.marker ? (
                <MarkerGlyph
                  shape={itemConfig.marker}
                  color={solidColor(item.color) ?? "currentColor"}
                />
              ) : patterns ? (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 12 12"
                  className="size-3 shrink-0"
                  data-slot="chart-legend-swatch"
                >
                  <rect width={12} height={12} rx={2} fill={item.color} className="[rx:calc(0.125rem*var(--radius-scale))]" />
                </svg>
              ) : (
                <div
                  className="h-2 w-2 shrink-0 rounded-xs"
                  style={{
                    backgroundColor: item.color,
                  }}
                />
              )}
              {itemConfig?.label}
              {value != null && (
                <span data-slot="chart-legend-value" className="font-medium tabular-nums">
                  {value}
                </span>
              )}
            </div>
          )
        })}
    </div>
  )
}

function getPayloadConfigFromPayload(
  config: ChartConfig,
  payload: unknown,
  key: string
) {
  if (typeof payload !== "object" || payload === null) {
    return undefined
  }

  const payloadPayload =
    "payload" in payload &&
    typeof payload.payload === "object" &&
    payload.payload !== null
      ? payload.payload
      : undefined

  let configLabelKey: string = key

  if (
    key in payload &&
    typeof payload[key as keyof typeof payload] === "string"
  ) {
    configLabelKey = payload[key as keyof typeof payload] as string
  } else if (
    payloadPayload &&
    key in payloadPayload &&
    typeof payloadPayload[key as keyof typeof payloadPayload] === "string"
  ) {
    configLabelKey = payloadPayload[
      key as keyof typeof payloadPayload
    ] as string
  }

  return configLabelKey in config ? config[configLabelKey] : config[key]
}

export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  ChartStyle,
  chartMarkers,
  chartPattern,
  type ChartMarkerShape,
}
