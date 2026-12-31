import { readFileSync, statSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

import { INDEX_PATH } from "../src/data"
import { index } from "./helpers"

describe("data/index.json", () => {
  it("stays under 1.5 MB and records its provenance", () => {
    expect(statSync(INDEX_PATH).size).toBeLessThan(1.5 * 1024 * 1024)
    expect(index.library.name).toBe("@ctrl-k/lapis")
    expect(Date.parse(index.generatedAt)).not.toBeNaN()
  })

  it("has every component with evaluated, import-ready scenario code", () => {
    expect(index.components.length).toBeGreaterThan(50)
    for (const component of index.components) {
      expect(component.scenarios.length, component.slug).toBeGreaterThan(0)
      for (const scenario of component.scenarios) {
        expect(scenario.code, `${component.slug}/${scenario.id}`).not.toMatch(/@ctrl-k\/lapis-react/)
      }
    }
  })

  it("has the guides, foundations, examples and tokens", () => {
    const slugs = index.articles.map((article) => article.slug)
    for (const slug of ["ai", "forms", "mcp", "colors", "elevation", "dashboard"]) expect(slugs).toContain(slug)
    // Maintainer docs: they describe how Lapis is built, not how to use it.
    expect(slugs).not.toContain("contributing")
    expect(index.tokens.semantic.find((token) => token.name === "primary")).toMatchObject({ cssVar: "--primary" })
  })

  it("has a rule for every rule id the TSX checks report", () => {
    const source = readFileSync(fileURLToPath(new URL("../src/review/checks.ts", import.meta.url)), "utf8")
    const reported = new Set([...source.matchAll(/ruleId: "([^"]+)"/g)].map((match) => match[1]))
    const known = new Set(index.rules.map((rule) => rule.id))
    expect(reported.size).toBeGreaterThan(15)
    for (const id of reported) expect(known, id).toContain(id)
  })
})
