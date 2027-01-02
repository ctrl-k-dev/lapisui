#!/usr/bin/env node
/**
 * `lapis-mcp`: the Lapis MCP server. stdio by default; `--http` serves
 * Streamable HTTP. Logs go to stderr only.
 */
import { parseArgs } from "node:util"

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"

import { DEFAULT_DOCS_URL, loadIndex } from "./data.ts"
import { startHttpServer } from "./http.ts"
import { log } from "./log.ts"
import { createServer } from "./server.ts"

const HELP = `lapis-mcp: MCP server for the Lapis design system

Usage:
  lapis-mcp                      stdio transport (for Claude Code, Cursor, VS Code, Codex)
  lapis-mcp --http [--port 3333] [--host 127.0.0.1]
                                 Streamable HTTP at http://<host>:<port>/mcp

Options:
  --docs-url <url>  Docs site for links (default: $LAPIS_DOCS_URL or ${DEFAULT_DOCS_URL})
  -h, --help        Show this help
  -v, --version     Show the Lapis version the index was built from
`

const { values } = parseArgs({
  options: {
    http: { type: "boolean", default: false },
    port: { type: "string", default: process.env.PORT ?? "3333" },
    host: { type: "string", default: "127.0.0.1" },
    "docs-url": { type: "string" },
    help: { type: "boolean", short: "h", default: false },
    version: { type: "boolean", short: "v", default: false },
  },
  strict: true,
})

if (values.help) {
  process.stdout.write(HELP)
  process.exit(0)
}

const index = loadIndex()

if (values.version) {
  process.stdout.write(`${index.library.name} ${index.library.version} (index ${index.generatedAt})\n`)
  process.exit(0)
}

const docsUrl = values["docs-url"] ?? process.env.LAPIS_DOCS_URL ?? DEFAULT_DOCS_URL
const summary = `${index.components.length} components, ${index.articles.length} articles, ${index.rules.length} rules; docs at ${docsUrl}`

if (values.http) {
  const port = Number(values.port)
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    log(`invalid --port: ${values.port}`)
    process.exit(1)
  }
  await startHttpServer({ index, docsUrl, port, host: values.host })
  log(`listening on http://${values.host}:${port}/mcp (${summary})`)
} else {
  const server = createServer({ index, docsUrl })
  await server.connect(new StdioServerTransport())
  log(`stdio ready (${summary})`)
}
