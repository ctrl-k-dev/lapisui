import { createServer as createHttpServer, type IncomingMessage, type Server } from "node:http"

import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js"

import { log } from "./log.ts"
import { createServer, type ServerOptions } from "./server.ts"

export interface HttpOptions extends ServerOptions {
  port?: number
  host?: string
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  const body = Buffer.concat(chunks).toString("utf8")
  return body ? JSON.parse(body) : undefined
}

/**
 * Serves MCP over Streamable HTTP at `/mcp`, stateless: every POST gets a fresh
 * server and transport (the index and search are shared). Binds to 127.0.0.1
 * unless `host` says otherwise.
 */
export function startHttpServer({ port = 3333, host = "127.0.0.1", ...options }: HttpOptions = {}): Promise<Server> {
  const http = createHttpServer(async (req, res) => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`)
    if (url.pathname !== "/mcp") {
      res.writeHead(404, { "content-type": "text/plain" }).end("Lapis MCP: POST /mcp\n")
      return
    }
    if (req.method !== "POST") {
      res
        .writeHead(405, { "content-type": "application/json", allow: "POST" })
        .end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed (stateless server)." }, id: null }))
      return
    }
    try {
      const body = await readJson(req)
      const server = createServer(options)
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined })
      res.on("close", () => {
        void transport.close()
        void server.close()
      })
      await server.connect(transport)
      await transport.handleRequest(req, res, body)
    } catch (error) {
      log("http error:", (error as Error).message)
      if (!res.headersSent) {
        res
          .writeHead(400, { "content-type": "application/json" })
          .end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32700, message: (error as Error).message }, id: null }))
      }
    }
  })
  return new Promise((resolve, reject) => {
    http.once("error", reject)
    http.listen(port, host, () => resolve(http))
  })
}
