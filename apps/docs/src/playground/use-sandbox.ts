import { useEffect, useEffectEvent, useRef, useState } from "react"

import { createNonce, frameSrc, parseFrameMessage, type ConsoleLevel, type FrameTheme } from "./protocol"

export type SandboxStatus = "loading" | "compiling" | "ok" | "error"

export interface ConsoleEntry {
  id: number
  level: ConsoleLevel
  text: string
}

export interface SandboxError {
  message: string
  line?: number
}

const MAX_LOGS = 200

function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    if (Object.is(value, debounced)) return
    const timeout = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timeout)
  }, [value, delay, debounced])
  return debounced
}

/**
 * Drives one sandboxed preview frame: handshake, debounced code delivery,
 * status, errors, console output and content height. Spread `frameProps`
 * onto the `<iframe>` (see `SandboxFrame`).
 */
export function useSandbox({ code, theme, debounceMs = 250 }: { code: string; theme: FrameTheme; debounceMs?: number }) {
  const [nonce] = useState(createNonce)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  /** Increments on every `ready`, so a reloaded frame gets the code again. */
  const [session, setSession] = useState(0)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<SandboxError | null>(null)
  const [logs, setLogs] = useState<ConsoleEntry[]>([])
  const [height, setHeight] = useState<number | null>(null)
  const debounced = useDebounced(code, debounceMs)
  const sent = useRef<{ session: number; code: string } | null>(null)
  const logId = useRef(0)

  const append = useEffectEvent((level: ConsoleLevel, text: string) => {
    setLogs((current) => [...current, { id: ++logId.current, level, text }].slice(-MAX_LOGS))
  })

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      // The frame is sandboxed without allow-same-origin: its origin is opaque.
      if (event.source !== iframeRef.current?.contentWindow || event.origin !== "null") return
      const message = parseFrameMessage(event.data, nonce)
      if (!message) return
      switch (message.type) {
        case "ready":
          setSession((value) => value + 1)
          break
        case "rendered":
          setPending(false)
          setError(null)
          break
        case "error":
          setPending(false)
          setError({ message: message.message, line: message.line })
          append("error", message.line ? `${message.message} (line ${message.line})` : message.message)
          break
        case "height":
          setHeight(message.height)
          break
        case "console":
          append(message.level, message.args.join(" "))
          break
      }
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [nonce])

  useEffect(() => {
    const target = iframeRef.current?.contentWindow
    if (!session || !target) return
    const changed = sent.current?.session !== session || sent.current.code !== debounced
    if (changed) {
      sent.current = { session, code: debounced }
      setPending(true)
      setLogs([])
    }
    target.postMessage({ type: "code", nonce, code: debounced, theme }, "*")
  }, [session, debounced, theme, nonce])

  const status: SandboxStatus = !session
    ? "loading"
    : pending || debounced !== code
      ? "compiling"
      : error
        ? "error"
        : "ok"

  return {
    status,
    error,
    logs,
    clearLogs: () => setLogs([]),
    height,
    frameProps: {
      ref: iframeRef,
      src: frameSrc(nonce),
      sandbox: "allow-scripts",
      allow: "clipboard-write",
    },
  }
}
