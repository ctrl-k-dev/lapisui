import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { createServer } from "../src/server"
import { BASE, index } from "./helpers"

const client = new Client({ name: "lapis-test", version: "0.0.0" })

beforeAll(async () => {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await createServer({ index, docsUrl: BASE }).connect(serverTransport)
  await client.connect(clientTransport)
})
afterAll(() => client.close())

const textOf = (result: Awaited<ReturnType<typeof client.callTool>>) =>
  (result.content as { type: string; text: string }[])[0]!.text

describe("tools", () => {
  it("get_component returns the button doc", async () => {
    const result = await client.callTool({ name: "get_component", arguments: { slug: "button", format: "json" } })
    const button = JSON.parse(textOf(result))
    expect(button).toMatchObject({
      slug: "button",
      name: "Button",
      category: "Actions",
      import: 'import { Button, buttonVariants } from "@ctrl-k/lapis"',
      subpathImport: 'import { Button } from "@ctrl-k/lapis/button"',
      docsUrl: `${BASE}/components/button`,
    })
    expect(button.usage.join(" ")).toMatch(/no `loading` prop/)
    expect(button.props.map((p: { name: string }) => p.name)).toEqual(expect.arrayContaining(["variant", "size", "disabled"]))
    expect(button.a11y.keyboard.map((k: { key: string }) => k.key)).toContain("Enter")
    const iconButton = button.scenarios.find((s: { id: string }) => s.id === "icon-button")
    expect(iconButton.code).toContain('import { SettingsIcon } from "lucide-react"')
    expect(iconButton.code).toContain('import { Button } from "@ctrl-k/lapis"')
    expect(iconButton.code).toContain('aria-label="Settings"')
  })

  it("get_component trims to the requested parts and renders markdown", async () => {
    const result = await client.callTool({ name: "get_component", arguments: { slug: "dialog", include: ["code"] } })
    const markdown = textOf(result)
    expect(markdown).toMatch(/^# Dialog/)
    expect(markdown).toContain("```tsx")
    expect(markdown).not.toContain("## Usage")
  })

  it("get_component suggests matches for unknown slugs", async () => {
    const result = await client.callTool({ name: "get_component", arguments: { slug: "modal" } })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain("dialog")
  })

  it("get_article returns sections, or one section", async () => {
    const full = textOf(await client.callTool({ name: "get_article", arguments: { slug: "ai" } }))
    expect(full).toMatch(/^# AI/)
    expect(full).toContain("AiLabel")
    const json = JSON.parse(textOf(await client.callTool({ name: "get_article", arguments: { slug: "forms", format: "json" } })))
    const section = json.sections[1].id
    const one = JSON.parse(
      textOf(await client.callTool({ name: "get_article", arguments: { slug: "forms", section, format: "json" } }))
    )
    expect(one.sections).toHaveLength(1)
  })

  it("get_tokens filters by group and theme", async () => {
    const result = JSON.parse(textOf(await client.callTool({ name: "get_tokens", arguments: { group: "color", theme: "dark" } })))
    const primary = result.semantic.find((t: { name: string }) => t.name === "primary")
    expect(primary.value).toBe(index.tokens.semantic.find((t) => t.name === "primary")!.dark)
    expect(result.primitives).toEqual([])
    const blue = JSON.parse(textOf(await client.callTool({ name: "get_tokens", arguments: { group: "blue" } })))
    expect(blue.primitives.length).toBe(11)
  })

  it("list_components filters by category", async () => {
    const result = JSON.parse(textOf(await client.callTool({ name: "list_components", arguments: { category: "Overlay" } })))
    expect(result.components.map((c: { slug: string }) => c.slug)).toContain("dialog")
    expect(result.components.every((c: { category: string }) => c.category === "Overlay")).toBe(true)
  })
})

describe("resources and prompts", () => {
  it("lists and reads resources", async () => {
    const { resources } = await client.listResources()
    const uris = resources.map((r) => r.uri)
    expect(uris).toEqual(expect.arrayContaining(["lapis://index", "lapis://rules", "lapis://components/button", "lapis://articles/ai"]))
    const button = await client.readResource({ uri: "lapis://components/button" })
    expect((button.contents[0] as { text: string }).text).toMatch(/^# Button/)
    const rules = await client.readResource({ uri: "lapis://rules" })
    expect((rules.contents[0] as { text: string }).text).toContain("composition/overlay-title")
  })

  it("serves the use-lapis and review-with-lapis prompts", async () => {
    const { prompts } = await client.listPrompts()
    expect(prompts.map((p) => p.name).sort()).toEqual(["review-with-lapis", "use-lapis"])
    const guidance = await client.getPrompt({ name: "use-lapis", arguments: { task: "a settings page" } })
    const text = (guidance.messages[0]!.content as { text: string }).text
    expect(text).toContain('from "@ctrl-k/lapis"')
    expect(text).toContain("a settings page")
    const reviewed = await client.getPrompt({ name: "review-with-lapis", arguments: { code: '<div className="space-y-2" />' } })
    expect((reviewed.messages[0]!.content as { text: string }).text).toContain("styling/no-space-utilities")
  })

  it("advertises instructions", () => {
    expect(client.getInstructions()).toContain("review_code")
  })
})
