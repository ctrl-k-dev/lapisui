/**
 * Compiles playground source into a component: Sucrase (TypeScript + JSX,
 * automatic runtime) -> import/export rewrite -> evaluation over the scope.
 * Runs inside the sandboxed frame only.
 */
import { transform } from "sucrase"
import type { ComponentType } from "react"

import { LinkError, lineFromStack, rewriteModule, type ScopeKey } from "./rewrite"

export const SOURCE_URL = "playground.tsx"
/** `new Function` prepends two lines (`function anonymous(…\n) {\n`). */
const FUNCTION_LINE_OFFSET = 2

export class PlaygroundError extends Error {
  constructor(
    message: string,
    readonly line?: number
  ) {
    super(message)
    this.name = "PlaygroundError"
  }
}

export function errorLine(error: unknown): number | undefined {
  if (error instanceof PlaygroundError || error instanceof LinkError) return error.line
  return lineFromStack((error as Error | undefined)?.stack, SOURCE_URL, FUNCTION_LINE_OFFSET)
}

function defaultOf(module: Record<string, unknown>) {
  return "default" in module && module.default !== undefined ? module.default : module
}

export function compile(source: string, scope: Record<ScopeKey, Record<string, unknown>>): ComponentType {
  let js: string
  try {
    js = transform(source, {
      transforms: ["typescript", "jsx"],
      jsxRuntime: "automatic",
      production: true,
      // Keep `?.` and `??` as written: no injected helpers, and browsers support them.
      disableESTransforms: true,
      filePath: SOURCE_URL,
    }).code
  } catch (error) {
    const loc = (error as { loc?: { line: number } }).loc
    const message = (error as Error).message.replace(/\s*\(\d+:\d+\)$/, "")
    throw new PlaygroundError(`Syntax error: ${message}`, loc?.line)
  }

  const { code, imports } = rewriteModule(js)
  for (const use of imports) {
    const module = scope[use.key]
    const missing = use.names.find((name) => !(name in module))
    if (missing) {
      throw new PlaygroundError(`"${missing}" is not exported by "${use.specifier}".`, use.line)
    }
  }

  const exports: Record<string, unknown> = {}
  let run: (...args: unknown[]) => void
  try {
    // Evaluated only inside the sandboxed, opaque-origin frame.
    run = new Function("__scope", "__default", "__exports", `${code}\n//# sourceURL=${SOURCE_URL}`) as typeof run
  } catch (error) {
    throw new PlaygroundError(`Syntax error: ${(error as Error).message}`)
  }
  try {
    run(scope, defaultOf, exports)
  } catch (error) {
    throw new PlaygroundError((error as Error)?.message ?? String(error), errorLine(error))
  }

  const component = exports.default ?? exports.App
  if (typeof component !== "function" && !(typeof component === "object" && component !== null)) {
    throw new PlaygroundError(
      "Export a component: `export default function App() { return <Button>Hi</Button> }`."
    )
  }
  return component as ComponentType
}
