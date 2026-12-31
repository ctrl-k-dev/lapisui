import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

/**
 * Shape of `data/index.json`, written by `apps/docs/scripts/generate-mcp-index.mjs`
 * (see `apps/docs/src/mcp/collect.tsx` for how each part is built).
 */
export interface LapisIndex {
  version: number
  generatedAt: string
  library: { name: string; version: string }
  conventions: Conventions
  components: ComponentEntry[]
  articles: Article[]
  tokens: { semantic: SemanticToken[]; primitives: PrimitiveToken[]; notes: string[] }
  rules: Rule[]
}

export interface Conventions {
  package: string
  importExample: string
  subpathPattern: string
  subpathExample: string
  stylesheet: string
  providers: string
  forbiddenImports: string[]
  primitives: string
  icons: string
  forms: string
  lint: string
  /** Every runtime export of `@ctrl-k/lapis`. */
  exports: string[]
  /** Runtime exports by public package subpath. */
  subpathExports?: Record<string, string[]>
  /** Type-only exports (props, APIs). */
  typeExports: string[]
}

export interface ControlEntry {
  name: string
  label: string
  type: "boolean" | "select" | "text" | "number" | "range"
  default: boolean | string | number
  options?: string[]
  description?: string
  propType?: string
}

export interface PropEntry {
  name: string
  type: string
  default: string
  description?: string
}

export interface ScenarioEntry {
  id: string
  name: string
  description?: string
  controls: ControlEntry[]
  code: string
}

export interface ComponentEntry {
  slug: string
  name: string
  description: string
  category: string
  tags: string[]
  importPath: string
  subpath?: string
  imports: string[]
  importLine: string
  path: string
  usage: string[]
  anatomy: { name: string; description: string }[]
  a11y: { keyboard: { key: string; action: string }[]; aria: string[]; notes: string[] }
  props: PropEntry[]
  scenarios: ScenarioEntry[]
}

export interface ArticleSection {
  id: string
  heading: string
  text: string
}

export interface Article {
  slug: string
  kind: "guide" | "foundation" | "example"
  title: string
  description: string
  path: string
  sections: ArticleSection[]
}

export interface SemanticToken {
  name: string
  group: string
  light?: string
  dark?: string
  cssVar?: string
  utilities?: string[]
}

export interface PrimitiveToken {
  name: string
  group: string
  value: string
  cssVar?: string
}

export type Severity = "error" | "warning" | "info"

export interface Rule {
  id: string
  title: string
  summary: string
  severity: Severity
  category: string
  checks: ("oxlint" | "review")[]
  lint?: string[]
  bad: string
  good: string
  source: string
  docsPath: string
}

export const DEFAULT_DOCS_URL = "http://localhost:5173"

/**
 * `data/index.json` next to `src/` and `dist/`. Built with `join` rather than
 * `new URL(…, import.meta.url)`, which Vite would turn into an emitted asset.
 */
export const INDEX_PATH = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "index.json")

export function loadIndex(path = INDEX_PATH): LapisIndex {
  return JSON.parse(readFileSync(path, "utf8")) as LapisIndex
}

/** Joins the docs base URL (`LAPIS_DOCS_URL`) and a site path. */
export function docsUrl(base: string, path: string, anchor?: string): string {
  return `${base.replace(/\/+$/, "")}${path}${anchor ? `#${anchor}` : ""}`
}
