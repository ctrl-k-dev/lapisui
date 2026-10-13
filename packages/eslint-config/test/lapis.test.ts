import { fileURLToPath } from "node:url"
import { ESLint } from "eslint"
import { describe, expect, it } from "vitest"
import { lapis } from "../src/index.js"

const cwd = fileURLToPath(new URL("./fixtures", import.meta.url))

async function lint(file: string) {
  const eslint = new ESLint({
    cwd,
    overrideConfigFile: true,
    overrideConfig: lapis({ files: ["**/*.tsx"] }),
  })
  const [result] = await eslint.lintFiles([file])
  return result.messages
}

describe("lapis()", () => {
  it("reports Lapis and @shadcn/lint violations", async () => {
    const messages = await lint("fail.tsx")
    const rules = new Set(messages.map((m) => m.ruleId))
    expect(messages.filter((m) => m.fatal)).toEqual([])
    for (const rule of [
      "no-restricted-imports",
      "no-restricted-syntax",
      "shadcn/no-raw-colors",
      "shadcn/no-arbitrary-values",
      "shadcn/no-inline-styles",
      "shadcn/no-restyle",
    ]) {
      expect(rules, rule).toContain(rule)
    }
    const syntax = messages.filter((m) => m.ruleId === "no-restricted-syntax").map((m) => m.message)
    expect(syntax.some((m) => m.includes("space-x-*"))).toBe(true)
    expect(syntax.some((m) => m.includes("`render` prop"))).toBe(true)
    expect(syntax.some((m) => m.includes("manual `dark:` color"))).toBe(true)
  })

  it("checks class strings inside class helpers", async () => {
    const messages = await lint("fail-helpers.tsx")
    const syntax = messages.filter((m) => m.ruleId === "no-restricted-syntax")
    expect(syntax).toHaveLength(2)
  })

  it("accepts code that follows the conventions", async () => {
    expect(await lint("pass.tsx")).toEqual([])
  })

  it("lets component directories tune tokens per theme", async () => {
    const eslint = new ESLint({
      cwd,
      overrideConfigFile: true,
      overrideConfig: lapis({ files: ["**/*.tsx"], componentDirs: ["components/**"] }),
    })
    const [result] = await eslint.lintFiles(["components/field.tsx"])
    expect(result.messages).toEqual([])
  })

  it("can downgrade the design-system rules to warnings", async () => {
    const eslint = new ESLint({
      cwd,
      overrideConfigFile: true,
      overrideConfig: lapis({ files: ["**/*.tsx"], severity: "warn" }),
    })
    const [result] = await eslint.lintFiles(["fail.tsx"])
    expect(result.errorCount).toBe(0)
    expect(result.warningCount).toBeGreaterThan(0)
  })
})
