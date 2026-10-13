import type { Linter } from "eslint"

export interface LapisOptions {
  /** Globs the config applies to. Default: all JS/TS source files. */
  files?: string[]
  /** Global ignores added before the Lapis configs. */
  ignores?: string[]
  /** Include react-hooks and react-refresh (Vite) rules. Default: true. */
  react?: boolean
  /** Include typescript-eslint's recommended (non type-aware) rules. Default: true. */
  typescript?: boolean
  /** Severity for the design-system rules. Use "warn" while adopting. Default: "error". */
  severity?: "warn" | "error"
  /**
   * Globs for directories that define components (wrappers you own).
   * no-restyle, no-arbitrary-values and require-static-classes are off there.
   */
  componentDirs?: string[]
  /** Forbid imports from the internal `@ctrl-k/lapis-react` package. Default: true. */
  restrictDeepImports?: boolean
  /** Extra import prefixes @shadcn/lint should treat as design-system components. */
  ui?: string[]
  /**
   * Extra `shadcn/no-restyle` contracts, appended after `lapisContracts`.
   * Example: `{ pattern: "^Badge$", allow: ["layout", "typography"] }`.
   */
  contracts?: LapisContract[]
  /** Text appended to every @shadcn/lint finding (for example, a link to your DESIGN.md). */
  note?: string
}

export interface LapisContract {
  /** Regex matched against the component name, for example "^CardTitle$". */
  pattern: string
  /** Class categories the caller may set: layout, spacing, typography, color, shape, effects, motion. */
  allow?: string[]
  /** Class patterns that stay forbidden even if their category is allowed, for example "font-*". */
  deny?: string[]
  message?: string | Record<string, string>
}

export declare const LAPIS_UI: string[]
export declare const lapisSyntaxRestrictions: { selector: string; message: string }[]
export declare const lapisContracts: LapisContract[]
export declare function lapis(options?: LapisOptions): Linter.Config[]

declare const _default: {
  configs: { recommended: Linter.Config[] }
  lapis: typeof lapis
}
export default _default
