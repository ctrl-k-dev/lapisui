"use client"

import * as React from "react"

export type CopyStatus = "idle" | "copied" | "error"

const COPIED_MS = 2000

/**
 * Internal: `useCopy` plus `attempt`, which counts results so that
 * `CopyAnnouncement` can announce the same one twice.
 */
export function useCopyAttempts() {
  const [result, setResult] = React.useState<{ status: CopyStatus; attempt: number }>({ status: "idle", attempt: 0 })
  const latest = React.useRef(0)
  const mounted = React.useRef(false)

  React.useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // `result` is a new object for every attempt, so a second copy restarts the timer.
  React.useEffect(() => {
    if (result.status !== "copied") return
    const timer = window.setTimeout(() => setResult({ ...result, status: "idle" }), COPIED_MS)
    return () => window.clearTimeout(timer)
  }, [result])

  const copy = React.useCallback(async (value: string): Promise<boolean> => {
    const id = ++latest.current
    setResult((last) => (last.status === "error" ? { ...last, status: "idle" } : last))
    let copied = true
    try {
      // `navigator.clipboard` is missing on plain-http origins, which throws here too.
      await navigator.clipboard.writeText(value)
    } catch {
      copied = false
    }
    if (mounted.current && id === latest.current) {
      setResult((last) => ({ status: copied ? "copied" : "error", attempt: last.attempt + 1 }))
    }
    return copied
  }, [])

  return { copy, ...result }
}

/**
 * Copies text to the clipboard and tracks whether that worked. `status` goes
 * back to `idle` 2 seconds after a copy; `error` stays until the next attempt.
 * `copy` never rejects: it resolves to whether the value was copied.
 */
export function useCopy(): { copy: (value: string) => Promise<boolean>; status: CopyStatus } {
  const { copy, status } = useCopyAttempts()
  return { copy, status }
}
