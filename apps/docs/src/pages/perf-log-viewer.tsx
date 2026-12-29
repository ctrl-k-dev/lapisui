import { useEffect, useMemo, useRef, type CSSProperties } from "react"
import { useSearchParams } from "react-router"

import { LogViewer, type LogViewerHandle } from "@ctrl-k/lapis-react/components/log-viewer"
import { useLogStore } from "@ctrl-k/lapis-react/hooks/use-log-store"
import type { LogStore } from "@ctrl-k/lapis-react/lib/log-store"

import { largeLogChunks, longWordsLog, wrapLog } from "@/lib/log-fixtures"

/** What the e2e performance test reads from `window.__logPerf`. */
export interface LogPerfHandle {
  store: LogStore
  viewer: LogViewerHandle | null
  lines: number
  /** `performance.now()` when generation and ingest began. */
  startedAt: number
  /** Milliseconds from start until every line was indexed, or `null` while loading. */
  ingestMs: number | null
}

declare global {
  interface Window {
    __logPerf?: LogPerfHandle
  }
}

/** Yields the generated chunks with a macrotask gap between them, so no single task is long. */
async function* generate(lines: number): AsyncGenerator<string> {
  for (const chunk of largeLogChunks(1, lines, 20_000)) {
    yield chunk
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
  }
}

/**
 * Test route for the LogViewer performance suite, not linked from the docs:
 * `/perf/log-viewer?lines=1000000&wrap=off|char|word&fixture=large|wrap|words`.
 * `large` generates `lines` lines from a seed and streams them in; `wrap`
 * loads the small wrap fixture (URLs, JSON, CJK) for the height check, and
 * `words` lines whose word-wrapped height is never the estimated one.
 */
export function PerfLogViewerPage() {
  const [params] = useSearchParams()
  const lines = Math.max(1, Number(params.get("lines") ?? 1_000_000))
  const wrapParam = params.get("wrap")
  const wrap = wrapParam === "char" || wrapParam === "word" ? wrapParam : "off"
  const fixtureParam = params.get("fixture")
  const fixture = fixtureParam === "wrap" || fixtureParam === "words" ? fixtureParam : "large"
  const width = params.get("width")

  const source = useMemo(() => (fixture === "large" ? generate(lines) : null), [fixture, lines])
  const store = useLogStore({
    source,
    text: fixture === "wrap" ? wrapLog(5) : fixture === "words" ? longWordsLog() : undefined,
  })
  const viewer = useRef<LogViewerHandle>(null)

  useEffect(() => {
    const perf: LogPerfHandle = {
      store,
      get viewer() {
        return viewer.current
      },
      lines: fixture === "wrap" ? 40 : fixture === "words" ? 20_000 : lines,
      startedAt: performance.now(),
      ingestMs: null,
    }
    window.__logPerf = perf
    const check = () => {
      if (perf.ingestMs === null && store.mirror.lineCount >= perf.lines && store.mirror.ingest.idle) {
        perf.ingestMs = performance.now() - perf.startedAt
      }
    }
    check()
    const off = store.subscribe(check)
    return () => {
      off()
      delete window.__logPerf
    }
  }, [store, fixture, lines])

  return (
    <main data-testid="perf-stage" className="flex h-svh items-start justify-center bg-background p-4">
      <div
        className="h-full w-full max-w-(--perf-w)"
        style={{ "--perf-w": width ? `${Number(width)}px` : "none" } as CSSProperties}
      >
        <LogViewer
          ref={viewer}
          store={store}
          label="Large log"
          locale="en-US"
          defaultLayout="compact"
          defaultWrap={wrap}
          defaultFollow={false}
        />
      </div>
    </main>
  )
}
