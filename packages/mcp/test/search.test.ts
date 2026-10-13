import { describe, expect, it } from "vitest"

import { createSearch, type SearchOptions } from "../src/search"
import { BASE, index } from "./helpers"

const search = createSearch(index, BASE)
const ids = (query: string, limit = 5, kinds?: SearchOptions["kinds"]) =>
  search.search(query, { limit, kinds }).map((hit) => `${hit.kind}:${hit.id}`)

describe("search", () => {
  it('ranks dialog, alert-dialog and sheet first for "modal"', () => {
    expect(new Set(ids("modal", 3))).toEqual(new Set(["component:dialog", "component:alert-dialog", "component:sheet"]))
  })

  it('finds the forms guide and Field for "form validation"', () => {
    const top = ids("form validation", 5)
    expect(top).toContain("component:field")
    expect(top.some((id) => id.startsWith("article:forms#"))).toBe(true)
  })

  it("puts the dropdown menu first for a natural-language query", () => {
    expect(ids("dropdown menu with icons", 1)).toEqual(["component:dropdown-menu"])
  })

  it("weights names over tags and body text", () => {
    expect(ids("tooltip", 1)).toEqual(["component:tooltip"])
    expect(ids("confirm before deleting", 1)).toEqual(["component:alert-dialog"])
  })

  it("tolerates typos and prefixes", () => {
    expect(ids("dialgo", 3)).toContain("component:dialog")
    expect(ids("accordi", 1)).toEqual(["component:accordion"])
  })

  it("filters by kind and returns snippets and docs URLs", () => {
    const tokens = search.search("muted foreground", { kinds: ["token"], limit: 3 })
    expect(tokens.every((hit) => hit.kind === "token")).toBe(true)
    expect(tokens.map((hit) => hit.id)).toContain("muted-foreground")

    const [rule] = search.search("space-y", { kinds: ["rule"], limit: 1 })
    expect(rule!.id).toBe("styling/no-space-utilities")
    expect(rule!.why).toMatch(/space/)

    const [component] = search.search("modal", { limit: 1 })
    expect(component!.docsUrl).toBe(`${BASE}/components/dialog`)
    expect(component!.detail).toContain('from "@ctrl-k/lapis"')
    expect(component!.why).toMatch(/modal/i)

    const article = search.search("streaming", { kinds: ["article"], limit: 5 })
    expect(article.some((hit) => hit.docsUrl.startsWith(`${BASE}/guides/ai`))).toBe(true)
  })

  it("returns nothing for stop words only", () => {
    expect(search.search("the and of")).toEqual([])
  })
})
