/**
 * Logs to stderr. stdout carries the JSON-RPC stream on the stdio transport,
 * so nothing else may write to it.
 */
export function log(...parts: unknown[]): void {
  process.stderr.write(`[lapis-mcp] ${parts.map((part) => (typeof part === "string" ? part : JSON.stringify(part))).join(" ")}\n`)
}
