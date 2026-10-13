import { wcagContrast } from "culori"
import rawTokens from "@ctrl-k/lapis-tokens/tokens.json"

/** Flat dot-path token map, e.g. `semantic.light.primary`, `neutral.500`. */
export const flatTokens = rawTokens as Record<string, string | number | (string | number)[]>

export function token(path: string): string {
  const value = flatTokens[path]
  if (typeof value !== "string") throw new Error(`Token ${path} is not a string`)
  return value
}

export const PRIMITIVE_SCALES = ["neutral", "blue", "red", "orange", "teal", "violet", "pink"] as const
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
  { background: "background", foreground: "primary", kind: "text" },
  { background: "sidebar", foreground: "sidebar-foreground", kind: "text" },
  { background: "sidebar-primary", foreground: "sidebar-primary-foreground", kind: "text" },
  { background: "sidebar-accent", foreground: "sidebar-accent-foreground", kind: "text" },
  { background: "background", foreground: "input", kind: "ui" },
  { background: "background", foreground: "ring", kind: "ui" },
  { background: "background", foreground: "border", kind: "ui" },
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
