/**
 * Runs Oxlint with the Lapis preset (`@ctrl-k/lapis-oxlint-config`: the
 * @shadcn/lint plugin plus the Lapis rules) and returns its JSON diagnostics.
 * Same invocation as `packages/oxlint-config/test/lapis.test.ts`.
 */
import { execFile } from "node:child_process"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { promisify } from "node:util"

const run = promisify(execFile)
const require = createRequire(import.meta.url)

export interface OxlintDiagnostic {
  file: string
  code: string
  message: string
  severity: "error" | "warning" | "advice"
  help?: string
  url?: string
  line: number
  column: number
}

interface RawDiagnostic {
  code?: string
  message: string
  severity: OxlintDiagnostic["severity"]
  help?: string
  url?: string
  filename: string
  labels?: { span: { line: number; column: number } }[]
}

export interface OxlintResult {
  diagnostics: OxlintDiagnostic[]
  /** Why lint didn't run, when it didn't. */
  error?: string
}

function locate(): { bin: string; preset: string } {
  const pkg = require.resolve("oxlint/package.json")
  return {
    bin: join(dirname(pkg), "bin", "oxlint"),
    preset: require.resolve("@ctrl-k/lapis-oxlint-config/index.json"),
  }
}

async function lint(files: string[], cwd: string): Promise<OxlintResult> {
  let bin: string
  let preset: string
  try {
    ;({ bin, preset } = locate())
  } catch (error) {
    return { diagnostics: [], error: `oxlint or the Lapis preset is not installed (${(error as Error).message})` }
  }
  let stdout: string
  try {
    ;({ stdout } = await run(process.execPath, [bin, "--config", preset, "--format", "json", ...files], {
      cwd,
      maxBuffer: 32 * 1024 * 1024,
      timeout: 60_000,
    }))
  } catch (error) {
    // oxlint exits with 1 when it reports errors; the JSON is still on stdout.
    stdout = (error as { stdout?: string }).stdout ?? ""
    if (!stdout) return { diagnostics: [], error: `oxlint failed: ${(error as Error).message.split("\n")[0]}` }
  }
  let parsed: { diagnostics: RawDiagnostic[] }
  try {
    parsed = JSON.parse(stdout) as { diagnostics: RawDiagnostic[] }
  } catch {
    return { diagnostics: [], error: "oxlint returned output that is not JSON" }
  }
  return {
    diagnostics: parsed.diagnostics.map((d) => ({
      file: resolve(cwd, d.filename),
      code: d.code ?? "oxlint",
      message: d.message,
      severity: d.severity,
      ...(d.help ? { help: d.help } : {}),
      ...(d.url ? { url: d.url } : {}),
      line: d.labels?.[0]?.span.line ?? 1,
      column: d.labels?.[0]?.span.column ?? 1,
    })),
  }
}

/** Lints a snippet by writing it to a temporary directory. */
export async function lintSource(code: string, filename: string): Promise<OxlintResult> {
  const dir = await mkdtemp(join(tmpdir(), "lapis-review-"))
  try {
    await writeFile(join(dir, filename), code)
    const result = await lint([filename], dir)
    return {
      ...result,
      diagnostics: result.diagnostics.map((d) => ({ ...d, file: filename })),
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export function lintFiles(files: string[]): Promise<OxlintResult> {
  return lint(files, process.cwd())
}
