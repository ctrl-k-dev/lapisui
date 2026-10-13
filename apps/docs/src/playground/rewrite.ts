/**
 * The playground's tiny module linker. Runs on Sucrase output (TypeScript and
 * JSX already stripped, line numbers preserved) and turns ES module syntax
 * into plain statements over a preloaded scope:
 *
 *   import { Button as B } from "@ctrl-k/lapis"  ->  const { Button: B } = __scope["@ctrl-k/lapis"];
 *   import React from "react"                    ->  const React = __default(__scope["react"]);
 *   export default function App() {}             ->  function App() {}  …  __exports.default = App;
 *
 * Every replacement keeps the statement's line count, so errors map back to
 * the editor. It is a regex pass, not a parser: `import`/`export` text inside
 * strings or comments at the start of a line can confuse it.
 */

/** Scope keys. Many specifiers map onto one key (see `resolveSpecifier`). */
export const SCOPE_KEYS = [
  "@ctrl-k/lapis",
  "react",
  "react/jsx-runtime",
  "lucide-react",
  "recharts",
  "@tanstack/react-form",
  "zod",
] as const
export type ScopeKey = (typeof SCOPE_KEYS)[number]

/** Supported package names, listed in error messages. */
export const SUPPORTED_PACKAGES = [
  "@ctrl-k/lapis",
  "@ctrl-k/lapis/<component>",
  "react",
  "lucide-react",
  "recharts",
  "@tanstack/react-form",
  "zod",
]

const IGNORED = new Set(["@ctrl-k/lapis/globals.css", "@ctrl-k/lapis-react/globals.css"])

/**
 * Maps an import specifier to a scope key, `"ignore"` for side-effect-only
 * stylesheets that are already loaded, or `null` when unsupported.
 */
export function resolveSpecifier(specifier: string): ScopeKey | "ignore" | null {
  if (IGNORED.has(specifier)) return "ignore"
  // Every component subpath is a slice of the barrel, so they share one module.
  if (/^@ctrl-k\/lapis(?:-react)?(?:\/(?:components\/|lib\/)?[a-z][a-z0-9-]*)?$/.test(specifier)) {
    return "@ctrl-k/lapis"
  }
  if (specifier === "react/jsx-dev-runtime") return "react/jsx-runtime"
  return (SCOPE_KEYS as readonly string[]).includes(specifier) ? (specifier as ScopeKey) : null
}

export interface ImportUse {
  specifier: string
  key: ScopeKey
  /** Imported binding names checked at link time (`default` for default imports). */
  names: string[]
  line: number
}

export class LinkError extends Error {
  constructor(
    message: string,
    readonly line?: number
  ) {
    super(message)
    this.name = "LinkError"
  }
}

export interface RewriteResult {
  code: string
  imports: ImportUse[]
}

const IDENT = "[A-Za-z_$][\\w$]*"
// `import <clause> from "x"` or `import "x"`, at the start of a line or after `;`.
const IMPORT_RE = new RegExp(
  String.raw`(?:^|(?<=[;}]))([ \t]*)import\b\s*(?:([^"'();]*?)\s*from\s*)?(["'])([^"'\n]+)\3[ \t]*;?`,
  "gm"
)

function lineAt(source: string, index: number) {
  let line = 1
  for (let i = 0; i < index; i++) if (source.charCodeAt(i) === 10) line++
  return line
}

/** Same number of newlines as `original`, appended to `replacement`. */
function keepLines(original: string, replacement: string) {
  const count = original.split("\n").length - 1
  return replacement + "\n".repeat(count)
}

function parseClause(clause: string, specifier: string, line: number) {
  const bindings: { local: string; imported: string }[] = []
  let namespace: string | null = null
  let defaultLocal: string | null = null
  let rest = clause.trim()
  if (rest.startsWith("type ") || rest.startsWith("type{")) return { bindings, namespace, defaultLocal }

  const def = new RegExp(`^(${IDENT})\\s*(?:,|$)`).exec(rest)
  if (def && !rest.startsWith("{") && !rest.startsWith("*")) {
    defaultLocal = def[1]!
    rest = rest.slice(def[0].length).trim()
  }
  const ns = new RegExp(`^\\*\\s*as\\s+(${IDENT})$`).exec(rest)
  if (ns) {
    namespace = ns[1]!
    rest = ""
  }
  const named = /^\{([\s\S]*)\}$/.exec(rest)
  if (named) {
    for (const raw of named[1]!.split(",")) {
      const part = raw.trim()
      if (!part || part.startsWith("type ")) continue
      const m = new RegExp(`^(${IDENT}|"[^"]+")(?:\\s+as\\s+(${IDENT}))?$`).exec(part)
      if (!m) throw new LinkError(`Can't read the import from "${specifier}": ${part}`, line)
      bindings.push({ imported: m[1]!.replace(/"/g, ""), local: m[2] ?? m[1]! })
    }
    rest = ""
  }
  if (rest) throw new LinkError(`Can't read the import from "${specifier}".`, line)
  return { bindings, namespace, defaultLocal }
}

/** Rewrites imports and exports. Throws `LinkError` for unsupported modules. */
export function rewriteModule(source: string): RewriteResult {
  const imports: ImportUse[] = []

  let code = source.replace(
    IMPORT_RE,
    (match, pad: string, clause: string | undefined, _q, specifier: string, offset: number) => {
      const line = lineAt(source, offset)
      const key = resolveSpecifier(specifier)
      const isTypeOnly = clause !== undefined && /^type[\s{]/.test(clause.trim())
      if (isTypeOnly || key === "ignore") return keepLines(match, `${pad}`)
      if (key === null) {
        throw new LinkError(
          `Can't import "${specifier}" in the playground. Available: ${SUPPORTED_PACKAGES.join(", ")}.`,
          line
        )
      }
      if (clause === undefined) return keepLines(match, `${pad}`)

      const { bindings, namespace, defaultLocal } = parseClause(clause, specifier, line)
      const ref = `__scope[${JSON.stringify(key)}]`
      const statements: string[] = []
      const names: string[] = []
      if (defaultLocal) {
        statements.push(`const ${defaultLocal} = __default(${ref});`)
      }
      if (namespace) statements.push(`const ${namespace} = ${ref};`)
      if (bindings.length) {
        const pattern = bindings
          .map(({ imported, local }) =>
            imported === local ? local : `${JSON.stringify(imported)}: ${local}`
          )
          .join(", ")
        statements.push(`const { ${pattern} } = ${ref};`)
        names.push(...bindings.map((b) => b.imported))
      }
      imports.push({ specifier, key, names, line })
      return keepLines(match, `${pad}${statements.join(" ")}`)
    }
  )

  const exported: { name: string; as: string }[] = []

  // export default function Name / class Name
  code = code.replace(
    new RegExp(String.raw`^([ \t]*)export\s+default\s+((?:async\s+)?function\s*\*?\s*|class\s+)(${IDENT})`, "gm"),
    (_m, pad: string, kind: string, name: string) => {
      exported.push({ name, as: "default" })
      return `${pad}${kind}${name}`
    }
  )
  // export default <expression>
  code = code.replace(/^([ \t]*)export\s+default\s+/gm, (_m, pad: string) => `${pad}__exports.default = `)
  // export const|let|var|function|class Name
  code = code.replace(
    new RegExp(String.raw`^([ \t]*)export\s+((?:async\s+)?function\s*\*?\s*|class\s+|const\s+|let\s+|var\s+)(${IDENT})`, "gm"),
    (_m, pad: string, kind: string, name: string) => {
      exported.push({ name, as: name })
      return `${pad}${kind}${name}`
    }
  )
  // export { a, b as default }
  code = code.replace(/^([ \t]*)export\s*\{([^}]*)\}\s*;?/gm, (match, pad: string, list: string) => {
    for (const raw of list.split(",")) {
      const m = new RegExp(`^\\s*(${IDENT})(?:\\s+as\\s+(${IDENT}))?\\s*$`).exec(raw)
      if (m) exported.push({ name: m[1]!, as: m[2] ?? m[1]! })
    }
    return keepLines(match, pad)
  })
  if (/^[ \t]*export\b/m.test(code)) {
    const line = lineAt(code, code.search(/^[ \t]*export\b/m))
    throw new LinkError("This kind of export isn't supported in the playground.", line)
  }

  if (exported.length) {
    code += "\n;" + exported.map(({ name, as }) => `__exports[${JSON.stringify(as)}] = ${name};`).join(" ")
  }
  return { code, imports }
}

/** Line of `error` in the evaluated module (`//# sourceURL=` frame), if known. */
export function lineFromStack(stack: string | undefined, file: string, offset: number): number | undefined {
  if (!stack) return undefined
  const match = new RegExp(`${file.replace(/\./g, "\\.")}:(\\d+):\\d+`).exec(stack)
  if (!match) return undefined
  const line = Number(match[1]) - offset
  return line > 0 ? line : undefined
}
