"use client"

import * as React from "react"
import { Slider as SliderPrimitive } from "@base-ui/react/slider"
import { cn } from "cn"
import { CheckIcon, PipetteIcon } from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Input } from "@ctrl-k/lapis-react/components/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@ctrl-k/lapis-react/components/input-group"
import { Popover, PopoverContent, PopoverTrigger } from "@ctrl-k/lapis-react/components/popover"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@ctrl-k/lapis-react/components/tabs"
import { useLabelIds } from "@ctrl-k/lapis-react/hooks/use-label-ids"
import {
  contrastColor,
  findColor,
  formatColor,
  hsvaToHex,
  hsvaToOklch,
  isVivid,
  LAPIS_PALETTE,
  lapisColor,
  limitChroma,
  MAX_CHROMA,
  oklchText,
  oklchToHex,
  oklchToHsva,
  parseColor,
  parsePalette,
  readColor,
  roundOklch,
  srgbEdge,
  type ColorFormat,
  type ColorValue,
  type Hsva,
  type Oklch,
  type PaletteCell,
  type PaletteColor,
  type PaletteInput,
  type ParsedPalette,
} from "@ctrl-k/lapis-react/lib/color"
import { useFieldSetDisabled } from "@ctrl-k/lapis-react/lib/fieldset-disabled"

declare const process: { env: { NODE_ENV?: string } }

declare global {
  interface Window {
    /** Chromium only, on https. */
    EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> }
  }
}

/** Where the sliders stand while there is no color. */
const EXAMPLE = "#205cfc"
const START = lapisColor(EXAMPLE)!.color
/** Half a thumb: how far its center stays from the ends, so that it never sticks out. */
const INSET = "0.5625rem"
const CHECKERBOARD = "repeating-conic-gradient(#bbb 0 25%, #fff 0 50%) 0 0 / 0.5rem 0.5rem"
const THUMB =
  "size-4.5 [background:var(--paint)] rounded-full border-2 border-white shadow-[0_0_0_1px_black,inset_0_0_0_1px_black] forced-color-adjust-none"
/** For a focused part of an area that a box shadow can't outline in forced colors. */
const FORCED_FOCUS = "forced-colors:has-focus-visible:outline-3 forced-colors:has-focus-visible:outline-[Highlight]"
/** The palette's: eleven rows of 1.5rem and the gaps between them. */
const PANEL = "flex min-h-[calc(16.5rem+10px)] flex-col"

const clamp = (n: number, max = 100) => Math.min(max, Math.max(0, n))

/** Even stops, inset so that the color under a thumb's center is the one it picks. */
const gradient = (direction: string, stops: string[]) =>
  `linear-gradient(${direction}, ${stops
    .map((stop, i) => `${stop} calc(${INSET} + (100% - 2 * ${INSET}) * ${i / (stops.length - 1)})`)
    .join(", ")})`

interface Picked {
  color: Oklch
  /**
   * Where the spectrum's thumbs stand for it, as a color doesn't hold the hue of a
   * grey, or hue and saturation of black. In Display P3 when `wide`, else in sRGB.
   */
  thumbs: Hsva
  /** The chroma asked for, which comes back where lightness and hue allow it again. */
  chroma: number
  wide: boolean
  /** No color yet, so the others are only where the sliders start. */
  empty: boolean
}

const pickedFrom = (color: Oklch | null, wide: boolean, previous?: Hsva): Picked => ({
  color: color ?? START,
  thumbs: oklchToHsva(color ?? START, color ? previous : undefined, wide),
  chroma: (color ?? START).c,
  wide,
  empty: !color,
})

/** What the picker keeps for a cell: its hex as an `oklch()` when `wide`, if it was given as a hex. */
const cellColor = (cell: PaletteCell, wide: boolean) => (wide ? parseColor(cell.code)! : cell.color)

/** What a color is called. An app's own name goes before the Lapis one. */
function describe(color: Oklch, own: ParsedPalette | null, wide: boolean): ShownColor {
  const lapis = findColor(LAPIS_PALETTE, color, wide)
  return { hex: oklchToHex(color), token: lapis?.token, name: (own && findColor(own, color, wide)?.name) ?? lapis?.name }
}

const opacityOf = (hex: string) => (hex.length === 9 ? `${Math.round(parseInt(hex.slice(7), 16) / 2.55)}%` : "")

/** `shown`, then whatever of the name, hex and opacity it doesn't have. `about` is for a hex that isn't quite the color. */
function spokenText({ hex, name }: ShownColor, about: boolean, shown = "") {
  const opaque = hex.slice(0, 7)
  const opacity = opacityOf(hex)
  const has = (part: string) => shown.toLowerCase().includes(part.toLowerCase())
  return [
    shown,
    name && !has(name) && name,
    !has(opaque) && (about ? `about ${opaque}` : opaque),
    opacity && !has(opacity) && `${opacity} opacity`,
  ]
    .filter(Boolean)
    .join(", ")
}

/**
 * What a screen reader says for each cell, a line each. As one string, it is the
 * same when `nameOf` is a new function that says the same.
 */
function cellLabels(rows: PaletteCell[][], wide: boolean, nameOf?: (color: ShownColor) => string) {
  return rows
    .flat()
    .map((cell) => {
      const info = { ...describe(cellColor(cell, wide), null, wide), name: cell.name }
      return spokenText(info, wide && isVivid(cell.color), nameOf?.(info)).replace(/\s+/g, " ")
    })
    .join("\n")
}

const warned = new Set<string>()
/** Once per page, however many pickers have the same mistake. */
function warnOnce(message: string) {
  if (warned.has(message)) return
  warned.add(message)
  console.warn(`Lapis ColorPicker: ${message}`)
}

/** What is likely a mistake in an app's own palette. */
function checkPalette({ rows, invalid }: ParsedPalette, format: ColorFormat) {
  for (const { name, color } of invalid) warnOnce(`the palette color "${name}" is left out, as "${color}" is not a color.`)
  const names = new Set<string>()
  const byHex = new Map<string, PaletteCell>()
  const vivid: string[] = []
  for (const cell of rows.flat()) {
    if (names.has(cell.name)) warnOnce(`two palette colors are named "${cell.name}". People who can't see them can't tell them apart.`)
    names.add(cell.name)
    if (format === "oklch") continue
    if (isVivid(cell.color)) vivid.push(`"${cell.name}"`)
    const same = byHex.get(cell.hex)
    if (same) warnOnce(`the palette colors "${same.name}" and "${cell.name}" are both ${cell.hex}, so only the first is shown as selected.`)
    else byHex.set(cell.hex, cell)
  }
  if (vivid.length > 0)
    warnOnce(`the palette has colors outside sRGB (${vivid.join(", ")}), which "${format}" can only come near. Use format="oklch" to keep them.`)
}

const subscribeToNothing = () => () => {}
/** `false` on the server and while hydrating. */
const useEyeDropperSupport = () =>
  React.useSyncExternalStore(
    subscribeToNothing,
    () => typeof window.EyeDropper === "function",
    () => false
  )

type ChannelName = keyof typeof CHANNELS
type Change = (patch: Partial<Record<ChannelName, number>>, commit?: boolean) => void

interface PanelProps {
  picked: Picked
  onChange: Change
  /** Ends a drag. */
  onCommit: () => void
}

/** What a color looks like, over a checkerboard when it isn't opaque. A slash for no color. */
function Swatch({ color, opaque }: { color: string; opaque: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-slot="color-picker-swatch"
      className={cn(
        "block aspect-square h-full shrink-0 rounded-[calc((var(--radius)-3px)*var(--radius-scale))] inset-ring inset-ring-foreground/45",
        color
          ? "[background:var(--paint)] forced-color-adjust-none"
          : "bg-[linear-gradient(to_top_right,transparent_calc(50%-0.5px),var(--muted-foreground)_calc(50%-0.5px)_calc(50%+0.5px),transparent_calc(50%+0.5px))]"
      )}
      style={{ "--paint": opaque ? color : `linear-gradient(${color} 0 0), ${CHECKERBOARD}` } as React.CSSProperties}
    />
  )
}

/**
 * A drag or a new opacity renders the picker many times a second, and this is
 * most of it. So it takes only what stays the same meanwhile.
 */
const Palette = React.memo(function Palette({
  rows,
  selected,
  labels,
  wide,
  onPick,
}: {
  rows: PaletteCell[][]
  /** The index of the selected cell, or -1. */
  selected: number
  /** One per cell, with a line break between them. */
  labels: string
  wide: boolean
  onPick: (cell: PaletteCell) => void
}) {
  const grid = React.useRef<HTMLDivElement>(null)
  // The focused cell is the tab stop while focus is in the grid, the selected one after.
  const [focused, setFocused] = React.useState<number | null>(null)
  const tabStop = focused ?? Math.max(0, selected)
  const names = labels.split("\n")

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.shiftKey) return
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl"
    const whole = event.ctrlKey || event.metaKey
    const line = rows.findIndex((row) => row.at(-1)!.index >= tabStop)
    const row = rows[line]!
    const column = tabStop - row[0]!.index
    const right = row[column + 1]
    const left = row[column - 1]
    // Straight up or down, past the rows too short to have this column.
    const next = {
      ArrowRight: rtl ? left : right,
      ArrowLeft: rtl ? right : left,
      ArrowDown: rows.slice(line + 1).find((other) => other[column])?.[column],
      ArrowUp: rows.slice(0, line).filter((other) => other[column]).at(-1)?.[column],
      Home: (whole ? rows[0]! : row)[0],
      End: (whole ? rows.at(-1)! : row).at(-1),
    }
    if (!(event.key in next)) return
    event.preventDefault()
    const cell = next[event.key as keyof typeof next]
    if (cell) grid.current?.querySelectorAll<HTMLElement>("[role=gridcell]")[cell.index]?.focus()
  }

  return (
    <div
      ref={grid}
      role="grid"
      aria-label="Palette"
      data-slot="color-picker-palette"
      className="flex flex-col gap-px"
      onKeyDown={onKeyDown}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(null)
      }}
    >
      {rows.map((cells) => (
        <div key={cells[0]!.index} role="row" className="grid grid-cols-9 gap-px">
          {cells.map((cell) => (
            <button
              key={cell.index}
              type="button"
              role="gridcell"
              aria-label={names[cell.index]}
              aria-selected={cell.index === selected}
              tabIndex={cell.index === tabStop ? 0 : -1}
              data-slot="color-picker-cell"
              className="relative h-6 rounded-xs outline-none focus-visible:z-10 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover"
              onFocus={() => setFocused(cell.index)}
              onClick={() => onPick(cell)}
            >
              <span
                className={cn(
                  "flex size-full items-center justify-center rounded-[inherit] [background:var(--paint)] inset-ring inset-ring-foreground/20 forced-color-adjust-none",
                  contrastColor(cell.hex) === "#ffffff" ? "text-white" : "text-black"
                )}
                style={{ "--paint": wide ? cell.code : cell.hex } as React.CSSProperties}
              >
                {cell.index === selected && <CheckIcon className="size-4" strokeWidth={3} />}
              </span>
            </button>
          ))}
        </div>
      ))}
    </div>
  )
})

function GradientSlider({
  value,
  max,
  step,
  background,
  thumbColor,
  valueText,
  onValueChange,
  onCommit,
  ...props
}: {
  value: number
  max: number
  step: number
  background: string
  thumbColor: string
  valueText: (value: number) => string
  onValueChange: (value: number) => void
  onCommit: () => void
  "aria-label"?: string
  "aria-labelledby"?: string
}) {
  return (
    <SliderPrimitive.Root
      data-slot="color-picker-slider"
      className="w-full"
      value={value}
      max={max}
      step={step}
      largeStep={10 * step}
      thumbAlignment="edge"
      onValueChange={(next) => onValueChange(next as number)}
      onValueCommitted={onCommit}
      {...props}
    >
      <SliderPrimitive.Control className="relative flex h-6 w-full touch-none items-center select-none">
        <SliderPrimitive.Track
          data-slot="color-picker-track"
          // The thumb mirrors in right-to-left, so the gradient does as well.
          className="h-3 w-full rounded-full inset-ring inset-ring-foreground/20 [background:var(--paint)] forced-color-adjust-none rtl:-scale-x-100"
          style={{ "--paint": background } as React.CSSProperties}
        />
        <SliderPrimitive.Thumb
          data-slot="color-picker-thumb"
          aria-label={props["aria-label"]}
          getAriaValueText={(_, next) => valueText(next)}
          className={cn(
            THUMB,
            FORCED_FOCUS,
            "after:absolute after:-inset-1 has-focus-visible:ring-3 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-popover"
          )}
          style={{ "--paint": thumbColor } as React.CSSProperties}
        />
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

const PERCENT = { max: 100, unit: "percent", step: 1 }
const DEGREES = { max: 360, unit: "degrees", step: 1 }
/** One axis of the color, to drag or to type: those of the spectrum, those of `oklch()`, and opacity. */
const CHANNELS = {
  h: { label: "Hue", ...DEGREES },
  s: { label: "Saturation", ...PERCENT },
  v: { label: "Brightness", ...PERCENT },
  lightness: { label: "Lightness", ...PERCENT },
  chroma: { label: "Chroma", max: MAX_CHROMA, unit: `0 to ${MAX_CHROMA}`, step: 0.001 },
  hue: { label: "Hue", ...DEGREES },
  a: { label: "Opacity", ...PERCENT },
}

/** To a step the slider can stand on. */
function toStep(channel: ChannelName, value: number) {
  const { max, step } = CHANNELS[channel]
  return clamp(Number(value.toFixed(step < 1 ? 3 : 0)), max)
}

/** Where a slider stands. */
function positionOf(channel: ChannelName, { color, thumbs }: Picked) {
  return toStep(channel, { ...thumbs, a: color.a, lightness: color.l * 100, chroma: color.c, hue: color.h }[channel])
}

const isHue = (channel: ChannelName) => channel === "h" || channel === "hue"

function channelText(channel: ChannelName, value: number, { color, wide }: Picked) {
  if (channel !== "chroma") return isHue(channel) ? `${value} degrees` : `${value}%`
  // Why it goes no further, and what is special about it.
  const most = limitChroma({ ...color, c: MAX_CHROMA }).c
  return [value, value > 0 && color.c >= most && "the most for this lightness and hue", wide && isVivid(color) && "outside sRGB"]
    .filter(Boolean)
    .join(", ")
}

/** CSS for a color that the picker works out. */
const paint = (color: Oklch, wide: boolean) => (wide ? oklchText(roundOklch(color)) : oklchToHex(color))
const paintHsv = (color: Omit<Hsva, "a">, wide: boolean) =>
  wide ? paint(hsvaToOklch({ ...color, a: 100 }, true), true) : hsvaToHex({ ...color, a: 100 })

/** Enough colors for a browser, which mixes them its own way, to come out where the picker does. */
const ramp = (steps: number, at: (share: number) => string) => Array.from({ length: steps + 1 }, (_, i) => at(i / steps))

function channelBackground(channel: ChannelName, { color, thumbs, chroma, wide }: Picked) {
  const reached = (patch: Partial<Oklch>) => paint(limitChroma({ ...color, a: 100, c: chroma, ...patch }), true)
  switch (channel) {
    case "h":
      return gradient("to right", wide ? ramp(24, (n) => paintHsv({ h: n * 360, s: 100, v: 100 }, true)) : ["#f00", "#ff0", "#0f0", "#0ff", "#00f", "#f0f", "#f00"])
    case "a":
      return `${gradient("to right", [paint({ ...color, a: 0 }, wide), paint({ ...color, a: 100 }, wide)])}, ${CHECKERBOARD}`
    case "lightness":
      return gradient("to right", ramp(20, (l) => reached({ l })))
    case "hue":
      return gradient("to right", ramp(24, (n) => reached({ h: n * 360 })))
    case "chroma": {
      // Bare past the most there is, where the thumb doesn't go.
      const { c } = limitChroma({ ...color, c: MAX_CHROMA })
      const end = `calc(${INSET} + (100% - 2 * ${INSET}) * ${c / MAX_CHROMA})`
      return `linear-gradient(to right, ${reached({ c: 0 })} ${INSET}, ${reached({ c })} ${end}, transparent ${end})`
    }
    default:
      return gradient("to right", [paintHsv({ ...thumbs, [channel]: 0 }, false), paintHsv({ ...thumbs, [channel]: 100 }, false)])
  }
}

function ChannelSlider({
  channel,
  picked,
  onChange,
  onCommit,
  ...props
}: PanelProps & { channel: ChannelName; "aria-label"?: string; "aria-labelledby"?: string }) {
  const { max, step } = CHANNELS[channel]
  return (
    <GradientSlider
      value={positionOf(channel, picked)}
      max={max}
      step={step}
      background={channelBackground(channel, picked)}
      thumbColor={channel === "h" ? paintHsv({ h: picked.thumbs.h, s: 100, v: 100 }, picked.wide) : paint({ ...picked.color, a: 100 }, picked.wide)}
      valueText={(value) => channelText(channel, value, picked)}
      onValueChange={(value) => onChange({ [channel]: value })}
      onCommit={onCommit}
      {...props}
    />
  )
}

/** A labelled slider with a number field, which needs no dragging. */
function Channel({ channel, ...props }: PanelProps & { channel: ChannelName }) {
  const { picked, onChange, onCommit } = props
  const { label, max, unit, step } = CHANNELS[channel]
  const labelId = React.useId()
  // What is typed, while it can still be out of range or empty.
  const [draft, setDraft] = React.useState<string | null>(null)
  const value = positionOf(channel, picked)
  const finish = () => {
    setDraft(null)
    onCommit()
  }
  return (
    <div data-slot="color-picker-channel" className="flex flex-col gap-1">
      <span id={labelId} className="text-sm leading-snug font-medium">
        {label}
      </span>
      <div className="flex items-center gap-3">
        <ChannelSlider channel={channel} aria-labelledby={labelId} {...props} />
        <Input
          type="number"
          inputMode={step < 1 ? "decimal" : "numeric"}
          min={0}
          max={max}
          step={step}
          aria-label={`${label}, ${unit}`}
          value={draft ?? value}
          onChange={(event) => {
            const text = event.target.value
            setDraft(text)
            if (text) onChange({ [channel]: toStep(channel, Number(text)) })
          }}
          onBlur={finish}
          onKeyDown={(event) => {
            const steps = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key]
            if (event.key === "Enter") finish()
            else if (steps) {
              event.preventDefault()
              setDraft(null)
              onChange({ [channel]: toStep(channel, value + step * (event.shiftKey ? 10 * Math.sign(steps) : steps)) }, true)
            }
          }}
          className={cn(
            "h-8 shrink-0 [appearance:textfield] px-2 text-right tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
            // Chroma has three decimals, and the others line up with it.
            picked.wide ? "w-17 md:w-16" : "w-14"
          )}
        />
      </div>
    </div>
  )
}

/** The edge of sRGB in the Display P3 spectrum, with black around white to stand out on any color. */
function SrgbEdge({ hue }: { hue: number }) {
  const points = React.useMemo(() => srgbEdge(hue), [hue])
  // The label is beside the lowest part, where the area is black.
  const s = Math.min(...points.slice(-3).map(([x]) => x))
  // Goes on past the thumb's reach, to the sides.
  const path = `M-20 0${points.map(([x, v]) => `L${x.toFixed(1)} ${(100 - v).toFixed(1)}`).join("")}V120`
  return (
    <span aria-hidden="true" data-slot="color-picker-srgb-edge" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        fill="none"
        className="absolute top-2.25 left-2.25 size-[calc(100%-1.125rem)] overflow-visible"
      >
        <path d={path} vectorEffect="non-scaling-stroke" strokeWidth={3} className="stroke-black" />
        <path d={path} vectorEffect="non-scaling-stroke" strokeWidth={1} className="stroke-white" />
      </svg>
      <span
        className="absolute right-(--x) bottom-0.5 text-xs text-white"
        style={{ "--x": `calc(${INSET} + (100% - 2 * ${INSET}) * ${1 - s / 100} + 0.375rem)` } as React.CSSProperties}
      >
        sRGB
      </span>
    </span>
  )
}

/** Saturation by brightness, for one hue. */
function Spectrum({ srgbLine, ...props }: PanelProps & { srgbLine: boolean }) {
  const { picked, onChange, onCommit } = props
  const { thumbs, wide } = picked
  const { h: hue } = thumbs
  const showEdge = wide && srgbLine
  const edgeId = React.useId()
  const area = React.useRef<HTMLDivElement>(null)
  const thumb = React.useRef<HTMLSpanElement>(null)
  const inputs = { s: React.useRef<HTMLInputElement>(null), v: React.useRef<HTMLInputElement>(null) }
  // The last axis used holds the area's only tab stop.
  const [axis, setAxis] = React.useState<"s" | "v">("s")
  const dragging = React.useRef(false)

  const move = (event: React.PointerEvent) => {
    const { left, top, width, height } = area.current!.getBoundingClientRect()
    const inset = thumb.current!.offsetWidth / 2
    onChange({
      s: clamp(((event.clientX - left - inset) / (width - 2 * inset)) * 100),
      v: clamp(100 - ((event.clientY - top - inset) / (height - 2 * inset)) * 100),
    })
  }
  const endDrag = () => {
    if (!dragging.current) return
    dragging.current = false
    onCommit()
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const step = event.shiftKey ? 10 : 1
    const s = Math.round(thumbs.s)
    const v = Math.round(thumbs.v)
    // Left and right are physical: the area doesn't mirror in right-to-left.
    const patch: Partial<Record<"s" | "v", number>> | undefined = {
      ArrowLeft: { s: s - step },
      ArrowRight: { s: s + step },
      ArrowDown: { v: v - step },
      ArrowUp: { v: v + step },
      PageDown: { v: v - 10 },
      PageUp: { v: v + 10 },
      Home: { s: 0 },
      End: { s: 100 },
    }[event.key]
    if (!patch) return
    event.preventDefault()
    const next = patch.s === undefined ? "v" : "s"
    inputs[next].current?.focus()
    onChange({ [next]: clamp(patch[next]!) }, true)
  }

  const position = (percent: number) => `calc(${INSET} + (100% - 2 * ${INSET}) * ${percent / 100})`
  return (
    <div className={cn(PANEL, "gap-3")}>
      <div
        ref={area}
        role="group"
        aria-label="Saturation and brightness"
        aria-describedby={showEdge ? edgeId : undefined}
        data-slot="color-picker-area"
        className={cn(
          "relative min-h-24 flex-1 touch-none rounded-md [background:var(--paint)] inset-ring inset-ring-foreground/20 forced-color-adjust-none select-none has-focus-visible:ring-3 has-focus-visible:ring-ring/75",
          FORCED_FOCUS
        )}
        style={
          {
            // Picked colors and gradients are data, not utilities.
            "--paint": `${gradient("to top", ["#000", "transparent"])}, ${gradient("to right", ramp(wide ? 10 : 1, (n) => paintHsv({ h: hue, s: n * 100, v: 100 }, wide)))}`,
          } as React.CSSProperties
        }
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          // Keeps the browser from moving focus off the input again.
          event.preventDefault()
          inputs[axis].current?.focus({ preventScroll: true })
          event.currentTarget.setPointerCapture(event.pointerId)
          dragging.current = true
          move(event)
        }}
        onPointerMove={(event) => dragging.current && move(event)}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      >
        {showEdge && <SrgbEdge hue={hue} />}
        {(["s", "v"] as const).map((key) => (
          <input
            key={key}
            ref={inputs[key]}
            type="range"
            min={0}
            max={100}
            value={Math.round(thumbs[key])}
            tabIndex={key === axis ? 0 : -1}
            aria-label={CHANNELS[key].label}
            aria-orientation={key === "v" ? "vertical" : "horizontal"}
            aria-valuetext={`Saturation ${Math.round(thumbs.s)}%, brightness ${Math.round(thumbs.v)}%${showEdge && isVivid(picked.color) ? ", outside sRGB" : ""}`}
            className="pointer-events-none absolute inset-0 size-full opacity-0"
            onFocus={() => setAxis(key)}
            // The keys are handled above, so this is a screen reader's own increment.
            onChange={(event) => onChange({ [key]: event.target.valueAsNumber }, true)}
          />
        ))}
        <span
          ref={thumb}
          aria-hidden="true"
          data-slot="color-picker-thumb"
          className={cn(
            THUMB,
            "pointer-events-none absolute top-(--y) left-(--x) -translate-x-1/2 -translate-y-1/2"
          )}
          style={
            {
              "--paint": paint({ ...picked.color, a: 100 }, wide),
              "--x": position(thumbs.s),
              "--y": position(100 - thumbs.v),
            } as React.CSSProperties
          }
        />
      </div>
      {showEdge && (
        <span id={edgeId} hidden>
          The line is the edge of sRGB. Colors past it only show fully on a wide-gamut screen.
        </span>
      )}
      <ChannelSlider channel="h" aria-label="Hue" {...props} />
    </div>
  )
}

interface ColorDetails {
  /** Its Lapis token, such as `blue-700`, if it has one. */
  token?: string
  /** Its name in `palette`, else a plain Lapis one such as "Dark blue", if it has one. */
  name?: string
}

interface ShownColor extends ColorDetails {
  /** Six digits, or eight below full opacity. The nearest one for a color outside sRGB. */
  hex: string
}

/** Any string passes, as it may come from a database. A literal, or typed state, has to be in the picker's format. */
type ColorInput<F extends ColorFormat, V extends string> = string extends V ? V : V extends ColorValue<F> ? V : ColorValue<F>

interface ColorPickerProps<F extends ColorFormat = "hex", V extends string = string>
  extends Omit<React.ComponentProps<"div">, "children" | "defaultValue" | "onChange" | "role"> {
  /** A color such as `#205cfc`, or `""` for none. Set it in `onValueChange`, or use `defaultValue`. */
  value?: ColorInput<F, V>
  defaultValue?: ColorInput<F, V>
  /**
   * What the picker returns and submits. `"oklch"` also reaches the colors of
   * Display P3, and is never rounded to a hex. The others are sRGB.
   */
  format?: F
  /** Every change, including all through a drag. */
  onValueChange?: (value: ColorValue<F>, details: ColorDetails) => void
  /** Once per finished change: the end of a drag, a key press, a pick, a typed code on blur or Enter. */
  onValueCommitted?: (value: ColorValue<F>, details: ColorDetails) => void
  /**
   * Shows the color as text beside the square, and changes nothing else. A color
   * without a name or token shows its code. A function returns the text, such as
   * a name of your own.
   */
  showValue?: "name" | "token" | ColorFormat | ((color: ShownColor) => string)
  /** The colors to offer instead of the Lapis palette, nine to a row. A list of lists sets the rows. */
  palette?: PaletteInput
  /** Adds an input to type or paste a hex, `rgb()`, `hsl()` or `oklch()`. */
  codeInput?: boolean
  /** Adds a button to pick from the screen, in browsers that can. */
  eyeDropper?: boolean
  /** Adds a tab with a saturation and brightness area and a hue slider. */
  spectrum?: boolean
  /** Marks where sRGB ends in the spectrum of `format="oklch"`. The other formats end there anyway. */
  srgbLine?: boolean
  /** Adds a tab with a slider and a number field for hue, saturation and brightness, or for the parts of `oklch()`. */
  sliders?: boolean
  /** Adds opacity, which the value holds below 100%. */
  alpha?: boolean
  /** Submits the color in a form. */
  name?: string
  disabled?: boolean
  required?: boolean
}

interface ContentProps
  extends PanelProps,
    Required<Pick<ColorPickerProps, "codeInput" | "eyeDropper" | "spectrum" | "srgbLine" | "sliders" | "alpha">> {
  palette: ParsedPalette
  showValue: ColorPickerProps["showValue"]
  codeFormat: ColorFormat
  code: string
  /** The code is the nearest to the color there is in its format. */
  approximate: boolean
  tab: string
  onTabChange: (tab: string) => void
  onPick: (cell: PaletteCell) => void
  /** Returns what to announce. */
  onPickFromScreen: (hex: string) => string
  /** What is typed in the code input, until it is finished. */
  draft: string | null
  /** It is finished, and not a color. */
  invalid: boolean
  onType: (text: string) => void
  onStopTyping: () => void
  onFinishTyping: () => void
}

/** What is in the popover. Only there while it is open, so a closed picker does none of this. */
function Content({
  palette,
  showValue,
  codeFormat,
  code,
  approximate,
  codeInput,
  eyeDropper,
  spectrum,
  srgbLine,
  sliders,
  alpha,
  tab,
  onTabChange,
  onPick,
  onPickFromScreen,
  draft,
  invalid,
  onType,
  onStopTyping,
  onFinishTyping,
  picked,
  onChange,
  onCommit,
}: ContentProps) {
  const { color, wide, empty } = picked
  const panelProps: PanelProps = { picked, onChange, onCommit }
  const baseId = React.useId()
  const errorId = `${baseId}-error`
  const approximateId = `${baseId}-approximate`
  const canPickFromScreen = useEyeDropperSupport() && eyeDropper
  const [status, setStatus] = React.useState("")

  const { rows } = palette
  // An app's own names are said as well, but not a format or token.
  const nameOf = typeof showValue === "function" ? showValue : undefined
  const labels = React.useMemo(() => cellLabels(rows, wide, nameOf), [rows, wide, nameOf])
  const selected = empty ? undefined : findColor(palette, color, wide)
  const grid = <Palette rows={rows} selected={selected?.index ?? -1} labels={labels} wide={wide} onPick={onPick} />

  const pickFromScreen = async () => {
    // Empty first, so that picking the same color twice is announced twice.
    setStatus("")
    let hex: string
    try {
      hex = (await new window.EyeDropper!().open()).sRGBHex
    } catch {
      return // Cancelled.
    }
    setStatus(onPickFromScreen(hex))
  }

  const panels = [
    rows.length > 0 && { value: "palette", label: "Palette", panel: <div className={PANEL}>{grid}</div> },
    spectrum && { value: "spectrum", label: "Spectrum", panel: <Spectrum srgbLine={srgbLine} {...panelProps} /> },
    sliders && {
      value: "sliders",
      label: "Sliders",
      panel: (
        <div className={cn(PANEL, "gap-4")}>
          {(wide ? (["lightness", "chroma", "hue"] as const) : (["h", "s", "v"] as const)).map((channel) => (
            <Channel key={channel} channel={channel} {...panelProps} />
          ))}
        </div>
      ),
    },
  ].filter((panel) => !!panel)

  return (
    <>
      {panels.length > 1 ? (
        <Tabs value={panels.some((panel) => panel.value === tab) ? tab : panels[0]!.value} onValueChange={onTabChange}>
          <TabsList className="w-full">
            {panels.map((panel) => (
              <TabsTrigger key={panel.value} value={panel.value}>
                {panel.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {panels.map((panel) => (
            // No tab stop of its own: each has controls to land on.
            <TabsContent key={panel.value} value={panel.value} tabIndex={-1}>
              {panel.panel}
            </TabsContent>
          ))}
        </Tabs>
      ) : rows.length > 0 ? (
        // As tall as it is: there is no other panel to match.
        grid
      ) : (
        panels[0]?.panel
      )}
      {alpha && <Channel channel="a" {...panelProps} />}
      {codeInput && (
        <div className="flex flex-col gap-2">
          <InputGroup>
            {approximate && draft === null && (
              <InputGroupAddon>
                <InputGroupText aria-hidden="true">≈</InputGroupText>
                <span id={approximateId} hidden>
                  About. The color is outside sRGB.
                </span>
              </InputGroupAddon>
            )}
            <InputGroupInput
              aria-label="Color code"
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? errorId : approximate && draft === null ? approximateId : undefined}
              placeholder={codeFormat === "hex" ? (alpha ? "#rrggbbaa" : "#rrggbb") : formatColor(EXAMPLE, codeFormat)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              // The other formats are long.
              className={cn("font-mono", codeFormat === "hex" ? "placeholder:font-sans" : "text-xs md:text-xs")}
              value={draft ?? code}
              onChange={(event) => onType(event.target.value)}
              onBlur={onFinishTyping}
              onKeyDown={(event) => {
                if (event.key === "Enter") onFinishTyping()
                if (event.key === "Escape" && draft !== null && draft !== code) {
                  // Only undoes the typing, and leaves the popover open.
                  event.preventDefault()
                  event.stopPropagation()
                  onStopTyping()
                }
              }}
            />
            {canPickFromScreen && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  aria-label="Pick a color from the screen"
                  data-slot="color-picker-eyedropper"
                  onClick={pickFromScreen}
                >
                  <PipetteIcon />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
          {invalid && (
            <p id={errorId} role="alert" data-slot="color-picker-error" className="text-sm text-destructive">
              Enter a color code, like {formatColor(EXAMPLE, codeFormat)}
            </p>
          )}
        </div>
      )}
      {!codeInput && canPickFromScreen && (
        <Button variant="outline" data-slot="color-picker-eyedropper" onClick={pickFromScreen}>
          <PipetteIcon data-icon="inline-start" />
          Pick from screen
        </Button>
      )}
      {canPickFromScreen && (
        <span role="status" className="sr-only">
          {status}
        </span>
      )}
    </>
  )
}

function ColorPicker<F extends ColorFormat = "hex", V extends string = ColorValue<F>>({
  value: givenValue,
  defaultValue,
  format = "hex" as F,
  onValueChange,
  onValueCommitted,
  showValue,
  palette: customPalette,
  codeInput = false,
  eyeDropper = false,
  spectrum = false,
  srgbLine = false,
  sliders = false,
  alpha = false,
  id,
  name,
  disabled: disabledProp = false,
  required = false,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  "aria-describedby": ariaDescribedby,
  "aria-invalid": ariaInvalid,
  ...props
}: ColorPickerProps<F, V>) {
  const fieldSetDisabled = useFieldSetDisabled()
  const disabled = fieldSetDisabled || disabledProp
  const baseId = React.useId()

  const value: string | undefined = givenValue
  const wide = format === "oklch"
  const read = (text: string) => {
    const color = wide ? readColor(text) : parseColor(text)
    return color && (alpha ? color : { ...color, a: 100 })
  }
  // The color is only cut down to its format on its way out.
  const write = (from: Oklch | null) => {
    if (!from) return ""
    const opaque = alpha ? from : { ...from, a: 100 }
    return (wide ? oklchText(opaque) : formatColor(oklchToHex(opaque), format)) as ColorValue<F>
  }

  const [picked, setPicked] = React.useState(() => pickedFrom(read(value ?? defaultValue ?? ""), wide))
  const { thumbs, empty } = picked
  const color = alpha ? picked.color : { ...picked.color, a: 100 }
  const current = write(empty ? null : color)
  // What is typed in the code input, until it is finished.
  const [draft, setDraft] = React.useState<string | null>(null)
  const [showError, setShowError] = React.useState(false)
  const stopTyping = () => {
    setDraft(null)
    setShowError(false)
  }
  // A controlled value that isn't what this shows comes from outside.
  const outside = value === undefined || value === current ? null : read(value)
  if (value !== undefined && value !== current && write(outside) !== current) {
    setPicked(pickedFrom(outside, wide, picked.wide === wide ? thumbs : undefined))
    stopTyping()
  } else if (picked.wide !== wide) {
    setPicked(pickedFrom(empty ? null : wide ? roundOklch(color, 1) : color, wide))
  }

  const own = React.useMemo(() => (customPalette ? parsePalette(customPalette) : null), [customPalette])
  const infoOf = (from: Oklch) => describe(from, own, wide)

  const uncommitted = React.useRef<{ value: ColorValue<F>; details: ColorDetails } | null>(null)
  const commit = () => {
    const change = uncommitted.current
    uncommitted.current = null
    if (change) onValueCommitted?.(change.value, change.details)
  }
  const change = (next: Picked, typed: string | null = null) => {
    setPicked(next)
    setDraft(typed)
    setShowError(false)
    const to = write(next.empty ? null : next.color)
    if (to === current) return
    const { name: colorName, token } = next.empty ? {} : infoOf(next.color)
    uncommitted.current = { value: to, details: { name: colorName, token } }
    onValueChange?.(to, { name: colorName, token })
  }
  const move: Change = (patch, finished) => {
    let next: Picked
    if (patch.a !== undefined) {
      // Opacity alone leaves the color as exact as it was.
      next = { ...picked, color: { ...color, a: patch.a }, thumbs: { ...thumbs, a: patch.a } }
    } else if ("h" in patch || "s" in patch || "v" in patch) {
      const to = { ...thumbs, a: color.a, ...patch }
      const exact = hsvaToOklch(to, wide)
      const rounded = wide ? roundOklch(exact) : exact
      // A grey keeps the hue there was, for the hue slider of `oklch()`.
      next = { ...pickedFrom({ ...rounded, h: rounded.c ? rounded.h : color.h }, wide), thumbs: to }
    } else {
      const { lightness, chroma = picked.chroma, hue = color.h } = patch
      // Lightness and hue go where they are put, and chroma as near as Display P3 lets it.
      const to = limitChroma({ l: lightness === undefined ? color.l : lightness / 100, c: chroma, h: hue, a: color.a })
      next = { ...pickedFrom(to, wide, thumbs), chroma }
    }
    change({ ...next, empty: false })
    if (finished) commit()
  }
  /** Keeps the opacity, which neither the palette nor the screen has. */
  const pick = (next: Oklch) => {
    change(pickedFrom({ ...next, a: color.a }, wide, thumbs))
    commit()
  }
  const pickFromScreen = (hex: string) => {
    const next = read(hex)
    if (!next) return ""
    pick(next)
    const info = infoOf(next)
    return `Picked ${spokenText(info, false, typeof showValue === "function" ? showValue(info) : "")}`
  }
  const [open, setOpen] = React.useState(false)
  if (disabled && open) setOpen(false)
  // With nothing but the palette there, a pick is all there is to do.
  const onlyPalette = !codeInput && !eyeDropper && !spectrum && !sliders && !alpha
  const pickCell = (cell: PaletteCell) => {
    pick(cellColor(cell, wide))
    if (onlyPalette) setOpen(false)
  }
  // Callbacks that stay the same, for the palette and for a pick from the screen that takes a while.
  const latest = React.useRef({ pickCell, pickFromScreen })
  React.useLayoutEffect(() => {
    latest.current = { pickCell, pickFromScreen }
  })
  const onPick = React.useCallback((cell: PaletteCell) => latest.current.pickCell(cell), [])
  const onPickFromScreen = React.useCallback((hex: string) => latest.current.pickFromScreen(hex), [])

  const [tab, setTab] = React.useState("palette")

  // The input shows the same format as the button, and takes any.
  const codeFormat: ColorFormat =
    typeof showValue === "function" || !showValue || showValue === "name" || showValue === "token" ? format : showValue
  const code = !current || codeFormat === format ? current : formatColor(oklchToHex(color), codeFormat)
  /** A hex, or what is made from one, isn't quite this color. */
  const outsideSrgb = wide && !empty && isVivid(color)
  const approximate = outsideSrgb && codeFormat !== "oklch"

  // What was typed, once it is a color this accepts. Three digits only are when finished.
  const typedColor = (text: string) => {
    const typed = wide ? readColor(text) : parseColor(text)
    return typed && (alpha || oklchToHex(typed).length === 7) ? typed : null
  }
  const isUnfinished = () => draft !== null && draft.trim() !== "" && !typedColor(draft)
  const onType = (text: string) => {
    const typed = typedColor(text)
    if (!text.trim()) change(pickedFrom(null, wide), text)
    else if (typed && !/^#?.{3}$/.test(text.trim())) change(pickedFrom(typed, wide, thumbs), text)
    else setDraft(text)
  }
  const finishTyping = () => {
    if (isUnfinished()) return setShowError(true)
    const typed = draft === null ? null : typedColor(draft)
    if (typed) change(pickedFrom(typed, wide, thumbs))
    setDraft(null)
    commit()
  }

  const control = React.useRef<HTMLButtonElement>(null)
  // The trigger's name holds the label and the color, and the popup takes the label's.
  const foundLabels = useLabelIds(control, id)
  const labels = ariaLabelledby ?? (ariaLabel ? undefined : foundLabels)
  // What the button shows, and what a screen reader says for it.
  const info = empty ? null : infoOf(color)
  let shown = ""
  let isCode = false
  if (info && showValue) {
    if (typeof showValue === "function") shown = showValue(info)
    else {
      const called = showValue === "name" || showValue === "token" ? info[showValue] : undefined
      isCode = !called
      shown = called ? [called, opacityOf(info.hex)].filter(Boolean).join(", ") : code
    }
  }
  const text = info ? spokenText(info, outsideSrgb, isCode && approximate ? `about ${shown}` : shown) : "Choose a color"
  const requiredId = `${baseId}-required`
  const textId = `${baseId}-text`

  const onlyEyeDropper = eyeDropper && !codeInput && !spectrum && !sliders
  React.useEffect(() => {
    if (process.env.NODE_ENV !== "production" && onlyEyeDropper) {
      console.warn(
        "Lapis ColorPicker: `eyeDropper` is the only way to a color outside the palette, and some browsers don't have it. Add `codeInput`, `spectrum` or `sliders`."
      )
    }
  }, [onlyEyeDropper])
  const given = value ?? defaultValue
  React.useEffect(() => {
    if (process.env.NODE_ENV === "production" || !given) return
    const parsed = parseColor(given)
    if (!parsed) console.warn(`Lapis ColorPicker: "${given}" is not a color, so it is shown as no color.`)
    else if (parsed.a < 100 && !alpha)
      console.warn(`Lapis ColorPicker: the opacity of "${given}" is ignored. Add \`alpha\` to keep it.`)
  }, [given, alpha])
  React.useEffect(() => {
    if (process.env.NODE_ENV !== "production" && own) checkPalette(own, format)
  }, [own, format])

  return (
    <div
      data-slot="color-picker"
      data-disabled={disabled ? "" : undefined}
      // `flex`, as in a plain block the button sits on a line of text, which adds a gap below it.
      className={cn("relative flex w-fit max-w-full", className)}
      {...props}
    >
      <Popover
        open={open}
        onOpenChange={(next, details) => {
          // Tab leaves the popover from the code input, its last control. Say what
          // is wrong there rather than closing it with the typing lost.
          if (!next && details.reason === "focus-out" && isUnfinished()) {
            details.cancel()
            setShowError(true)
            return
          }
          setOpen(next)
          if (next) return
          // Escape can close it in the middle of a drag.
          commit()
          // The code input goes with it, and so does what is unfinished there.
          stopTyping()
        }}
      >
        <PopoverTrigger
          ref={control}
          id={id}
          disabled={disabled}
          aria-label={ariaLabel && `${ariaLabel} ${text}`}
          aria-labelledby={labels && `${labels} ${textId}`}
          aria-describedby={[ariaDescribedby, required && requiredId].filter(Boolean).join(" ") || undefined}
          aria-invalid={ariaInvalid}
          data-slot="color-picker-trigger"
          render={<Button variant="outline" size={showValue ? "default" : "icon"} />}
          // The border is what sets it apart from the page, whatever the color.
          className={cn("relative border-input p-0.5 focus-visible:outline-hidden", showValue && "max-w-full pr-3 font-normal")}
        >
          <Swatch color={current} opaque={!opacityOf(info?.hex ?? "")} />
          {showValue && (!current || shown) && (
            <span aria-hidden="true" className={cn("truncate", !current ? "text-muted-foreground" : isCode && "font-mono")}>
              {!current ? "Choose a color" : isCode && approximate ? `≈ ${shown}` : shown}
            </span>
          )}
          <span id={textId} className="sr-only">
            {text}
          </span>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          aria-label={labels ? undefined : (ariaLabel ?? "Choose color")}
          {...(labels && { "aria-labelledby": labels })}
          className="max-w-(--available-width)"
        >
          <Content
            picked={{ ...picked, color }}
            onChange={move}
            onCommit={commit}
            palette={own ?? LAPIS_PALETTE}
            showValue={showValue}
            codeFormat={codeFormat}
            code={code}
            approximate={approximate}
            codeInput={codeInput}
            eyeDropper={eyeDropper}
            spectrum={spectrum}
            srgbLine={srgbLine}
            sliders={sliders}
            alpha={alpha}
            tab={tab}
            onTabChange={setTab}
            onPick={onPick}
            onPickFromScreen={onPickFromScreen}
            draft={draft}
            invalid={showError && isUnfinished()}
            onType={onType}
            onStopTyping={stopTyping}
            onFinishTyping={finishTyping}
          />
        </PopoverContent>
      </Popover>
      {required && (
        <span id={requiredId} hidden>
          Required
        </span>
      )}
      {(name || required) && (
        <input
          aria-hidden="true"
          tabIndex={-1}
          name={name}
          value={current}
          disabled={disabled}
          // Stands in for the button, which can't be required.
          {...(required
            ? { required, className: "sr-only bottom-0", onFocus: () => control.current?.focus() }
            : { type: "hidden" })}
          onChange={() => {}}
        />
      )}
    </div>
  )
}

export { ColorPicker }
export type { ColorDetails, ColorFormat, ColorPickerProps, ColorValue, PaletteColor, ShownColor }
