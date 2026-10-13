import { compressToEncodedURIComponent } from "lz-string"
import { describe, expect, it } from "vitest"

import {
  MAX_ENCODED_LENGTH,
  ShareError,
  decodeShare,
  encodeShare,
  readShareHash,
  sharePayloadFromHash,
  type DetailShare,
  type PlaygroundShare,
} from "./share"

const playground: PlaygroundShare = {
  v: 1,
  kind: "playground",
  code: 'import { Button } from "@ctrl-k/lapis"\n\nexport default function App() {\n  return <Button>Hi — ✓</Button>\n}\n',
  theme: "dark",
}

const detail: DetailShare = {
  v: 1,
  kind: "detail",
  slug: "button",
  scenario: "icon-button",
  props: { variant: "outline", disabled: true, size: 3 },
  theme: "light",
}

const raw = (value: unknown) => compressToEncodedURIComponent(JSON.stringify(value))

function reason(fn: () => unknown) {
  try {
    fn()
  } catch (error) {
    expect(error).toBeInstanceOf(ShareError)
    return (error as ShareError).reason
  }
  throw new Error("expected a ShareError")
}

describe("share links", () => {
  it("round-trips playground state", () => {
    expect(decodeShare(encodeShare(playground))).toEqual(playground)
  })

  it("round-trips detail state with props or code", () => {
    expect(decodeShare(encodeShare(detail))).toEqual(detail)
    const custom: DetailShare = { ...detail, props: undefined, code: "export default () => null" }
    delete custom.props
    expect(decodeShare(encodeShare(custom))).toEqual(custom)
  })

  it("produces a URL-safe payload that survives the hash", () => {
    const payload = encodeShare(playground)
    expect(payload).toMatch(/^[A-Za-z0-9+\-$]+$/)
    const result = readShareHash(`#s=${payload}`)
    expect(result).toEqual({ status: "ok", state: playground })
    expect(sharePayloadFromHash(`#x=1&s=${payload}`)).toBe(payload)
    expect(readShareHash("")).toEqual({ status: "none" })
  })

  it("drops unknown fields", () => {
    const state = decodeShare(raw({ ...playground, extra: "<script>" }))
    expect(state).toEqual(playground)
  })

  it("rejects tampered payloads", () => {
    const payload = encodeShare(playground)
    expect(reason(() => decodeShare(payload.slice(0, -12) + "zzzzzz"))).toMatch(/corrupt|invalid/)
    expect(reason(() => decodeShare("not-a-payload!"))).toBe("corrupt")
    expect(reason(() => decodeShare(raw("just a string")))).toBe("invalid")
    expect(reason(() => decodeShare(raw({ ...playground, v: 2 })))).toBe("version")
    expect(reason(() => decodeShare(raw({ ...playground, kind: "admin" })))).toBe("invalid")
    expect(reason(() => decodeShare(raw({ ...playground, theme: "neon" })))).toBe("invalid")
    expect(reason(() => decodeShare(raw({ ...playground, code: 42 })))).toBe("invalid")
    expect(reason(() => decodeShare(raw({ ...detail, slug: "../etc/passwd" })))).toBe("invalid")
    expect(reason(() => decodeShare(raw({ ...detail, props: { variant: { nested: true } } })))).toBe("invalid")
    const result = readShareHash("#s=garbage")
    expect(result.status).toBe("error")
  })

  it("rejects oversize payloads before decompressing", () => {
    expect(reason(() => decodeShare("A".repeat(MAX_ENCODED_LENGTH + 1)))).toBe("too-large")
  })

  it("refuses to encode state that would not fit in a link", () => {
    // Random text barely compresses.
    let code = ""
    let seed = 1
    while (code.length < 120_000) {
      seed = (seed * 16807) % 2147483647
      code += String.fromCharCode(33 + (seed % 90))
    }
    expect(reason(() => encodeShare({ ...playground, code }))).toBe("too-large")
  })
})
