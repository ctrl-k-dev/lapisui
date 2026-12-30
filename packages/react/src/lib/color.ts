/**
 * What the picker keeps a color as. It holds more than sRGB does, so nothing is
 * lost until a color is written out. Lightness is 0 to 1, hue in degrees,
 * opacity in percent.
 */
interface Oklch {
  l: number
  c: number
  h: number
  a: number
}

/** Where the sliders stand. Hue in degrees (0 to 360); saturation, brightness and opacity in percent. */
interface Hsva {
  h: number
  s: number
  v: number
  a: number
}

const byte = (n: number) => Math.round(n).toString(16).padStart(2, "0")
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/**
 * Lowercase hex with a `#` from text with three, six or eight digits, with or
 * without one. An opaque eight-digit hex comes back as six. `null` for anything else.
 */
function parseHex(text: string): string | null {
  const digits = /^#?([\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.exec(text.trim())?.[1]?.toLowerCase()
  if (!digits) return null
  if (digits.length === 3) return `#${digits.replace(/./g, "$&$&")}`
  return `#${digits.replace(/^(.{6})ff$/, "$1")}`
}

type Triple = [number, number, number]

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n))
const toLinear = (n: number) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
const fromLinear = (n: number) => (n <= 0.0031308 ? 12.92 * n : 1.055 * n ** (1 / 2.4) - 0.055)

const multiply = (rows: Triple[], [x, y, z]: Triple) => rows.map(([a, b, c]) => a * x + b * y + c * z) as Triple
/** Between linear sRGB and linear Display P3, which has the same white and curve. */
const TO_P3: Triple[] = [
  [0.8224619687, 0.1775380313, 0],
  [0.0331941989, 0.9668058011, 0],
  [0.0170826307, 0.0723974407, 0.9105199286],
]
const FROM_P3: Triple[] = [
  [1.2249401763, -0.2249401763, 0],
  [-0.0420569547, 1.0420569547, 0],
  [-0.0196375546, -0.0786360456, 1.0982736002],
]

/** Channels from 0 to 1, of Display P3 when `wide`, else of sRGB. */
function rgbToOklch(rgb: Triple, alpha = 100, wide = false): Oklch {
  const linear = rgb.map(toLinear) as Triple
  const [r, g, b] = wide ? multiply(FROM_P3, linear) : linear
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const chroma = Math.hypot(x, y)
  // A grey comes out with a trace of chroma, whose hue means nothing.
  const grey = chroma < 1e-4
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: grey ? 0 : chroma,
    h: grey ? 0 : ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
    a: alpha,
  }
}

/** Outside 0 to 1 where sRGB, or Display P3 when `wide`, doesn't reach. */
function oklchToChannels({ l: lightness, c, h }: Omit<Oklch, "a">, wide = false): Triple {
  const angle = (h * Math.PI) / 180
  const [a, b] = [c * Math.cos(angle), c * Math.sin(angle)]
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear: Triple = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  return (wide ? multiply(TO_P3, linear) : linear).map(fromLinear) as Triple
}

/** Each channel clipped, which is what a browser shows for `oklch()` on an sRGB screen. */
const oklchToRgb = (color: Oklch, wide = false) => oklchToChannels(color, wide).map((n) => clamp(n, 1)) as Triple

const within = (rgb: Triple, slack: number) => rgb.every((n) => n >= -slack && n <= 1 + slack)
/** Whether a hex can't show it, by more than the rounding of one. */
const isVivid = (color: Oklch) => !within(oklchToChannels(color), 0.5 / 255)

/** The highest number up to `max` that is `ok`, where all below it are too. */
function highest(max: number, ok: (n: number) => boolean) {
  if (ok(max)) return max
  let low = 0
  let high = max
  for (let i = 0; i < 16; i++) {
    const middle = (low + high) / 2
    if (ok(middle)) low = middle
    else high = middle
  }
  return low
}

/** The most chroma any Display P3 color has, at a green, rounded up. */
const MAX_CHROMA = 0.37

/** `color` with no more chroma than Display P3 has for its lightness and hue, which stay. */
function limitChroma(color: Oklch): Oklch {
  // Rounded down, so that it is still inside once written.
  const most = color.l > 0 ? highest(MAX_CHROMA, (c) => within(oklchToChannels({ ...color, c }, true), 1e-5)) : 0
  return { ...color, c: Math.min(color.c, Math.floor(most * 1e4) / 1e4) }
}

/**
 * Where sRGB ends in the Display P3 spectrum of a hue, from the top down:
 * `[saturation, brightness]` in percent. It turns near the top, and most of the points are there.
 */
function srgbEdge(h: number): [number, number][] {
  return Array.from({ length: 41 }, (_, i) => {
    const v = 100 - 99 * (i / 40) ** 2
    return [highest(100, (s) => within(oklchToChannels(hsvaToOklch({ h, s, v, a: 100 }, true)), 1e-5)), v]
  })
}

/**
 * For a color that the picker made, which is finer than any screen, and still
 * short to read. `spare` digits more bring every hex back.
 */
function roundOklch({ l, c, h, a }: Oklch, spare = 0): Oklch {
  const round = (n: number, digits: number) => Number(n.toFixed(digits))
  return { l: round(l, 4), c: round(c, 4 + spare), h: round(h, 1 + spare), a: round(a, 1) }
}

/** Six digits, or eight below full opacity. The trace added keeps an exact half rounding up after a conversion. */
function rgbToHex(rgb: Triple, alpha: number): string {
  const [r, g, b, a] = [...rgb, alpha / 100].map((n) => byte(255 * n + 1e-3))
  return `#${r}${g}${b}${a === "ff" ? "" : a}`
}

const oklchToHex = (color: Oklch) => rgbToHex(oklchToRgb(color), color.a)

/** What sRGB doesn't hold (the hue of a grey, the saturation of black) comes from `previous`. */
function rgbToHsva([r, g, b]: Triple, alpha: number, previous?: Hsva): Hsva {
  const max = Math.max(r, g, b)
  const delta = max - Math.min(r, g, b)
  // Far below one step of a channel, a difference is only rounding.
  const grey = delta < 1e-4
  const black = max < 1e-4
  let h = previous?.h ?? 0
  if (!grey) h = 60 * (max === r ? ((g - b) / delta + 6) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4)
  return { h, s: black ? (previous?.s ?? 0) : grey ? 0 : (delta / max) * 100, v: black ? 0 : max * 100, a: alpha }
}

/** In Display P3 when `wide`, else in sRGB. */
const oklchToHsva = (color: Oklch, previous?: Hsva, wide = false) => rgbToHsva(oklchToRgb(color, wide), color.a, previous)

const hsvToRgb = ({ h, s, v }: Omit<Hsva, "a">) =>
  [5, 3, 1].map((n) => {
    const k = (n + h / 60) % 6
    return (v / 100) * (1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1)))
  }) as Triple

const hsvaToOklch = (color: Hsva, wide = false) => rgbToOklch(hsvToRgb(color), color.a, wide)
const hsvaToHex = (color: Hsva) => rgbToHex(hsvToRgb(color), color.a)

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map((c) => toLinear(c / 255)) as Triple
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio of two opaque colors. */
function contrastRatio(a: string, b: string) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

/** Black or white, whichever contrasts more with `hex`. */
function contrastColor(hex: string) {
  return contrastRatio(hex, "#000000") >= contrastRatio(hex, "#ffffff") ? "#000000" : "#ffffff"
}

interface ColorFormats {
  hex: `#${string}`
  rgb: `rgb(${string})`
  hsl: `hsl(${string})`
  oklch: `oklch(${string})`
}
type ColorFormat = keyof ColorFormats
/** What a picker returns: a color in its format, or `""` for none. */
type ColorValue<F extends ColorFormat = "hex"> = ColorFormats[F] | ""

/**
 * A color from hex, `rgb()`, `hsl()` or `oklch()`, with spaces or commas. `null`
 * for anything else. An `oklch()` outside sRGB is kept as it is.
 */
function parseColor(text: string): Oklch | null {
  const [, format, body] = /^(rgb|hsl|oklch)a?\(([^()]*)\)$/i.exec(text.trim()) ?? []
  if (!format) {
    const hex = parseHex(text)
    if (!hex) return null
    const alpha = hex.length === 9 ? (parseInt(hex.slice(7), 16) / 255) * 100 : 100
    return rgbToOklch(channels(hex).map((n) => n / 255) as Triple, alpha)
  }
  const parts = body!
    .trim()
    .split(/\s*[\s,/]\s*/)
    .map((part) => /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%|deg)?$/i.exec(part))
  if (parts.length < 3 || parts.length > 4 || !parts.every((part) => part && Number.isFinite(Number(part[1])))) return null
  /** A percentage as a share of `whole`, a plain number as it is. */
  const part = (i: number, whole: number) => (parts[i]![2] === "%" ? (Number(parts[i]![1]) / 100) * whole : Number(parts[i]![1]))
  const hue = (i: number) => ((Number(parts[i]![1]) % 360) + 360) % 360
  const alpha = parts[3] ? clamp(part(3, 1), 1) * 100 : 100
  if (/rgb/i.test(format)) return rgbToOklch([0, 1, 2].map((i) => clamp(part(i, 255) / 255, 1)) as Triple, alpha)
  if (/hsl/i.test(format)) {
    const l = clamp(part(2, 100), 100) / 100
    const v = l + (clamp(part(1, 100), 100) / 100) * Math.min(l, 1 - l)
    return hsvaToOklch({ h: hue(0), s: v ? 200 * (1 - l / v) : 0, v: v * 100, a: alpha })
  }
  // No color has a chroma near 1, and one far above it would overflow.
  return { l: clamp(part(0, 1), 1), c: clamp(part(1, 0.4), 1), h: hue(2), a: alpha }
}

/** The hex of any color `parseColor` reads, as near as sRGB gets to it, or `null`. */
function toHex(text: string): string | null {
  const color = parseColor(text)
  return color && oklchToHex(color)
}

/** `color` as CSS, exactly. Digits past the twelfth are only the noise of a calculation. */
function oklchText({ l, c, h, a }: Oklch): ColorFormats["oklch"] {
  const n = (value: number) => String(Number(value.toPrecision(12)))
  return `oklch(${n(l)} ${n(c)} ${n(h % 360)}${a < 100 ? ` / ${n(a)}%` : ""})`
}

/** `hex` as CSS in another format: the shortest that `toHex` reads back as the same color. */
function formatColor(hex: string, format: ColorFormat): string {
  if (format === "hex") return hex
  const oklch = parseColor(hex)!
  const { h, s, v } = oklchToHsva(oklch)
  const l = (v / 100) * (1 - s / 200)
  let text = ""
  for (let digits = 0; digits < 6; digits++) {
    const n = (value: number, more = 0) => String(Number(value.toFixed(digits + more)))
    const parts = {
      rgb: channels(hex).join(" "),
      hsl: `${n(h)} ${n(l > 0 && l < 1 ? ((v / 100 - l) / Math.min(l, 1 - l)) * 100 : 0)}% ${n(l * 100)}%`,
      oklch: `${n(oklch.l, 3)} ${n(oklch.c, 3)} ${n(oklch.h)}`,
    }[format]
    text = `${format}(${parts}${oklch.a < 100 ? ` / ${n(oklch.a)}%` : ""})`
    if (toHex(text) === hex) break
  }
  return text
}

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

/**
 * The Lapis hues, one `oklch()` per shade, exactly as in
 * packages/tokens/tokens/primitive/color.json, which color.test.ts checks.
 */
const PALETTE = Object.entries({
  Neutral: "0.985 0.002 260, 0.967 0.004 260, 0.925 0.006 260, 0.86 0.01 260, 0.72 0.016 260, 0.64 0.016 260, 0.52 0.018 260, 0.44 0.018 260, 0.32 0.016 260, 0.21 0.014 260, 0.14 0.01 260",
  Red: "0.971 0.013 17.38, 0.936 0.032 17.717, 0.885 0.062 18.334, 0.808 0.114 19.571, 0.704 0.191 22.216, 0.637 0.237 25.331, 0.577 0.245 27.325, 0.505 0.213 27.518, 0.444 0.177 26.899, 0.396 0.141 25.723, 0.258 0.092 26.042",
  Orange: "0.98 0.016 73.684, 0.954 0.038 75.164, 0.901 0.076 70.697, 0.837 0.128 66.29, 0.75 0.183 55.934, 0.705 0.213 47.604, 0.646 0.222 41.116, 0.553 0.195 38.402, 0.47 0.157 37.304, 0.408 0.123 38.172, 0.266 0.079 36.259",
  Amber: "0.987 0.022 95.277, 0.962 0.059 95.617, 0.924 0.12 95.746, 0.879 0.169 91.605, 0.828 0.189 84.429, 0.769 0.188 70.08, 0.63 0.153 67, 0.5 0.13 65, 0.44 0.108 64, 0.385 0.09 63, 0.266 0.06 62",
  Green: "0.982 0.018 155.826, 0.962 0.044 156.743, 0.925 0.084 155.995, 0.871 0.15 154.449, 0.792 0.209 151.711, 0.723 0.219 149.579, 0.627 0.194 149.214, 0.527 0.154 150.069, 0.448 0.119 151.328, 0.393 0.095 152.535, 0.266 0.065 152.934",
  Teal: "0.984 0.014 180.72, 0.953 0.051 180.801, 0.91 0.096 180.426, 0.855 0.138 181.071, 0.777 0.152 181.912, 0.704 0.14 182.503, 0.6 0.118 184.704, 0.511 0.096 186.391, 0.437 0.078 188.216, 0.386 0.063 188.416, 0.277 0.046 192.524",
  Blue: "0.97 0.014 264, 0.932 0.032 264, 0.882 0.059 264, 0.809 0.105 264, 0.707 0.165 264, 0.623 0.214 264, 0.546 0.245 264, 0.488 0.243 264, 0.424 0.199 264, 0.379 0.146 264, 0.282 0.091 264",
  Violet: "0.969 0.016 293.756, 0.943 0.029 294.588, 0.894 0.057 293.283, 0.811 0.111 293.571, 0.702 0.183 293.541, 0.606 0.25 292.717, 0.541 0.281 293.009, 0.491 0.27 292.581, 0.432 0.232 292.759, 0.38 0.189 293.745, 0.283 0.141 291.089",
  Pink: "0.971 0.014 343.198, 0.948 0.028 342.258, 0.899 0.061 343.231, 0.823 0.12 346.018, 0.718 0.202 349.761, 0.656 0.241 354.308, 0.592 0.249 0.584, 0.525 0.223 3.958, 0.459 0.187 3.815, 0.408 0.153 2.432, 0.284 0.109 3.907",
}).map(([hue, shades]) => ({
  hue,
  colors: shades.split(", ").map((shade) => {
    const [l, c, h] = shade.split(" ").map(Number) as Triple
    const color: Oklch = { l, c, h, a: 100 }
    return { color, hex: oklchToHex(color), code: oklchText(color) }
  }),
}))

/** What people call the hues whose token name they might not. */
const PLAIN_HUES: Record<string, string> = { Neutral: "gray", Violet: "purple" }

interface PaletteColor {
  /** What people see and hear, such as "Midnight". */
  name: string
  /** Opaque: hex, `rgb()`, `hsl()` or `oklch()`. */
  color: string
}

interface PaletteCell {
  /** Its place in the palette, row by row. */
  index: number
  color: Oklch
  /** The nearest sRGB gets to it. */
  hex: string
  /** The `oklch()` for it, as given if it was one. */
  code: string
  name: string
  token?: string
}

interface ParsedPalette {
  /** Nine colors at most in each, and none empty. */
  rows: PaletteCell[][]
  /** By `hex` and by `code`. The first of two that are the same. */
  byText: Map<string, PaletteCell>
  /** What isn't a color. */
  invalid: PaletteColor[]
}

/** Colors in a row of the palette. */
const COLUMNS = 9

function layOut(rows: Omit<PaletteCell, "index">[][], invalid: PaletteColor[] = []): ParsedPalette {
  let index = 0
  const byText: ParsedPalette["byText"] = new Map()
  const lines = rows.flatMap((row) =>
    Array.from({ length: Math.ceil(row.length / COLUMNS) }, (_, line) =>
      row.slice(line * COLUMNS, (line + 1) * COLUMNS).map((entry) => {
        const cell: PaletteCell = { ...entry, index: index++ }
        for (const text of [cell.hex, cell.code]) if (!byText.has(text)) byText.set(text, cell)
        return cell
      })
    )
  )
  return { rows: lines, byText, invalid }
}

/** The Lapis palette: a hue per column, a shade per row. */
const LAPIS_PALETTE = layOut(
  SHADES.map((shade, i) =>
    PALETTE.map(({ hue, colors }) => {
      const lightness = i < 2 ? "very light " : i < 4 ? "light " : i < 7 ? "" : i < 9 ? "dark " : "very dark "
      const name = lightness + (PLAIN_HUES[hue] ?? hue.toLowerCase())
      return { ...colors[i]!, name: name[0]!.toUpperCase() + name.slice(1), token: `${hue.toLowerCase()}-${shade}` }
    })
  )
)

/** A color from any notation, rounded unless it is an `oklch()`, which is kept as it is. */
function readColor(text: string): Oklch | null {
  const color = parseColor(text)
  return color && (/^\s*oklch/i.test(text) ? color : roundOklch(color, 1))
}

/** The Lapis color that an opaque hex is. */
const lapisColor = (hex: string) => LAPIS_PALETTE.byText.get(hex)

/** The palettes of an app, which are few. The limit is for one that makes them up as it goes. */
const MAX_PALETTES = 32
const palettes = new Map<string, ParsedPalette>()

type PaletteInput = readonly PaletteColor[] | readonly (readonly PaletteColor[])[]

/** Parsed once for each palette with the same content, so that one written inline costs little. */
function parsePalette(palette: PaletteInput): ParsedPalette {
  const key = JSON.stringify(palette, ["name", "color"])
  const known = palettes.get(key)
  if (known) return known
  const invalid: PaletteColor[] = []
  const rows = palette.some(Array.isArray) ? (palette as PaletteColor[][]) : [palette as PaletteColor[]]
  const parsed = layOut(
    rows.map((row) =>
      row.flatMap(({ name, color: text }) => {
        const parsed = parseColor(text)
        if (!parsed) invalid.push({ name, color: text })
        const color = parsed && { ...parsed, a: 100 }
        return color ? { name, color, hex: oklchToHex(color), code: oklchText({ ...readColor(text)!, a: 100 }) } : []
      })
    ),
    invalid
  )
  if (palettes.size >= MAX_PALETTES) palettes.delete(palettes.keys().next().value!)
  palettes.set(key, parsed)
  return parsed
}

/**
 * The palette color that `color` is, whatever its opacity. An exact match when
 * `wide`, unless the color is no more precise than a hex, as a saved hex is.
 */
function findColor({ byText }: ParsedPalette, color: Oklch, wide: boolean): PaletteCell | undefined {
  const opaque = { ...color, a: 100 }
  const hex = oklchToHex(opaque)
  if (!wide) return byText.get(hex)
  const code = oklchText(opaque)
  return byText.get(code) ?? (code === oklchText(readColor(hex)!) ? byText.get(hex) : undefined)
}

export {
  contrastColor,
  contrastRatio,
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
  PALETTE,
  parseColor,
  parseHex,
  parsePalette,
  readColor,
  roundOklch,
  SHADES,
  srgbEdge,
  toHex,
}
export type { ColorFormat, ColorFormats, ColorValue, Hsva, Oklch, PaletteCell, PaletteColor, PaletteInput, ParsedPalette }
