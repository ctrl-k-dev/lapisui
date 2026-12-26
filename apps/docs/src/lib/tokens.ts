import {
  type Color,
  differenceCiede2000,
  differenceEuclidean,
  filterDeficiencyDeuter,
  filterDeficiencyProt,
  filterDeficiencyTrit,
  formatHex,
  oklch,
  parse,
  wcagContrast,
} from "culori"
import rawTokens from "@ctrl-k/lapis-tokens/tokens.json"

/** Flat dot-path token map, e.g. `semantic.light.primary`, `neutral.500`. */
export const flatTokens = rawTokens as Record<string, string | number | (string | number)[]>

export function token(path: string): string {
  const value = flatTokens[path]
  if (typeof value !== "string") throw new Error(`Token ${path} is not a string`)
  return value
}

export const PRIMITIVE_SCALES = ["neutral", "blue", "red", "orange", "amber", "green", "teal", "violet", "pink"] as const
export type PrimitiveScale = (typeof PRIMITIVE_SCALES)[number]

export function scaleSteps(scale: PrimitiveScale) {
  return Object.keys(flatTokens)
    .filter((key) => key.startsWith(`${scale}.`))
    .map((key) => ({ step: key.slice(scale.length + 1), path: key, value: token(key) }))
    .sort((a, b) => Number(a.step) - Number(b.step))
}

export function contrast(foreground: string, background: string): number {
  return wcagContrast(foreground, background)
}

export type ContrastLevel = "AAA" | "AA" | "AA large" | "Fail"

/** Text thresholds per WCAG 1.4.3 / 1.4.6. */
export function textLevel(ratio: number): ContrastLevel {
  if (ratio >= 7) return "AAA"
  if (ratio >= 4.5) return "AA"
  if (ratio >= 3) return "AA large"
  return "Fail"
}

export interface SemanticPair {
  background: string
  foreground: string
  /** `text` pairs need 4.5:1; `ui` pairs (WCAG 1.4.11) need 3:1. */
  kind: "text" | "ui"
}

export const SEMANTIC_PAIRS: SemanticPair[] = [
  { background: "background", foreground: "foreground", kind: "text" },
  { background: "background", foreground: "muted-foreground", kind: "text" },
  { background: "card", foreground: "card-foreground", kind: "text" },
  { background: "popover", foreground: "popover-foreground", kind: "text" },
  { background: "primary", foreground: "primary-foreground", kind: "text" },
  { background: "secondary", foreground: "secondary-foreground", kind: "text" },
  { background: "muted", foreground: "muted-foreground", kind: "text" },
  { background: "accent", foreground: "accent-foreground", kind: "text" },
  { background: "background", foreground: "destructive", kind: "text" },
  { background: "background", foreground: "success", kind: "text" },
  { background: "background", foreground: "warning", kind: "text" },
  { background: "background", foreground: "primary", kind: "text" },
  { background: "sidebar", foreground: "sidebar-foreground", kind: "text" },
  { background: "sidebar-primary", foreground: "sidebar-primary-foreground", kind: "text" },
  { background: "sidebar-accent", foreground: "sidebar-accent-foreground", kind: "text" },
  { background: "background", foreground: "input", kind: "ui" },
  { background: "background", foreground: "ring", kind: "ui" },
  { background: "background", foreground: "border", kind: "ui" },
]

/**
 * Categorical tones: a solid fill behind `tone-foreground` text (4.5:1), and the
 * tone as a graphic on the `muted` track of a Meter (3:1, WCAG 1.4.11).
 */
export const TONE_PAIRS: SemanticPair[] = [
  ...[1, 2, 3, 4, 5].map((n) => ({ background: `tone-${n}`, foreground: "tone-foreground", kind: "text" as const })),
  ...[1, 2, 3, 4, 5].map((n) => ({ background: "muted", foreground: `tone-${n}`, kind: "ui" as const })),
]

/** Categorical chart colors, in assignment order. Each needs 3:1 against the background (WCAG 1.4.11). */
export const CHART_PAIRS: SemanticPair[] = [1, 2, 3, 4, 5].map((n) => ({
  background: "background",
  foreground: `chart-${n}`,
  kind: "ui" as const,
}))

export function semantic(theme: "light" | "dark", name: string): string {
  return token(`semantic.${theme}.${name}`)
}

/* ------------------------------------------------------------------ */
/* Color-vision deficiency                                             */
/* ------------------------------------------------------------------ */

/** Thresholds from packages/tokens/test/cvd.test.ts. Keep in sync. */
export const CVD_THRESHOLDS = {
  /** CIEDE2000, every pair, normal vision and each simulation. */
  ciede2000: 12,
  /** OKLab ΔE ×100 under each simulation. */
  oklabSimulated: 8,
  /** OKLab ΔE ×100 with normal vision. */
  oklabNormal: 15,
} as const

export type VisionMode = "normal" | "protanopia" | "deuteranopia" | "tritanopia" | "grayscale"

const identity = (color: Color): Color => color
const grayscale = (color: Color): Color => {
  const { l } = oklch(color) ?? { l: 0 }
  return { mode: "oklch", l, c: 0, h: 0 }
}

export const VISION_MODES: { mode: VisionMode; label: string; simulate: (color: Color) => Color }[] = [
  { mode: "normal", label: "Normal", simulate: identity },
  { mode: "protanopia", label: "Protanopia", simulate: filterDeficiencyProt(1) },
  { mode: "deuteranopia", label: "Deuteranopia", simulate: filterDeficiencyDeuter(1) },
  { mode: "tritanopia", label: "Tritanopia", simulate: filterDeficiencyTrit(1) },
  { mode: "grayscale", label: "Grayscale", simulate: grayscale },
]

const ciede2000 = differenceCiede2000()
const oklabDelta = differenceEuclidean("oklab")

export interface VisionRow {
  mode: VisionMode
  label: string
  /** Simulated swatches as hex, in chart order. */
  swatches: { name: string; hex: string }[]
  /** Smallest pairwise CIEDE2000 and the pair that produced it. */
  minCiede2000: number
  minOklab: number
  worstPair: [string, string]
  passes: boolean
}

/** The chart palette for one theme, simulated under each vision mode, with its worst pair. */
export function chartVisionRows(theme: "light" | "dark"): VisionRow[] {
  const names = CHART_PAIRS.map((pair) => pair.foreground)
  const colors = names.map((name) => {
    const parsed = parse(semantic(theme, name))
    if (!parsed) throw new Error(`Cannot parse ${name}`)
    return parsed
  })

  return VISION_MODES.map(({ mode, label, simulate }) => {
    const simulated = colors.map(simulate)
    let minCiede2000 = Infinity
    let minOklab = Infinity
    let worstPair: [string, string] = [names[0]!, names[1]!]
    for (let i = 0; i < simulated.length; i++) {
      for (let j = i + 1; j < simulated.length; j++) {
        const de = ciede2000(simulated[i]!, simulated[j]!)
        minOklab = Math.min(minOklab, oklabDelta(simulated[i]!, simulated[j]!) * 100)
        if (de < minCiede2000) {
          minCiede2000 = de
          worstPair = [names[i]!, names[j]!]
        }
      }
    }
    const oklabFloor = mode === "normal" ? CVD_THRESHOLDS.oklabNormal : CVD_THRESHOLDS.oklabSimulated
    return {
      mode,
      label,
      swatches: simulated.map((color, i) => ({ name: names[i]!, hex: formatHex(color) ?? "#000000" })),
      minCiede2000,
      minOklab,
      worstPair,
      passes: minCiede2000 >= CVD_THRESHOLDS.ciede2000 && minOklab >= oklabFloor,
    }
  })
}
