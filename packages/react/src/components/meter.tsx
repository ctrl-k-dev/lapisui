"use client"

import * as React from "react"
import { Meter as MeterPrimitive } from "@base-ui/react/meter"
import { cn } from "cn"

import type { Tone } from "@ctrl-k/lapis-react/lib/tone"

// Bundlers replace this; Lapis does not depend on Node types.
declare const process: { env: { NODE_ENV?: string } }

/** How a segment is drawn: `solid` for what is done or in place, `striped` for what is on its way. */
type MeterPattern = "solid" | "striped"

/** One part of a segmented meter. Segments are drawn left to right in order. */
interface MeterSegment {
  /**
   * The amount this segment adds, stacked on `min` and the segments before it.
   * With `min={20}`, segments of 30 and 10 fill the track up to 60.
   */
  value: number
  /** @default "solid" */
  pattern?: MeterPattern
}

type MeterRootProps = Omit<MeterPrimitive.Root.Props, "value" | "aria-valuetext"> & {
  /**
   * Categorical tone for the fill. Without it the fill uses the nearest
   * ancestor's tone (`data-tone`), else `primary`.
   */
  tone?: Tone
}

/**
 * One value, one segment, or several segments. With segments the meter's
 * value is `min` plus their sum, clamped to `max`, so `aria-valuenow` and the
 * filled length agree. With several segments `aria-valuenow` is that total, which says nothing about the parts, so
 * `aria-valuetext` is required ("15 of 20, 3 deploying").
 */
type MeterValueProps =
  | { value: number; segments?: undefined; "aria-valuetext"?: string }
  | { segments: readonly [MeterSegment]; value?: undefined; "aria-valuetext"?: string }
  | { segments: readonly MeterSegment[]; value?: undefined; "aria-valuetext": string }

type MeterProps = MeterRootProps & MeterValueProps

const segmentPattern: Record<MeterPattern, string> = {
  solid: "bg-current forced-colors:bg-[CanvasText] forced-colors:forced-color-adjust-none",
  striped: "bg-stripes",
}

/** Share of the track (0–100) each segment covers from `min`, clipped so the total never passes `max`. */
function segmentWidths(segments: readonly MeterSegment[], min: number, max: number) {
  const range = max - min
  let start = 0
  return segments.map((segment) => {
    const share = range > 0 ? (Math.max(0, segment.value) / range) * 100 : 0
    const from = Math.min(100, start)
    start += share
    return Math.min(100, start) - from
  })
}

function Meter({
  className,
  children,
  value,
  segments,
  min = 0,
  max = 100,
  tone,
  ...props
}: MeterProps) {
  // Segments stack on min, so the announced value matches the drawn length.
  const total = segments
    ? Math.min(max, min + segments.reduce((sum, s) => sum + Math.max(0, s.value), 0))
    : (value ?? 0)

  // Types require aria-valuetext with several segments; this catches casts and plain JS.
  const missingText =
    !!segments && segments.length > 1 && !props["aria-valuetext"] && !props.getAriaValueText
  React.useEffect(() => {
    if (process.env.NODE_ENV !== "production" && missingText) {
      console.warn(
        "Lapis Meter: a meter with several segments needs `aria-valuetext` that names each part, such as \"15 of 20, 3 deploying\". `aria-valuenow` is only their sum."
      )
    }
  }, [missingText])

  return (
    <MeterPrimitive.Root
      value={total}
      min={min}
      max={max}
      data-slot="meter"
      data-tone={tone}
      className={cn("flex flex-wrap gap-3", className)}
      {...props}
    >
      {children}
      <MeterTrack>
        {segments ? (
          segmentWidths(segments, min, max).map((width, index) => {
            const pattern = segments[index]?.pattern ?? "solid"
            return (
              <span
                // Segments are positional: their order is their meaning.
                // oxlint-disable-next-line react/no-array-index-key
                key={index}
                data-slot="meter-segment"
                data-pattern={pattern}
                className={cn("h-full w-(--meter-segment) shrink-0", segmentPattern[pattern])}
                style={{ "--meter-segment": `${width}%` } as React.CSSProperties}
              />
            )
          })
        ) : (
          <MeterIndicator />
        )}
      </MeterTrack>
    </MeterPrimitive.Root>
  )
}

function MeterTrack({ className, ...props }: MeterPrimitive.Track.Props) {
  return (
    <MeterPrimitive.Track
      data-slot="meter-track"
      className={cn(
        "relative flex h-1.5 w-full items-center overflow-hidden rounded-full bg-muted text-tone forced-colors:outline forced-colors:outline-1",
        className
      )}
      {...props}
    />
  )
}

function MeterIndicator({ className, ...props }: MeterPrimitive.Indicator.Props) {
  return (
    <MeterPrimitive.Indicator
      data-slot="meter-indicator"
      className={cn(
        "h-full bg-current transition-[width] motion-reduce:transition-none forced-colors:bg-[CanvasText] forced-colors:forced-color-adjust-none",
        className
      )}
      {...props}
    />
  )
}

function MeterLabel({ className, ...props }: MeterPrimitive.Label.Props) {
  return (
    <MeterPrimitive.Label
      data-slot="meter-label"
      className={cn("text-sm font-medium", className)}
      {...props}
    />
  )
}

function MeterValue({ className, ...props }: MeterPrimitive.Value.Props) {
  return (
    <MeterPrimitive.Value
      data-slot="meter-value"
      className={cn("ml-auto text-sm text-muted-foreground tabular-nums", className)}
      {...props}
    />
  )
}

export { Meter, MeterTrack, MeterIndicator, MeterLabel, MeterValue }
export type { MeterProps, MeterSegment, MeterPattern }
