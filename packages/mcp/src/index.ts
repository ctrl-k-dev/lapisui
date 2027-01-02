/**
 * @ctrl-k/lapis-mcp: the Lapis design system as an MCP server.
 *
 * ```ts
 * import { createServer } from "@ctrl-k/lapis-mcp"
 * import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
 *
 * await createServer({ docsUrl: "https://lapis.example.com" }).connect(new StdioServerTransport())
 * ```
 */
export { createServer, serverInstructions, type ServerOptions } from "./server.ts"
export { startHttpServer, type HttpOptions } from "./http.ts"
export { createSearch, SEARCH_KINDS, type LapisSearch, type SearchHit, type SearchKind, type SearchOptions } from "./search.ts"
export { createReviewer, type Finding, type ReviewInput, type ReviewResult, type TopSuggestion } from "./review/index.ts"
export { DEFAULT_DOCS_URL, INDEX_PATH, docsUrl, loadIndex } from "./data.ts"
export type {
  Article,
  ArticleSection,
  ComponentEntry,
  Conventions,
  LapisIndex,
  PrimitiveToken,
  PropEntry,
  Rule,
  ScenarioEntry,
  SemanticToken,
  Severity,
} from "./data.ts"
