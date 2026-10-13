import { fileURLToPath } from "node:url"

import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js"
import { build } from "vite"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { fixture } from "./helpers"

const root = fileURLToPath(new URL("..", import.meta.url))
const client = new Client({ name: "lapis-stdio-test", version: "0.0.0" })
let stderr = ""

beforeAll(async () => {
  // Spawn the real bin: build dist/cli.js first (about a second).
  await build({ root, configFile: `${root}vite.config.ts`, logLevel: "silent" })
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [`${root}dist/cli.js`],
    env: { ...process.env, LAPIS_DOCS_URL: "https://docs.example" } as Record<string, string>,
    stderr: "pipe",
  })
  transport.stderr?.on("data", (chunk: Buffer) => (stderr += chunk.toString()))
  await client.connect(transport)
}, 60_000)

afterAll(() => client.close())

const textOf = (result: Awaited<ReturnType<typeof client.callTool>>) =>
  (result.content as { type: string; text: string }[])[0]!.text

describe("lapis-mcp over stdio", () => {
  it("initializes and lists the tools", async () => {
    expect(client.getServerVersion()?.name).toBe("lapis")
    const { tools } = await client.listTools()
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "get_article",
      "get_component",
      "get_tokens",
      "list_components",
      "review_code",
      "search",
    ])
    const review = tools.find((tool) => tool.name === "review_code")!
    expect(Object.keys(review.inputSchema.properties ?? {})).toEqual(expect.arrayContaining(["code", "files"]))
  })

  it("lists components", async () => {
    const result = JSON.parse(textOf(await client.callTool({ name: "list_components", arguments: {} })))
    expect(result.count).toBeGreaterThan(50)
    expect(result.components[0]).toHaveProperty("import")
  })

  it("searches with docs URLs from LAPIS_DOCS_URL", async () => {
    const result = JSON.parse(textOf(await client.callTool({ name: "search", arguments: { query: "modal", limit: 3 } })))
    expect(result.results[0].docsUrl).toBe("https://docs.example/components/dialog")
  })

  it("reviews code", async () => {
    const result = JSON.parse(textOf(await client.callTool({ name: "review_code", arguments: { files: [fixture("bad-color.tsx")] } })))
    expect(result.findings.map((f: { ruleId: string }) => f.ruleId)).toContain("styling/no-raw-colors")
    expect(result.summary.oxlint).toBe("ran")
  })

  it("logs to stderr only", () => {
    expect(stderr).toContain("stdio ready")
  })
})
