import { execFile } from "node:child_process"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"
import { describe, expect, it } from "vitest"

const run = promisify(execFile)
const oxlint = fileURLToPath(new URL("../node_modules/.bin/oxlint", import.meta.url))
const cwd = fileURLToPath(new URL("./fixtures", import.meta.url))
const preset = fileURLToPath(new URL("../index.json", import.meta.url))
const configs = (name: string) => fileURLToPath(new URL(`./configs/${name}.json`, import.meta.url))

interface Diagnostic {
  code: string
  message: string
  severity: "error" | "warning"
}

/** Lint fixture files with oxlint and return its JSON diagnostics. */
async function lint(files: string[], config = preset): Promise<Diagnostic[]> {
  const args = ["--config", config, "--format", "json", ...files]
  let stdout: string
  try {
    ;({ stdout } = await run(oxlint, args, { cwd }))
  } catch (error) {
    // oxlint exits with 1 when it reports errors; the JSON is still on stdout.
    stdout = (error as { stdout?: string }).stdout ?? ""
    if (!stdout) throw error
  }
  return (JSON.parse(stdout) as { diagnostics: Diagnostic[] }).diagnostics
}

const codes = (diagnostics: Diagnostic[]) => new Set(diagnostics.map((d) => d.code))

describe("@ctrl-k/lapis-oxlint-config", () => {
  it("reports Lapis and @shadcn/lint violations", async () => {
    const diagnostics = await lint(["fail.tsx"])
    const found = codes(diagnostics)
    for (const code of [
      "eslint(no-restricted-imports)",
      "lapis(no-as-child)",
      "lapis(no-space-utilities)",
      "lapis(no-dark-colors)",
      "shadcn(no-raw-colors)",
      "shadcn(no-arbitrary-values)",
      "shadcn(no-inline-styles)",
      "shadcn(no-restyle)",
    ]) {
      expect(found, code).toContain(code)
    }
    const messages = diagnostics.map((d) => d.message)
    expect(messages.some((m) => m.includes("space-x-*"))).toBe(true)
    expect(messages.some((m) => m.includes("`render` prop"))).toBe(true)
    expect(messages.some((m) => m.includes("manual `dark:` color"))).toBe(true)
  })

  it("checks class strings inside class helpers", async () => {
    const diagnostics = await lint(["fail-helpers.tsx"])
    expect(diagnostics.map((d) => d.code).sort()).toEqual(["lapis(no-dark-colors)", "lapis(no-space-utilities)"])
  })

  it("accepts code that follows the conventions", async () => {
    expect(await lint(["pass.tsx"])).toEqual([])
  })

  it("keeps color and typography owned by the component under the layout contracts", async () => {
    const diagnostics = await lint(["fail.tsx"])
    const restyle = diagnostics.filter((d) => d.code === "shadcn(no-restyle)").map((d) => d.message)
    expect(restyle.some((m) => m.includes("<Empty> owns its color"))).toBe(true)
    expect(restyle.some((m) => m.includes("<FieldLabel> owns its typography"))).toBe(true)
  })

  it("lets component directories tune tokens per theme", async () => {
    expect(await lint(["components/field.tsx"])).not.toEqual([])
    expect(await lint(["components/field.tsx"], configs("component-dirs"))).toEqual([])
  })

  it("can downgrade the design-system rules to warnings", async () => {
    const diagnostics = await lint(["fail.tsx"], configs("warn"))
    expect(diagnostics.length).toBeGreaterThan(0)
    expect(diagnostics.filter((d) => d.severity === "error")).toEqual([])
  })
})
