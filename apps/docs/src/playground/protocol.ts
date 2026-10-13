/**
 * Message protocol between a page and the sandboxed playground frame
 * (`/playground/frame`, loaded in `<iframe sandbox="allow-scripts">`).
 *
 * The frame has an opaque origin, so the parent must post with `"*"`. Both
 * sides therefore check the sender window and a per-iframe nonce (passed in
 * the frame URL hash) and validate every message against a strict schema.
 * Anything that does not match is dropped.
 */

export const FRAME_PATH = "/playground/frame"
export const MAX_CODE_LENGTH = 200_000
const MAX_TEXT = 4_000
const MAX_CONSOLE_ARGS = 20

export type FrameTheme = "light" | "dark"
export type ConsoleLevel = "log" | "info" | "warn" | "error" | "debug"
const LEVELS: readonly ConsoleLevel[] = ["log", "info", "warn", "error", "debug"]

/** Parent -> frame. */
export type ParentMessage = { type: "code"; nonce: string; code: string; theme: FrameTheme }

/** Frame -> parent. */
export type FrameMessage =
  | { type: "ready"; nonce: string }
  | { type: "rendered"; nonce: string }
  | { type: "error"; nonce: string; message: string; line?: number }
  | { type: "height"; nonce: string; height: number }
  | { type: "console"; nonce: string; level: ConsoleLevel; args: string[] }

export function frameSrc(nonce: string) {
  return `${FRAME_PATH}#nonce=${nonce}`
}

export function nonceFromHash(hash: string): string | null {
  const match = /^#nonce=([A-Za-z0-9-]{8,64})$/.exec(hash)
  return match ? match[1]! : null
}

export function createNonce(): string {
  return crypto.randomUUID()
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** Exactly these keys, no extras. */
function hasKeys(value: Record<string, unknown>, required: string[], optional: string[] = []) {
  const keys = Object.keys(value)
  return (
    required.every((key) => key in value) &&
    keys.every((key) => required.includes(key) || optional.includes(key))
  )
}

const isText = (value: unknown, max = MAX_TEXT): value is string =>
  typeof value === "string" && value.length <= max

export function parseParentMessage(data: unknown, nonce: string): ParentMessage | null {
  if (!isRecord(data) || data.nonce !== nonce || data.type !== "code") return null
  if (!hasKeys(data, ["type", "nonce", "code", "theme"])) return null
  if (!isText(data.code, MAX_CODE_LENGTH)) return null
  if (data.theme !== "light" && data.theme !== "dark") return null
  return { type: "code", nonce, code: data.code, theme: data.theme }
}

export function parseFrameMessage(data: unknown, nonce: string): FrameMessage | null {
  if (!isRecord(data) || data.nonce !== nonce) return null
  switch (data.type) {
    case "ready":
    case "rendered":
      return hasKeys(data, ["type", "nonce"]) ? { type: data.type, nonce } : null
    case "error": {
      if (!hasKeys(data, ["type", "nonce", "message"], ["line"]) || !isText(data.message)) return null
      const { line } = data
      if (line !== undefined && !(Number.isInteger(line) && (line as number) > 0)) return null
      return line === undefined
        ? { type: "error", nonce, message: data.message }
        : { type: "error", nonce, message: data.message, line: line as number }
    }
    case "height": {
      const { height } = data
      if (!hasKeys(data, ["type", "nonce", "height"])) return null
      if (typeof height !== "number" || !Number.isFinite(height) || height < 0 || height > 100_000) return null
      return { type: "height", nonce, height }
    }
    case "console": {
      if (!hasKeys(data, ["type", "nonce", "level", "args"])) return null
      const { level, args } = data
      if (!LEVELS.includes(level as ConsoleLevel)) return null
      if (!Array.isArray(args) || args.length > MAX_CONSOLE_ARGS || !args.every((a) => isText(a))) return null
      return { type: "console", nonce, level: level as ConsoleLevel, args: args as string[] }
    }
    default:
      return null
  }
}

/** Stringifies console arguments for transport (bounded, cycle-safe). */
export function formatConsoleArg(value: unknown): string {
  if (typeof value === "string") return value.slice(0, MAX_TEXT)
  if (value instanceof Error) return `${value.name}: ${value.message}`.slice(0, MAX_TEXT)
  if (typeof value === "function") return `ƒ ${value.name || "anonymous"}()`
  if (typeof value === "symbol" || typeof value === "bigint") return value.toString()
  if (value === undefined) return "undefined"
  const seen = new WeakSet<object>()
  try {
    const json = JSON.stringify(value, (_key, v: unknown) => {
      if (typeof v === "object" && v !== null) {
        if (seen.has(v)) return "[Circular]"
        seen.add(v)
        if (typeof (v as { $$typeof?: unknown }).$$typeof === "symbol") return "[React element]"
        if (typeof Node !== "undefined" && v instanceof Node) return `[${v.nodeName}]`
      }
      if (typeof v === "function") return `ƒ ${(v as { name?: string }).name || "anonymous"}()`
      if (typeof v === "bigint") return v.toString()
      return v
    })
    return (json ?? String(value)).slice(0, MAX_TEXT)
  } catch {
    return String(value).slice(0, MAX_TEXT)
  }
}

export function consoleArgs(args: unknown[]): string[] {
  return args.slice(0, MAX_CONSOLE_ARGS).map(formatConsoleArg)
}

export function truncate(text: string, max = MAX_TEXT) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}
