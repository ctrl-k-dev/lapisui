/**
 * Shareable playground state, with no backend: the state is JSON, compressed
 * with lz-string into the URL hash (`#s=<payload>`). The hash never reaches a
 * server, so links work on any static host.
 *
 * Decoding is defensive: links come from strangers. Payloads are size-capped
 * before and after decompression, the version is checked and every field is
 * validated; anything else throws a `ShareError`.
 */
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string"

export const SHARE_VERSION = 1
/** Max length of the encoded `#s=` payload (about 50 KB). */
export const MAX_ENCODED_LENGTH = 50_000
/** Max length of the decompressed JSON, which bounds decompression bombs. */
export const MAX_DECODED_LENGTH = 200_000

export type ShareTheme = "light" | "dark" | "system"
export type SharedProps = Record<string, string | number | boolean>

export interface PlaygroundShare {
  v: 1
  kind: "playground"
  code: string
  theme: ShareTheme
}

export interface DetailShare {
  v: 1
  kind: "detail"
  slug: string
  scenario: string
  /** Control values (controls mode). */
  props?: SharedProps
  /** Edited code (custom mode). */
  code?: string
  theme: ShareTheme
}

export type ShareState = PlaygroundShare | DetailShare

export class ShareError extends Error {
  constructor(
    message: string,
    readonly reason: "too-large" | "corrupt" | "version" | "invalid"
  ) {
    super(message)
    this.name = "ShareError"
  }
}

const THEMES: readonly ShareTheme[] = ["light", "dark", "system"]
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/
const MAX_PROPS = 64

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function validProps(value: unknown): value is SharedProps {
  if (!isRecord(value)) return false
  const entries = Object.entries(value)
  if (entries.length > MAX_PROPS) return false
  return entries.every(
    ([key, v]) =>
      /^[A-Za-z_$][\w$]{0,63}$/.test(key) &&
      (typeof v === "boolean" ||
        (typeof v === "number" && Number.isFinite(v)) ||
        (typeof v === "string" && v.length <= 2_000))
  )
}

/** Returns a clean copy of `value` if it is a valid ShareState, else throws. */
export function parseShareState(value: unknown): ShareState {
  if (!isRecord(value)) throw new ShareError("Not a share object", "invalid")
  if (value.v !== SHARE_VERSION) throw new ShareError(`Unsupported share version: ${String(value.v)}`, "version")
  const theme = value.theme
  if (typeof theme !== "string" || !THEMES.includes(theme as ShareTheme)) {
    throw new ShareError("Invalid theme", "invalid")
  }

  if (value.kind === "playground") {
    if (typeof value.code !== "string") throw new ShareError("Missing code", "invalid")
    return { v: 1, kind: "playground", code: value.code, theme: theme as ShareTheme }
  }

  if (value.kind === "detail") {
    const { slug, scenario, props, code } = value
    if (typeof slug !== "string" || !ID.test(slug)) throw new ShareError("Invalid slug", "invalid")
    if (typeof scenario !== "string" || !ID.test(scenario)) throw new ShareError("Invalid scenario", "invalid")
    if (props !== undefined && !validProps(props)) throw new ShareError("Invalid props", "invalid")
    if (code !== undefined && typeof code !== "string") throw new ShareError("Invalid code", "invalid")
    const state: DetailShare = { v: 1, kind: "detail", slug, scenario, theme: theme as ShareTheme }
    if (props !== undefined) state.props = { ...(props as SharedProps) }
    if (code !== undefined) state.code = code
    return state
  }

  throw new ShareError("Unknown share kind", "invalid")
}

/** State -> URL-safe payload. Throws `ShareError("too-large")` past the cap. */
export function encodeShare(state: ShareState): string {
  const payload = compressToEncodedURIComponent(JSON.stringify(parseShareState(state)))
  if (payload.length > MAX_ENCODED_LENGTH) {
    throw new ShareError("This is too large to share as a link.", "too-large")
  }
  return payload
}

/** Payload -> validated state. Throws `ShareError` on anything unexpected. */
export function decodeShare(payload: string): ShareState {
  if (payload.length > MAX_ENCODED_LENGTH) throw new ShareError("Share link is too large", "too-large")
  let json: string | null
  try {
    json = decompressFromEncodedURIComponent(payload)
  } catch {
    json = null
  }
  if (!json) throw new ShareError("Share link is corrupt", "corrupt")
  if (json.length > MAX_DECODED_LENGTH) throw new ShareError("Share link is too large", "too-large")
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new ShareError("Share link is corrupt", "corrupt")
  }
  return parseShareState(parsed)
}

/**
 * The raw `s` payload from a location hash, or null. Parsed by hand: lz-string's
 * URI alphabet includes `+`, which URLSearchParams would turn into a space.
 */
export function sharePayloadFromHash(hash: string): string | null {
  const match = /(?:^#|&)s=([^&]*)/.exec(hash)
  return match ? match[1]! : null
}

export type ShareHashResult =
  | { status: "none" }
  | { status: "ok"; state: ShareState }
  | { status: "error"; error: ShareError }

/** Reads `#s=` from a hash. Never throws. */
export function readShareHash(hash: string): ShareHashResult {
  const payload = sharePayloadFromHash(hash)
  if (payload === null) return { status: "none" }
  try {
    return { status: "ok", state: decodeShare(payload) }
  } catch (error) {
    return {
      status: "error",
      error: error instanceof ShareError ? error : new ShareError("Share link is corrupt", "corrupt"),
    }
  }
}

/** Absolute URL for `path` (may include `?search`) carrying `state` in the hash. */
export function shareUrl(path: string, state: ShareState, origin = window.location.origin): string {
  return `${origin}${path}#s=${encodeShare(state)}`
}

/** Drops the hash from the address bar without a navigation (keeps router state). */
export function clearShareHash() {
  const { pathname, search } = window.location
  window.history.replaceState(window.history.state, "", pathname + search)
}

export const SHARE_OPEN_ERROR = "This link couldn't be opened"
