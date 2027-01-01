"use client"

import * as React from "react"
import { useVirtualizer, type Virtualizer } from "@tanstack/react-virtual"
import { cn } from "cn"
import {
  ArrowDownIcon,
  CaseSensitiveIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CircleXIcon,
  CopyIcon,
  EllipsisIcon,
  KeyboardIcon,
  ListFilterIcon,
  MinusIcon,
  PlusIcon,
  RegexIcon,
  Rows3Icon,
  SearchIcon,
  WholeWordIcon,
  WrapTextIcon,
  XIcon,
  ArrowDownToLineIcon,
  type LucideIcon,
} from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { toggleVariants } from "@ctrl-k/lapis-react/components/toggle"
import { useLogStore } from "@ctrl-k/lapis-react/hooks/use-log-store"
import { stripAnsi, type AnsiMode } from "@ctrl-k/lapis-react/lib/log-ansi"
import {
  MARKER_LABELS,
  markerKind,
  type LogLevel,
  type LogLevelFilter,
  type LogMarkerKind,
  type LogMarkerRule,
  type LogSearchOptions,
} from "@ctrl-k/lapis-react/lib/log-chunk"
import { LogHeights, outward, type LogWrap } from "@ctrl-k/lapis-react/lib/log-heights"
import type { CellFormat, LogFields } from "@ctrl-k/lapis-react/lib/log-json"
import {
  createKeyMatcher,
  keyLabel,
  resolveKeymap,
  type LogViewerAction,
  type LogViewerKeymap,
  type LogViewerKeymapOverrides,
} from "@ctrl-k/lapis-react/lib/log-keymap"
import type { LogMirror } from "@ctrl-k/lapis-react/lib/log-mirror"
import {
  ansiOffsetMap,
  mapMatches,
  rangesFor,
  setMatchRanges,
  supportsHighlights,
} from "@ctrl-k/lapis-react/lib/log-paint"
import {
  countThrottleMs,
  createScaledScroller,
  maxVirtual,
  scrollScale,
  type ScaledScroller,
} from "@ctrl-k/lapis-react/lib/log-scroll"
import type { LogStore } from "@ctrl-k/lapis-react/lib/log-store"
import {
  formatCompact,
  formatNumber,
  GROUP_LABEL,
  KIND_COLOR,
  KIND_ICON,
  LEVEL_GROUPS,
  levelCounts,
  LogViewerContext,
  px,
  toggleLevel,
  useLogViewer,
  useSearchInputRef,
  type ContentApi,
  type CurrentMatch,
  type LevelGroup,
  type LogViewerContextValue,
  WRAP_LABEL,
  WRAP_ORDER,
} from "@ctrl-k/lapis-react/lib/log-viewer-context"
import {
  configKey,
  createLineTokenizer,
  TokenCache,
  type HighlightRule,
  type RenderRun,
} from "@ctrl-k/lapis-react/lib/log-tokenize"
import {
  columnsPerRow,
  measureColumns,
} from "@ctrl-k/lapis-react/lib/log-wrap"
import type { WordWrapper } from "@ctrl-k/lapis-react/lib/log-wrap-word"
import { useLabelTooltip } from "@ctrl-k/lapis-react/lib/use-label-tooltip"

// Bundlers replace this; Lapis does not depend on Node types.
declare const process: { env: { NODE_ENV?: string } }
const DEV = process.env.NODE_ENV !== "production"

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

/** Row density. `compact`: tight rows. `inline`: roomier rows, stack traces grouped under their first line. */
type LogLayout = "compact" | "inline"

/** Structured log format. `auto` sniffs the first lines. */
type LogFormat = "auto" | "text" | "jsonl" | "logfmt"

/** One column of the JSON-lines grid (design doc 6.7). */
interface LogColumn {
  /** Dotted path with array indexes (`user.id`, `items[0].sku`); key name for logfmt. */
  path: string
  header: string
  /** @default "text" */
  format?: CellFormat
  /** Fixed width in `ch` or `px` (`"12ch"`, `"120px"`). The last column without a width fills the rest. */
  width?: string
  /** @default "start" */
  align?: "start" | "end"
}

/** What `parseLine` returns for a visible row. */
interface LogLineParts {
  level?: LogLevel
  timestamp?: unknown
  message?: string
}

/** Where ⌘F / Ctrl+F opens viewer search. */
type LogCaptureFind = "viewer" | "page" | false

/** The imperative handle (`ref`). Line numbers are the 1-based numbers people see. */
interface LogViewerHandle {
  /** Scrolls a line into view and makes it the active line. */
  scrollToLine(line: number, align?: "start" | "center" | "end" | "auto"): void
  /** Opens search and runs a query at once (no debounce). */
  search(query: string, options?: LogSearchOptions): void
  /**
   * Jumps to the next (`direction` 1) or previous (-1) problem of the given
   * kinds (failures, exceptions, errors and app markers by default).
   * Returns the line number, or -1 if there is none.
   */
  nextProblem(kinds?: LogMarkerKind | readonly LogMarkerKind[], direction?: 1 | -1): number
  /** The selected line range, inclusive, or `null`. */
  getSelection(): { start: number; end: number } | null
  /** Copies the selected lines (or the active line) as plain text. */
  copySelection(): Promise<void>
}

/** Exactly one source: `text`, `lines` or a `store` from `useLogStore`. */
type LogViewerSource =
  | { text: string; lines?: never; store?: never }
  | { lines: readonly string[]; text?: never; store?: never }
  | { store: LogStore; text?: never; lines?: never }

interface LogViewerOptions {
  /** Accessible name of the log grid. @default "Log" */
  label?: string
  layout?: LogLayout
  /** @default "inline" up to 1M lines, "compact" above */
  defaultLayout?: LogLayout
  onLayoutChange?: (layout: LogLayout) => void
  wrap?: LogWrap
  /** @default "off" ("char" when the viewer is under 480px wide) */
  defaultWrap?: LogWrap
  onWrapChange?: (wrap: LogWrap) => void
  /** `fill`: fills its parent. `content`: grows with content up to `maxHeight`. @default "fill" */
  height?: "fill" | "content"
  /** CSS length for `height="content"`. @default "24rem" */
  maxHeight?: string | number
  /** @default true */
  showLineNumbers?: boolean
  /** Timestamp column for structured lines or `parseLine`. Hidden below 480px. Default: shown when there are timestamps. */
  showTimestamps?: boolean
  /** Keep the newest line in view as lines arrive. */
  follow?: boolean
  /** @default true for a `store`, false for `text` and `lines` */
  defaultFollow?: boolean
  onFollowChange?: (follow: boolean) => void
  /** Highlight rules: plain data, compared by value. */
  highlights?: readonly HighlightRule[]
  /** App marker rules, evaluated in the engine. */
  markers?: readonly LogMarkerRule[]
  /** Built-in problem detectors: all, none, or a list. @default true */
  detectors?: boolean | readonly LogMarkerKind[]
  /** Opt-in pattern colouring for plain logs. @default false */
  syntax?: boolean
  /** JSON-lines grid columns (design doc 6.7). */
  columns?: readonly LogColumn[]
  /** The active line (1-based). */
  activeLine?: number
  defaultActiveLine?: number
  onActiveLineChange?: (line: number) => void
  /** @default "theme" */
  ansi?: AnsiMode
  /**
   * Parses a visible row (main thread, visible rows only). Level filters and
   * markers still use the engine's built-in level sniff.
   */
  parseLine?: (text: string) => LogLineParts | null | undefined
  /** @default "viewer" */
  captureFind?: LogCaptureFind
  /** Single-key shortcuts (`j`, `]`, `f`, …). Navigation keys always work. @default true */
  keyboardShortcuts?: boolean
  /** Overrides or adds key bindings. */
  keymap?: LogViewerKeymapOverrides
  /** Longer lines render truncated in `wrap="off"`, with a chip to expand. @default 10000 */
  maxRenderedLineLength?: number
  /** @default "auto" */
  format?: LogFormat
  /** Field names for structured lines. */
  fields?: LogFields
  /** Worker factory for the engine (`text`/`lines` only). */
  engine?: (() => Worker) | false
  /** Keep at least this many recent lines (`text`/`lines` only). */
  maxLines?: number
  /** Keep at least this many recent bytes (`text`/`lines` only). */
  maxBytes?: number
  /** Search stops after this many matches. @default 1,000,000 */
  maxMatches?: number
  /** A hover/focus toolbar for the active row (`line` is 1-based). */
  lineActions?: (line: number) => React.ReactNode
  /** An extra gutter column (`line` is 1-based), `gutterWidth` px wide. */
  renderGutter?: (line: number) => React.ReactNode
  /** Width of the `renderGutter` column in px. @default 24 */
  gutterWidth?: number
  /** Stream, worker and search errors. */
  onError?: (error: Error) => void
  /** Rows rendered on the server and before the engine starts. @default 100 */
  initialLines?: number
  /** Announce "N new lines" every 5 s while follow is paused. @default true */
  announceNewLines?: boolean
  /**
   * Announced when the level filter, "show only matching lines" or its context
   * changes the lines shown. `contextLines` is set while only matches show.
   * @default "1,204 lines shown", "No lines match the filter"
   */
  filterStatusLabel?: (shown: number, contextLines?: number) => string
  /** Locale for numbers and times. */
  locale?: string
  /** Imperative handle. */
  ref?: React.Ref<LogViewerHandle>
}

type LogViewerProps = LogViewerSource &
  LogViewerOptions &
  Omit<React.ComponentProps<"div">, "children" | "onError" | "ref"> & {
    /** Parts to compose. Without children the default composition renders. */
    children?: React.ReactNode
  }

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const KIND_ORDER: readonly LogMarkerKind[] = [
  "build-failed",
  "test-failed",
  "exception",
  "error",
  "warning",
  "custom",
]
/** Kinds `]` and `[` move between. */
const PROBLEM_KINDS: readonly LogMarkerKind[] = [
  "build-failed",
  "test-failed",
  "exception",
  "error",
  "custom",
]
const LEVEL_NAME: Record<LogLevel, string> = {
  trace: "Trace",
  debug: "Debug",
  info: "Info",
  warn: "Warning",
  error: "Error",
  fatal: "Fatal",
}
/** The problem kind whose icon stands for a level. */
const LEVEL_KIND: Partial<Record<LogLevel, LogMarkerKind>> = { warn: "warning", error: "error", fatal: "error" }

const GROUP_LEVELS: Record<LevelGroup, readonly LogLevelFilter[]> = {
  error: ["error", "fatal"],
  warn: ["warn"],
  info: ["info", "none"],
  debug: ["debug", "trace"],
}
const NARROW_PX = 480
const WORD_RADIUS = 2_000
const COPY_LIMIT = 1_000_000

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */


const useIsoLayoutEffect = typeof document !== "undefined" ? React.useLayoutEffect : React.useEffect

function useControllable<T>(
  value: T | undefined,
  defaultValue: T | undefined,
  onChange?: (value: T) => void,
): [T | undefined, (next: T) => void] {
  const [inner, setInner] = React.useState<T | undefined>(defaultValue)
  const controlled = value !== undefined
  const onChangeRef = React.useRef(onChange)
  useIsoLayoutEffect(() => {
    onChangeRef.current = onChange
  })
  const set = React.useCallback(
    (next: T) => {
      if (!controlled) setInner(next)
      onChangeRef.current?.(next)
    },
    [controlled],
  )
  return [controlled ? value : inner, set]
}


function formatBytes(bytes: number, locale?: string): string {
  const units = ["B", "kB", "MB", "GB"]
  let v = bytes
  let u = 0
  while (v >= 1000 && u < units.length - 1) {
    v /= 1000
    u++
  }
  const digits = u === 0 || v >= 100 ? 0 : 1
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(v)} ${units[u]}`
}

function lowerBound(a: Int32Array, v: number): number {
  let lo = 0
  let hi = a.length
  while (lo < hi) {
    const m = (lo + hi) >>> 1
    if (a[m] < v) lo = m + 1
    else hi = m
  }
  return lo
}

function cssLengthToPx(width: string | undefined, advance: number): number | null {
  if (!width) return null
  const m = /^(\d+(?:\.\d+)?)(ch|px)$/.exec(width.trim())
  if (!m) return null
  const n = Number(m[1])
  return m[2] === "ch" ? Math.ceil(n * advance) : n
}

/** Width of one monospace digit, measured once per font from a canvas. */
function measureAdvance(font: string, fallback: number): number {
  if (typeof document === "undefined") return fallback
  try {
    const ctx = document.createElement("canvas").getContext("2d")
    if (!ctx) return fallback
    ctx.font = font
    const w = ctx.measureText("0".repeat(100)).width / 100
    return w > 0 ? w : fallback
  } catch {
    return fallback
  }
}

const CONTINUATION = /^(?:\s+\S|at |Caused by:|\.\.\. \d+ more)/

/** JSON and logfmt parsing, loaded only for structured logs. */
type JsonModule = typeof import("@ctrl-k/lapis-react/lib/log-json")
let jsonModule: JsonModule | null = null
const loadJson = () =>
  import("@ctrl-k/lapis-react/lib/log-json").then((m) => {
    jsonModule = m
    return m
  })

/** Cheap pre-check before loading the parsers: could the first lines be JSON or logfmt? */
function mayBeStructured(mirror: LogMirror): boolean {
  const n = Math.min(mirror.lineCount, 20)
  for (let i = 0; i < n; i++) {
    const text = mirror.getLine(mirror.firstLine + i).trimStart()
    if (text.startsWith("{") || /^[\w.-]+=/.test(text)) return true
  }
  return false
}

function sniffFormat(mirror: LogMirror, { parseJsonLine, parseLogfmt }: JsonModule): "text" | "jsonl" | "logfmt" {
  const first = mirror.firstLine
  const n = Math.min(mirror.lineCount, 20)
  let json = 0
  let logfmt = 0
  let seen = 0
  for (let i = 0; i < n; i++) {
    const text = mirror.getLine(first + i)
    if (!text.trim()) continue
    seen++
    if (parseJsonLine(text)) json++
    else {
      const rec = parseLogfmt(text)
      if (rec && Object.keys(rec).length >= 2 && ("level" in rec || "msg" in rec || "lvl" in rec)) logfmt++
    }
  }
  if (seen === 0) return "text"
  if (json * 2 >= seen) return "jsonl"
  if (logfmt * 2 >= seen) return "logfmt"
  return "text"
}

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */


/* ------------------------------------------------------------------ */
/* Root                                                                */
/* ------------------------------------------------------------------ */

/**
 * A virtualized log viewer for build output, server logs and traces. Pass
 * exactly one of `text`, `lines` or `store` (from `useLogStore`). Without
 * children it renders the default composition: toolbar, content, overview
 * ruler, search and status bar.
 */
function LogViewer(props: LogViewerProps) {
  const {
    text,
    lines,
    store: storeProp,
    children,
    className,
    label = "Log",
    layout: layoutProp,
    defaultLayout,
    onLayoutChange,
    wrap: wrapProp,
    defaultWrap,
    onWrapChange,
    height = "fill",
    maxHeight = "24rem",
    showLineNumbers = true,
    showTimestamps,
    follow: followProp,
    defaultFollow,
    onFollowChange,
    highlights,
    markers,
    detectors,
    syntax = false,
    columns,
    activeLine: activeLineProp,
    defaultActiveLine,
    onActiveLineChange,
    ansi = "theme",
    parseLine,
    captureFind = "viewer",
    keyboardShortcuts = true,
    keymap: keymapProp,
    maxRenderedLineLength = 10_000,
    format: formatProp = "auto",
    fields,
    engine,
    maxLines,
    maxBytes,
    maxMatches,
    lineActions,
    renderGutter,
    gutterWidth = 24,
    onError,
    initialLines = 100,
    announceNewLines = true,
    filterStatusLabel,
    locale,
    ref,
    onKeyDownCapture,
    ...rest
  } = props

  const id = React.useId().replace(/:/g, "")

  // --- store ---
  const joined = React.useMemo(() => (lines ? lines.join("\n") : undefined), [lines])
  const sourceText = storeProp ? undefined : (text ?? joined ?? "")
  const engineOptions = React.useMemo(() => {
    const o: { markers?: readonly LogMarkerRule[]; detectors?: boolean | readonly LogMarkerKind[]; maxLines?: number; maxBytes?: number; maxMatches?: number } = {}
    if (markers !== undefined) o.markers = markers
    if (detectors !== undefined) o.detectors = detectors
    if (maxLines !== undefined) o.maxLines = maxLines
    if (maxBytes !== undefined) o.maxBytes = maxBytes
    if (maxMatches !== undefined) o.maxMatches = maxMatches
    return o
  }, [markers, detectors, maxLines, maxBytes, maxMatches])
  const internal = useLogStore(storeProp ? {} : { text: sourceText, engine, ...engineOptions })
  const store = storeProp ?? internal
  const mirror = store.mirror
  const version = React.useSyncExternalStore(store.subscribe, store.getSnapshot, () => 0)

  // Engine options for an app's own store, compared by value.
  const optionsKey = JSON.stringify([
    markers?.map((r) => [typeof r.match === "string" ? r.match : `/${r.match.source}/${r.match.flags}`, r.label]),
    detectors,
    maxMatches,
  ])
  React.useEffect(() => {
    if (!storeProp) return
    const o: Parameters<LogStore["setOptions"]>[0] = {}
    if (markers !== undefined) o.markers = markers
    if (detectors !== undefined) o.detectors = detectors
    if (maxMatches !== undefined) o.maxMatches = maxMatches
    if (Object.keys(o).length) storeProp.setOptions(o)
    // `optionsKey` covers the options by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeProp, optionsKey])

  const onErrorRef = React.useRef(onError)
  onErrorRef.current = onError
  React.useEffect(() => store.onError((e) => onErrorRef.current?.(e)), [store])

  // Dev: a huge `text` that keeps changing should be a store.
  const textChanges = React.useRef(0)
  React.useEffect(() => {
    if (!DEV || sourceText === undefined || sourceText.length < 2_000_000) return
    textChanges.current++
    if (textChanges.current === 3) {
      console.warn(
        "LogViewer: `text` is a new multi-megabyte string on each render, so the whole log is re-indexed every time. " +
          "Use `useLogStore()` and `store.append(chunk)` for logs that grow.",
      )
    }
  }, [sourceText])
  React.useEffect(() => {
    if (DEV && parseLine && !columns) {
      console.warn(
        "LogViewer: `parseLine` runs on the main thread for visible rows only. Level filters and problem markers still use the engine's built-in level sniff.",
      )
    }
    // Warn once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // --- format ---
  // The JSON/logfmt parsers load on demand: for an explicit structured
  // format, a `parseLine` (its timestamps), or when the first lines look
  // structured. Until they arrive the log renders as text.
  const [json, setJson] = React.useState<JsonModule | null>(jsonModule)
  const [sniffed, setSniffed] = React.useState<"text" | "jsonl" | "logfmt" | null>(null)
  const sniffReady = mirror.lineCount >= 20 || mirror.ingest.idle
  const needJson =
    formatProp === "jsonl" ||
    formatProp === "logfmt" ||
    !!parseLine ||
    (formatProp === "auto" && sniffed === null && mirror.lineCount > 0 && sniffReady && mayBeStructured(mirror))
  React.useEffect(() => {
    if (json || !needJson) return
    let alive = true
    loadJson().then(
      (m) => alive && setJson(m),
      (error) => console.error("LogViewer: the JSON parser failed to load.", error),
    )
    return () => {
      alive = false
    }
  }, [json, needJson])
  React.useEffect(() => {
    if (formatProp !== "auto") return
    if (mirror.lineCount === 0) {
      if (sniffed !== null) setSniffed(null)
      return
    }
    if (sniffed !== null || !sniffReady) return
    if (!mayBeStructured(mirror)) setSniffed("text")
    else if (json) setSniffed(sniffFormat(mirror, json))
  }, [formatProp, mirror, version, sniffed, sniffReady, json])
  const format = !json ? "text" : formatProp === "auto" ? (sniffed ?? "text") : formatProp

  // --- container width (reflow) ---
  const rootRef = React.useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = React.useState(false)
  useIsoLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const check = () => {
      const w = el.clientWidth
      setNarrow(w > 0 && w < NARROW_PX)
    }
    check()
    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // --- view settings ---
  const [layoutValue, setLayout] = useControllable(layoutProp, defaultLayout, onLayoutChange)
  const layout = layoutValue ?? (mirror.lineCount > 1_000_000 ? "compact" : "inline")
  const [wrapValue, setWrap] = useControllable(wrapProp, defaultWrap, onWrapChange)
  const wrap = wrapValue ?? (narrow ? "char" : "off")
  const [followValue, setFollowValue] = useControllable(followProp, defaultFollow ?? !!storeProp, onFollowChange)
  const follow = followValue ?? false
  // View size when follow was paused (-1: never paused), for the "N new lines" pill.
  const [pausedAt, setPausedAt] = React.useState(-1)
  const setFollow = React.useCallback(
    (next: boolean) => {
      if (!next) setPausedAt(store.mirror.viewSize)
      setFollowValue(next)
    },
    [setFollowValue, store],
  )

  // Active line: absolute 0-based inside, 1-based in the API.
  const [activeValue, setActiveValue] = useControllable(
    activeLineProp === undefined ? undefined : activeLineProp - 1,
    defaultActiveLine === undefined ? -1 : defaultActiveLine - 1,
    onActiveLineChange ? (line: number) => onActiveLineChange(line + 1) : undefined,
  )
  const activeLine = activeValue ?? -1
  const activeRef = React.useRef(activeLine)
  activeRef.current = activeLine
  const setActiveLine = React.useCallback(
    (line: number) => {
      if (line !== activeRef.current) setActiveValue(line)
    },
    [setActiveValue],
  )
  const [selection, setSelection] = React.useState<{ anchor: number; focus: number } | null>(null)
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false)

  // --- announcements (one polite status region, throttled) ---
  const [status, setStatus] = React.useState("")
  const lastAnnounce = React.useRef(new Map<string, number>())
  const announce = React.useCallback((message: string, key = "default", minIntervalMs = 0) => {
    const now = Date.now()
    const last = lastAnnounce.current.get(key) ?? -Infinity
    if (minIntervalMs > 0 && now - last < minIntervalMs) return
    lastAnnounce.current.set(key, now)
    // A repeated message is changed slightly so screen readers say it again.
    setStatus((prev) => (prev === message ? `${message} ` : message))
  }, [])

  // --- content api, shared by parts ---
  const apiRef = React.useRef<ContentApi | null>(null)
  const scrollListeners = React.useMemo(() => new Set<() => void>(), [])
  const searchInputRef = React.useRef<HTMLInputElement | null>(null)

  const jumpToLine = React.useCallback(
    (line: number) => {
      setActiveLine(line)
      apiRef.current?.scrollToLine(line, "center", true)
    },
    [setActiveLine],
  )

  // --- search ---
  const [searchOpen, setSearchOpenState] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [searchOptions, setSearchOptions] = React.useState<LogSearchOptions>({})
  const [onlyMatches, setOnlyMatches] = React.useState(false)
  const [contextLines, setContextLines] = React.useState(0)
  const [current, setCurrent] = React.useState<CurrentMatch | null>(null)
  const sentSearch = React.useRef<string>("")
  const runSearch = React.useCallback(
    (q: string, options: LogSearchOptions) => {
      const key = JSON.stringify([q, options.caseSensitive, options.wholeWord, options.regex])
      if (key === sentSearch.current) return
      sentSearch.current = key
      setCurrent(null)
      if (q) store.search(q, options)
      else store.clearSearch()
    },
    [store],
  )
  React.useEffect(() => {
    const t = setTimeout(() => runSearch(query, searchOptions), 120)
    return () => clearTimeout(t)
  }, [query, searchOptions, runSearch])
  const setSearchOpen = React.useCallback(
    (open: boolean) => {
      setSearchOpenState(open)
      if (open) {
        requestAnimationFrame(() => {
          searchInputRef.current?.focus()
          searchInputRef.current?.select()
        })
      } else {
        setQuery("")
        setOnlyMatches(false)
        runSearch("", {})
        apiRef.current?.focus()
      }
    },
    [runSearch],
  )

  const goToMatch = React.useCallback(
    (dir: 1 | -1) => {
      const count = mirror.matchCount
      if (count === 0) return
      const runs = mirror.matches
      let index: number
      if (!current) {
        const from = activeRef.current >= 0 ? activeRef.current : 0
        index = mirror.matchIndexAt(from)
        if (dir === -1) index--
      } else {
        let i = mirror.matchIndexAt(current.line)
        while (i < count && runs[i * 3] === current.line && runs[i * 3 + 1] < current.start) i++
        index = i + (runs[i * 3] === current.line && runs[i * 3 + 1] === current.start ? dir : dir === 1 ? 0 : -1)
      }
      index = ((index % count) + count) % count
      const line = runs[index * 3]
      setCurrent({ line, start: runs[index * 3 + 1], end: runs[index * 3 + 2] })
      setActiveLine(line)
      apiRef.current?.scrollToLine(line, "center", true)
      announce(
        `Match ${formatNumber(index + 1, locale)} of ${formatNumber(count, locale)}${mirror.search.capped ? "+" : ""}, line ${formatNumber(line + 1, locale)}`,
        "match",
      )
    },
    [mirror, current, setActiveLine, announce, locale],
  )

  // First match after typing: jump to the first one at or after the active line.
  React.useEffect(() => {
    if (!query || current || mirror.matchCount === 0) return
    const from = activeRef.current >= 0 ? activeRef.current : 0
    let index = mirror.matchIndexAt(from)
    if (index >= mirror.matchCount) index = 0
    const runs = mirror.matches
    const line = runs[index * 3]
    setCurrent({ line, start: runs[index * 3 + 1], end: runs[index * 3 + 2] })
    setActiveLine(line)
    apiRef.current?.scrollToLine(line, "center", true)
  }, [query, current, mirror, version, setActiveLine])

  // Search announcements.
  const searchState = mirror.search
  React.useEffect(() => {
    if (!query) return
    if (searchState.error) announce(searchState.error, "search")
    else if (searchState.done) {
      announce(
        searchState.count === 0
          ? "No matches"
          : `${formatNumber(searchState.count, locale)}${searchState.capped ? "+" : ""} ${searchState.count === 1 ? "match" : "matches"}`,
        "search",
      )
    } else announce(`Searching, ${formatNumber(searchState.count, locale)} matches so far`, "search-progress", 1000)
  }, [query, searchState.gen, searchState.done, searchState.error, searchState.count, searchState.capped, announce, locale])

  // --- filters ---
  const [levels, setLevels] = React.useState<readonly LevelGroup[]>(LEVEL_GROUPS)
  React.useEffect(() => {
    const levelFilter = levels.length === LEVEL_GROUPS.length ? null : levels.flatMap((g) => GROUP_LEVELS[g])
    const matchFilter = onlyMatches && !!query
    if (!levelFilter && !matchFilter) store.setFilter(null)
    else store.setFilter({ levels: levelFilter, onlyMatches: matchFilter, context: matchFilter ? contextLines : 0 })
  }, [store, levels, onlyMatches, contextLines, query])

  // Announce what a filter change leaves, once the engine has rebuilt the view.
  // Only the user's changes count: lines that stream in later stay silent, and
  // a new query has its own announcement.
  const filterKey = `${levels.join()}|${onlyMatches ? contextLines : ""}`
  const filterSeen = React.useRef(filterKey)
  const filterPending = React.useRef(-1)
  React.useEffect(() => {
    if (filterSeen.current === filterKey) return
    filterSeen.current = filterKey
    filterPending.current = mirror.viewGeneration
  }, [filterKey, mirror])
  React.useEffect(() => {
    if (filterPending.current < 0 || filterPending.current === mirror.viewGeneration || !mirror.viewDone) return
    filterPending.current = -1
    const shown = mirror.viewSize
    const context = onlyMatches && query ? contextLines : undefined
    announce(
      filterStatusLabel
        ? filterStatusLabel(shown, context)
        : shown === 0 && mirror.filtered
          ? "No lines match the filter"
          : `${formatNumber(shown, locale)} ${shown === 1 ? "line" : "lines"} shown${
              context === undefined ? "" : `, ${formatNumber(context, locale)} context ${context === 1 ? "line" : "lines"}`
            }`,
      "filter",
    )
  }, [mirror, version, onlyMatches, query, contextLines, filterStatusLabel, announce, locale])

  // --- problems ---
  const goToMarker = React.useCallback(
    (kinds: readonly LogMarkerKind[], dir: 1 | -1) => {
      let from = activeRef.current
      if (from < 0) {
        const first = apiRef.current?.firstVisibleLine() ?? mirror.firstLine
        from = dir === 1 ? first - 1 : first
      }
      let line = mirror.nextMarker(from, kinds, dir)
      // Skip markers hidden by a filter.
      for (let guard = 0; line >= 0 && mirror.filtered && guard < 10_000; guard++) {
        if (mirror.viewLine(mirror.viewPosition(line)) === line) break
        line = mirror.nextMarker(line, kinds, dir)
      }
      if (line < 0) {
        announce(dir === 1 ? "No more problems below" : "No more problems above", "marker")
        return -1
      }
      jumpToLine(line)
      const marker = mirror.getMarker(line)
      if (marker) {
        const list = mirror.markers.lines(marker.kind)
        const index = lowerBound(list, line)
        announce(
          `${marker.label} ${formatNumber(index + 1, locale)} of ${formatNumber(list.length, locale)}, line ${formatNumber(line + 1, locale)}`,
          "marker",
        )
      }
      return line
    },
    [mirror, announce, jumpToLine, locale],
  )

  // --- selection and copy ---
  const selectionText = React.useCallback(() => {
    let a: number
    let b: number
    if (selection) {
      a = mirror.viewPosition(Math.min(selection.anchor, selection.focus))
      b = mirror.viewPosition(Math.max(selection.anchor, selection.focus))
      if (mirror.viewLine(b) !== Math.max(selection.anchor, selection.focus)) b--
    } else if (activeRef.current >= 0) {
      a = b = mirror.viewPosition(activeRef.current)
    } else return ""
    b = Math.min(b, a + COPY_LIMIT - 1, mirror.viewSize - 1)
    const out: string[] = []
    for (let p = a; p <= b; p++) out.push(stripAnsi(mirror.getLine(mirror.viewLine(p))))
    return out.join("\n")
  }, [selection, mirror])
  const copyLines = React.useCallback(async () => {
    const value = selectionText()
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      const n = value.split("\n").length
      announce(`Copied ${formatNumber(n, locale)} ${n === 1 ? "line" : "lines"}`, "copy")
    } catch (error) {
      onErrorRef.current?.(error instanceof Error ? error : new Error(String(error)))
    }
  }, [selectionText, announce, locale])

  // --- loading and new-line announcements ---
  const loadStart = React.useRef<number | null>(null)
  const loadStep = React.useRef(-1)
  React.useEffect(() => {
    const { idle, bytesIngested, bytesQueued } = mirror.ingest
    if (!idle) {
      if (loadStart.current === null) loadStart.current = Date.now()
      const total = bytesIngested + bytesQueued
      if (total > 0 && bytesQueued > 0) {
        const step = Math.floor((bytesIngested / total) * 10)
        if (step !== loadStep.current) {
          loadStep.current = step
          announce(`Loading ${step * 10}%`, "load")
        }
      }
    } else if (loadStart.current !== null) {
      if (Date.now() - loadStart.current > 500) {
        announce(`Loaded ${formatNumber(mirror.lineCount, locale)} lines`, "load")
      }
      loadStart.current = null
      loadStep.current = -1
    }
  }, [mirror, version, announce, locale])

  const newLines = follow || pausedAt < 0 ? 0 : Math.max(0, mirror.viewSize - pausedAt)
  React.useEffect(() => {
    if (!announceNewLines || follow || newLines === 0) return
    announce(`${formatNumber(newLines, locale)} new lines`, "new-lines", 5000)
  }, [announceNewLines, follow, newLines, announce, locale])

  // --- follow state and stream errors ---
  const live = !!storeProp && !mirror.ingest.ended
  const followSeen = React.useRef(follow)
  React.useEffect(() => {
    if (followSeen.current === follow) return
    followSeen.current = follow
    if (live) announce(follow ? "Following new lines" : "Follow paused", "follow")
  }, [follow, live, announce])

  // Assertive: the log has stopped. An invalid regex is announced by search.
  const streamError = store.error
  const [alert, setAlert] = React.useState("")
  React.useEffect(() => {
    const message = streamError && streamError.message !== mirror.search.error ? streamError.message : ""
    setAlert((prev) => (message && prev === message ? `${message} ` : message))
  }, [streamError, mirror])

  // --- ⌘F ---
  const keymap = React.useMemo(() => resolveKeymap(keymapProp), [keymapProp])
  const findMatcher = React.useMemo(
    () => createKeyMatcher({ ...emptyKeymap, openSearch: keymap.openSearch.filter((k) => k.startsWith("Mod+")) }),
    [keymap],
  )
  const handleFind = React.useCallback(
    (event: KeyboardEvent | React.KeyboardEvent) => {
      if (captureFind === false || event.defaultPrevented) return
      const m = findMatcher.match(event, false)
      if (m?.action !== "openSearch") return
      // ⌘F again inside the viewer's search input goes to the browser's find.
      if (event.target === searchInputRef.current) return
      event.preventDefault()
      setSearchOpen(true)
    },
    [captureFind, findMatcher, setSearchOpen],
  )
  React.useEffect(() => {
    if (captureFind !== "page") return
    const onKey = (e: KeyboardEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return
      handleFind(e)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [captureFind, handleFind])

  // --- SSR rows (before the engine has data) ---
  const ssrLines = React.useMemo(() => {
    if (sourceText === undefined || initialLines <= 0) return null
    const out: string[] = []
    let start = 0
    while (out.length < initialLines && start <= sourceText.length) {
      const nl = sourceText.indexOf("\n", start)
      const end = nl < 0 ? sourceText.length : nl
      if (nl < 0 && end === start) break
      out.push(sourceText.slice(start, end).replace(/\r$/, ""))
      if (nl < 0) break
      start = nl + 1
    }
    return out
  }, [sourceText, initialLines])

  // --- handle ---
  React.useImperativeHandle(
    ref,
    (): LogViewerHandle => ({
      scrollToLine(line, align = "center") {
        const abs = line - 1
        setActiveLine(abs)
        apiRef.current?.scrollToLine(abs, align)
      },
      search(q, options = {}) {
        setSearchOpenState(true)
        setQuery(q)
        setSearchOptions(options)
        runSearch(q, options)
      },
      nextProblem(kinds, direction = 1) {
        const list = kinds === undefined ? PROBLEM_KINDS : typeof kinds === "string" ? [kinds] : kinds
        const line = goToMarker(list, direction)
        return line < 0 ? -1 : line + 1
      },
      getSelection() {
        if (selection) {
          return {
            start: Math.min(selection.anchor, selection.focus) + 1,
            end: Math.max(selection.anchor, selection.focus) + 1,
          }
        }
        return null
      },
      copySelection: copyLines,
    }),
    [setActiveLine, runSearch, goToMarker, selection, copyLines],
  )

  const value: LogViewerContextValue = {
    id,
    store,
    live,
    mirror,
    version,
    label,
    locale,
    layout,
    setLayout,
    wrap,
    setWrap,
    follow,
    setFollow,
    pausedAt,
    activeLine,
    setActiveLine,
    selection,
    setSelection,
    searchOpen,
    setSearchOpen,
    query,
    setQuery,
    searchOptions,
    setSearchOptions,
    onlyMatches,
    setOnlyMatches,
    contextLines,
    setContextLines,
    current,
    goToMatch,
    levels,
    setLevels,
    shortcutsOpen,
    setShortcutsOpen,
    goToMarker,
    jumpToLine,
    copyLines,
    selectionText,
    announce,
    apiRef,
    scrollListeners,
    searchInputRef,
    format,
    json,
    fields,
    columns,
    highlights,
    ansi,
    syntax,
    parseLine,
    showLineNumbers,
    showTimestamps,
    maxRenderedLineLength,
    keymap,
    keyboardShortcuts,
    lineActions,
    renderGutter,
    gutterWidth,
    height,
    maxHeight,
    initialLines,
    ssrLines,
    narrow,
  }

  return (
    <LogViewerContext.Provider value={value}>
      <div
        ref={rootRef}
        data-slot="log-viewer"
        data-layout={layout}
        data-wrap={wrap}
        className={cn(
          "relative isolate flex min-w-0 flex-col overflow-hidden rounded-lg border bg-log-background text-log-foreground",
          height === "fill" && "h-full min-h-0",
          className,
        )}
        onKeyDownCapture={(event) => {
          onKeyDownCapture?.(event)
          if (captureFind !== false) handleFind(event)
        }}
        {...rest}
      >
        {children ?? <LogViewerDefault />}
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-slot="log-viewer-announcer">
          {status}
        </div>
        <div role="alert" className="sr-only" data-slot="log-viewer-alert">
          {alert}
        </div>
      </div>
    </LogViewerContext.Provider>
  )
}

const emptyKeymap = Object.fromEntries(Object.keys(resolveKeymap()).map((k) => [k, []])) as unknown as LogViewerKeymap

/** The composition `LogViewer` renders without children. */
function LogViewerDefault() {
  return (
    <>
      {/* A size container adds nothing to its parents' width, so in a
          shrink-to-fit parent (a flex row, `w-fit`) this keeps the viewer wide
          enough for the full toolbar. It can still shrink, and has no height. */}
      <div aria-hidden="true" data-slot="log-viewer-sizer" className="flex h-0 flex-wrap overflow-hidden">
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} className="w-16" />
        ))}
      </div>
      <LogViewerToolbar />
      <div className="relative flex min-h-0 flex-1">
        <LogViewerContent />
        <LogViewerOverview />
        <LogViewerSearch />
      </div>
      <LogViewerStatus />
      <LogViewerShortcuts />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Rows                                                                */
/* ------------------------------------------------------------------ */

/** What a visible line shows, cached per line. */
interface LineDisplay {
  raw: string
  kind: "plain" | "structured" | "grid" | "invalid"
  /** Styled runs for `plain` and `structured` (the message). */
  runs: RenderRun[]
  /** Text the runs spell (escapes removed). */
  text: string
  /** `key=value` pairs after the message (structured). */
  rest: string
  /** Formatted timestamp. */
  time: string
  /** Grid cell texts. */
  cells: string[]
  /** Level for the gutter, if the row knows better than the sniff. */
  level: LogLevel | null
}

interface GridColumnSpec {
  header: string
  width: number
  align: "start" | "end"
}

interface LogRowProps {
  rowId: string
  line: number
  rowIndex: number
  top: number
  height: number
  rowHeight: number
  display: LineDisplay
  level: LogLevel | null
  markerCode: number
  continuation: boolean
  active: boolean
  selected: boolean
  wrap: LogWrap
  expanded: boolean
  truncateAt: number
  textWidth: number
  gutterPx: number
  showNumbers: boolean
  timeWidth: number
  extraWidth: number
  renderExtra?: (line: number) => React.ReactNode
  grid: readonly GridColumnSpec[] | null
  activeCol: number
  current: number
  currentEnd: number
  /** Fallback `<mark>`s as "s,e,s,e" when the Highlight API is missing. */
  marks: string
  onExpand: (line: number) => void
}

/** Splits runs at mark boundaries. */
function markRuns(runs: RenderRun[], marks: readonly number[], current: [number, number] | null) {
  type Piece = { run: RenderRun; text: string; mark: 0 | 1 | 2 }
  const cuts: { s: number; e: number; kind: 1 | 2 }[] = []
  for (let k = 0; k + 1 < marks.length; k += 2) {
    if (current && marks[k] === current[0] && marks[k + 1] === current[1]) continue
    cuts.push({ s: marks[k], e: marks[k + 1], kind: 1 })
  }
  if (current) cuts.push({ s: current[0], e: current[1], kind: 2 })
  cuts.sort((a, b) => a.s - b.s)
  const out: Piece[] = []
  let pos = 0
  let ci = 0
  for (const run of runs) {
    const end = pos + run.text.length
    let at = pos
    while (at < end) {
      while (ci < cuts.length && cuts[ci].e <= at) ci++
      const cut = cuts[ci]
      if (!cut || cut.s >= end) {
        out.push({ run, text: run.text.slice(at - pos), mark: 0 })
        at = end
      } else if (cut.s > at) {
        out.push({ run, text: run.text.slice(at - pos, cut.s - pos), mark: 0 })
        at = cut.s
      } else {
        const stop = Math.min(cut.e, end)
        out.push({ run, text: run.text.slice(at - pos, stop - pos), mark: cut.kind })
        at = stop
      }
    }
    pos = end
  }
  return out
}

function truncateRuns(runs: RenderRun[], limit: number): RenderRun[] {
  const out: RenderRun[] = []
  let left = limit
  for (const run of runs) {
    if (left <= 0) break
    if (run.text.length <= left) out.push(run)
    else out.push({ ...run, text: run.text.slice(0, left) })
    left -= run.text.length
  }
  return out
}

function RunSpan({ run, text }: { run: RenderRun; text: string }) {
  if (!run.className && !run.tone && !run.style) return <>{text}</>
  return (
    <span
      data-tone={run.tone}
      className={cn(
        run.tone && "text-log-tone",
        run.style?.color && "text-(--log-fg)",
        run.style?.backgroundColor && "bg-(--log-bg)",
        run.className,
      )}
      style={
        run.style
          ? ({ "--log-fg": run.style.color, "--log-bg": run.style.backgroundColor } as React.CSSProperties)
          : undefined
      }
    >
      {text}
    </span>
  )
}

const textWrapClass: Record<LogWrap, string> = {
  off: "whitespace-pre",
  // `line-break: anywhere` breaks at the edge whatever the character, as the
  // row arithmetic assumes. `word-break: break-all` still keeps closing
  // punctuation off the start of a row, which can add a row.
  char: "[white-space:break-spaces] [line-break:anywhere]",
  word: "whitespace-pre-wrap [overflow-wrap:break-word]",
}

const levelBarClass: Partial<Record<LogLevel, string>> = {
  fatal: "bg-destructive forced-colors:bg-[CanvasText]",
  error: "bg-destructive forced-colors:bg-[CanvasText]",
  warn: "bg-log-warning forced-colors:bg-[CanvasText]",
  debug: "bg-log-muted/40",
  trace: "bg-log-muted/40",
}

/**
 * One tint per row, never stacked: every text colour is tested at 4.5:1 on
 * each of these (packages/tokens/test/log-contrast.test.ts). They are faint,
 * so the gutter bars are what marks the active and selected rows.
 */
function rowTint(p: { selected: boolean; active: boolean; level: LogLevel | null }): string | undefined {
  if (p.selected) return "bg-primary/6 dark:bg-primary/15"
  if (p.active) return "bg-foreground/5"
  if (p.level === "error" || p.level === "fatal") return "bg-destructive/5"
  if (p.level === "warn") return "bg-log-warning/5"
}

/**
 * The screen reader name of a row's gutter: the line number, the level and
 * the problem kind (when it says more than the level), then the time.
 * Empty parts are left out. `trailing` adds a separator before the text.
 */
function rowName(parts: {
  line: number | null
  level: string | null
  kind: string | null
  time: string | null
  trailing?: boolean
}): string {
  const out: string[] = []
  if (parts.line !== null) out.push(`Line ${parts.line}`)
  const level = parts.level?.toLowerCase() ?? ""
  if (level) out.push(level)
  const kind = parts.kind?.toLowerCase() ?? ""
  if (kind && kind !== level) out.push(kind)
  if (parts.time) out.push(parts.time)
  if (out.length === 0) return ""
  return parts.trailing ? `${out.join(", ")}: ` : out.join(", ")
}

const LogRow = React.memo(function LogRow(p: LogRowProps) {
  const { display, line } = p
  const kind = markerKind(p.markerCode)
  const label = kind ? (kind === "custom" ? "Marker" : MARKER_LABELS[kind]) : null
  // Without a marker (a `parseLine` level, or detectors off) the level still
  // needs a shape, not only a colour. Continuation lines sit under their
  // entry's icon.
  const iconKind = kind ?? (p.continuation || !p.level ? null : (LEVEL_KIND[p.level] ?? null))
  const Icon = iconKind ? KIND_ICON[iconKind] : null
  const wrapMode: LogWrap = p.wrap === "off" && p.expanded ? "char" : p.wrap
  const truncated = p.wrap === "off" && !p.expanded && display.text.length > p.truncateAt
  const hidden = truncated ? display.text.length - p.truncateAt : 0

  // One name for the gutter: "Line 1919, error, build failed, 12:00:01".
  // In the one-cell layout the line text follows in the same cell.
  const srName = rowName({
    line: p.showNumbers ? line + 1 : null,
    level: p.level ? LEVEL_NAME[p.level] : null,
    kind: label,
    time: display.time || null,
    trailing: !(p.grid && display.kind === "grid"),
  })
  const gutter = (
    <span
      data-slot="log-viewer-gutter"
      className="sticky left-0 z-10 flex h-full w-(--log-gutter-w) shrink-0 items-start bg-log-background text-log-gutter select-none"
      style={{ "--log-gutter-w": px(p.gutterPx) } as React.CSSProperties}
    >
      <span
        aria-hidden="true"
        className={cn("h-full w-[3px] shrink-0", p.level ? levelBarClass[p.level] : undefined)}
      />
      {/* Inside the opaque gutter, which would cover a bar drawn by the row. */}
      {p.active && (
        <span
          aria-hidden="true"
          data-slot="log-viewer-active-bar"
          className="absolute inset-y-0 left-1 w-0.5 bg-ring forced-colors:bg-[Highlight]"
        />
      )}
      {p.selected && (
        <span
          aria-hidden="true"
          data-slot="log-viewer-selection-bar"
          className="absolute inset-y-0 right-0.5 w-0.5 bg-primary forced-colors:bg-[Highlight]"
        />
      )}
      <span className="ml-[3px] flex h-(--log-row-h) w-[14px] shrink-0 items-center">
        {Icon && (
          <Icon aria-hidden="true" className={cn("size-3.5", iconKind && KIND_COLOR[iconKind])} />
        )}
      </span>
      {p.showNumbers && (
        <span
          aria-hidden="true"
          className={cn(
            "ml-1 flex-1 pr-2 text-right tabular-nums",
            p.continuation ? "text-log-muted" : undefined,
            p.active && "font-semibold text-log-foreground",
          )}
        >
          {line + 1}
        </span>
      )}
      {srName && <span className="sr-only">{srName}</span>}
    </span>
  )

  const extra = p.renderExtra ? (
    <span
      className="sticky left-(--log-gutter-w) w-(--log-extra-w) shrink-0 overflow-hidden"
      style={{ "--log-extra-w": px(p.extraWidth) } as React.CSSProperties}
    >
      {p.renderExtra(line + 1)}
    </span>
  ) : null

  let body: React.ReactNode
  if (p.grid && display.kind === "grid") {
    body = p.grid.map((col, c) => (
      <div
        key={c}
        role="gridcell"
        id={`${p.rowId}-c${c + 1}`}
        aria-colindex={c + 2}
        data-active={(p.active && p.activeCol === c + 1) || undefined}
        className={cn(
          "w-(--log-col-w) shrink-0 overflow-hidden",
          c === p.grid!.length - 1 ? textWrapClass[wrapMode] : "mr-(--log-col-gap) whitespace-pre",
          col.align === "end" && "text-right",
          "data-active:outline data-active:outline-1 data-active:-outline-offset-1 data-active:outline-ring",
        )}
        style={{ "--log-col-w": px(col.width) } as React.CSSProperties}
      >
        {display.cells[c]}
      </div>
    ))
  } else {
    const marks = p.marks ? p.marks.split(",").map(Number) : []
    const cur: [number, number] | null = p.current >= 0 ? [p.current, p.currentEnd] : null
    const runs = truncated ? truncateRuns(display.runs, p.truncateAt) : display.runs
    const pieces = marks.length || cur ? markRuns(runs, marks, cur) : null
    body = (
      <span
        data-slot="log-viewer-text"
        className={cn("block shrink-0", wrapMode !== "off" && "w-(--log-text-w)", textWrapClass[wrapMode])}
        style={wrapMode === "off" ? undefined : ({ "--log-text-w": px(p.textWidth) } as React.CSSProperties)}
      >
        {pieces
          ? pieces.map((piece, i) =>
              piece.mark === 0 ? (
                <RunSpan key={i} run={piece.run} text={piece.text} />
              ) : (
                <mark
                  key={i}
                  aria-current={piece.mark === 2 ? "true" : undefined}
                  className={cn(
                    "text-log-highlight-foreground forced-colors:bg-[Mark] forced-colors:text-[MarkText]",
                    piece.mark === 2
                      ? "bg-log-highlight-current outline outline-1 outline-log-highlight-current-outline forced-colors:outline-[Highlight]"
                      : "bg-log-highlight",
                  )}
                >
                  <RunSpan run={piece.run} text={piece.text} />
                </mark>
              ),
            )
          : runs.map((run, i) => <RunSpan key={i} run={run} text={run.text} />)}
        {display.kind === "structured" && display.rest ? (
          <span className="text-log-muted">{` ${display.rest}`}</span>
        ) : null}
        {truncated && (
          <button
            type="button"
            tabIndex={-1}
            data-slot="log-viewer-expand"
            className="ml-2 rounded-sm bg-muted px-1 font-sans text-xs text-muted-foreground hover:text-foreground"
            onClick={(e) => {
              e.stopPropagation()
              p.onExpand(line)
            }}
          >
            +{formatBytes(hidden)} more
          </button>
        )}
      </span>
    )
  }

  const time =
    p.timeWidth > 0 ? (
      <span
        aria-hidden="true"
        className="w-(--log-time-w) shrink-0 overflow-hidden whitespace-pre text-log-muted"
        style={{ "--log-time-w": px(p.timeWidth) } as React.CSSProperties}
      >
        {display.time}
      </span>
    ) : null

  return (
    <div
      role="row"
      id={p.rowId}
      aria-rowindex={p.rowIndex}
      aria-selected={p.selected}
      data-slot="log-viewer-row"
      data-line={line + 1}
      data-level={p.level ?? undefined}
      data-marker={kind ?? undefined}
      data-active={p.active || undefined}
      data-selected={p.selected || undefined}
      className={cn(
        "absolute top-0 left-0 flex h-(--log-h) translate-y-(--log-top)",
        // As wide as the content where it scrolls sideways, so the sticky gutter stays put.
        p.grid || (p.wrap === "off" && !p.expanded) ? "w-max min-w-full" : "w-full",
        rowTint(p),
        "forced-colors:data-active:outline forced-colors:data-active:outline-1 forced-colors:data-selected:outline forced-colors:data-selected:outline-1",
      )}
      style={
        { "--log-top": px(p.top), "--log-h": px(p.height), "--log-row-h": px(p.rowHeight) } as React.CSSProperties
      }
    >
      {p.grid && display.kind === "grid" ? (
        <>
          <div role="gridcell" aria-colindex={1} id={`${p.rowId}-c0`} className="sticky left-0 z-10 flex shrink-0">
            {gutter}
          </div>
          {body}
        </>
      ) : (
        <div
          role="gridcell"
          id={`${p.rowId}-c0`}
          aria-colindex={p.grid ? 1 : undefined}
          aria-colspan={p.grid ? p.grid.length + 1 : undefined}
          className="flex min-w-0"
        >
          {gutter}
          {extra}
          {time}
          {body}
        </div>
      )}
    </div>
  )
})

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

type VirtualizerInstance = Virtualizer<HTMLDivElement, Element>

/**
 * The virtualized log grid. One tab stop; the active line is tracked with
 * `aria-activedescendant`.
 */
function LogViewerContent({ className, style, ...props }: React.ComponentProps<"div">) {
  const ctx = useLogViewer("LogViewerContent")
  const { mirror, layout, wrap, id } = ctx
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const probeRef = React.useRef<HTMLSpanElement>(null)

  // --- metrics: font, advance width and box ---
  const [font, setFont] = React.useState({ size: 12, family: "", advance: 7.2, letterSpacing: 0, wordSpacing: 0 })
  const [box, setBox] = React.useState({ width: 0, height: 0 })
  const rowHeight = Math.max(1, Math.round(font.size * (layout === "compact" ? 5 / 3 : 11 / 6)))
  const fallbackHeight = ctx.initialLines * rowHeight
  const viewportHeight = box.height > 0 ? box.height : fallbackHeight
  const viewportRef = React.useRef(viewportHeight)
  viewportRef.current = viewportHeight

  useIsoLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const measureFont = () => {
      const cs = getComputedStyle(el)
      const size = parseFloat(cs.fontSize) || 12
      const family = cs.fontFamily || '"JetBrains Mono Variable", monospace'
      // The canvas ignores spacing set in CSS, by the app or by a reader's own styles (WCAG 1.4.12).
      const letterSpacing = parseFloat(cs.letterSpacing) || 0
      const wordSpacing = parseFloat(cs.wordSpacing) || 0
      const advance = measureAdvance(`${size}px ${family}`, size * 0.6) + letterSpacing
      setFont((f) =>
        f.size === size &&
        f.family === family &&
        f.letterSpacing === letterSpacing &&
        f.wordSpacing === wordSpacing &&
        Math.abs(f.advance - advance) < 0.0001
          ? f
          : { size, family, advance, letterSpacing, wordSpacing },
      )
    }
    const measureBox = () => {
      const width = el.clientWidth
      const height = el.clientHeight
      setBox((b) => (b.width === width && b.height === height ? b : { width, height }))
    }
    measureFont()
    measureBox()
    const fonts = typeof document !== "undefined" ? document.fonts : undefined
    let alive = true
    fonts?.ready?.then(() => alive && measureFont()).catch(() => {})
    fonts?.addEventListener?.("loadingdone", measureFont)
    let ro: ResizeObserver | undefined
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        measureBox()
        measureFont()
      })
      ro.observe(el)
      // Text spacing can change without resizing the grid; the probe's own width shows it.
      if (probeRef.current) ro.observe(probeRef.current)
    }
    return () => {
      alive = false
      fonts?.removeEventListener?.("loadingdone", measureFont)
      ro?.disconnect()
    }
  }, [])

  // Dev: the most common "renders nothing" mistake.
  React.useEffect(() => {
    const el = scrollRef.current
    if (!DEV || !el || ctx.height !== "fill") return
    if (el.clientWidth > 0 && el.clientHeight === 0) {
      console.warn(
        "LogViewer: the log viewport has zero height, so no lines show. Give the viewer's parent a height (or use `className=\"h-96\"`), or pass `height=\"content\"`.",
      )
    }
  }, [ctx.height, box])

  // --- geometry ---
  const advance = font.advance
  // `ch` widths leave room for word spacing: any character of a cell can be a space.
  const cellAdvance = advance + Math.max(0, font.wordSpacing)
  const width = box.width > 0 ? box.width : 1024
  const lastLine = mirror.firstLine + Math.max(mirror.lineCount, ctx.ssrLines?.length ?? 0)
  const digits = Math.max(3, String(lastLine).length)
  const gutterPx = Math.ceil(3 + 3 + 14 + (ctx.showLineNumbers ? 4 + digits * advance + 8 : 4))
  const extraWidth = ctx.renderGutter ? ctx.gutterWidth : 0
  const structured = ctx.format !== "text" || !!ctx.parseLine
  const showTime = !ctx.narrow && (ctx.showTimestamps ?? structured) && !ctx.columns
  const timeWidth = showTime ? Math.ceil(12 * cellAdvance + 8) : 0
  const textWidth = Math.max(advance * 8, width - gutterPx - extraWidth - timeWidth - 8)
  const gridMode = !!ctx.columns?.length && ctx.format !== "text"
  const colGap = advance * 2
  const grid = React.useMemo<GridColumnSpec[] | null>(() => {
    if (!gridMode || !ctx.columns) return null
    const cols = ctx.columns
    let fixed = 0
    const widths = cols.map((c, i) => {
      const px = i === cols.length - 1 && !c.width ? null : cssLengthToPx(c.width, cellAdvance)
      if (px !== null) fixed += px
      return px
    })
    // Columns are separated by a 2ch gap (a right margin on every column but
    // the last), taken from the fill so the last column's wrap width is exact.
    const fill = Math.max(advance * 8, width - gutterPx - fixed - colGap * (cols.length - 1) - 8)
    return cols.map((c, i) => ({ header: c.header, width: widths[i] ?? fill, align: c.align ?? "start" }))
  }, [gridMode, ctx.columns, advance, cellAdvance, width, gutterPx, colGap])
  const wrapWidth = grid ? grid[grid.length - 1].width : textWidth
  const cpr = columnsPerRow(wrapWidth, advance)

  // --- heights (computed, never measured) ---
  const heights = React.useMemo(
    () =>
      new LogHeights({
        getColumns: (line) => mirror.getColumns(line),
        viewLine: (pos) => mirror.viewLine(pos),
      }),
    [mirror],
  )
  const heightsKey = `${wrap}|${rowHeight}|${cpr}|${grid ? 1 : 0}|${font.letterSpacing}|${font.wordSpacing}`
  heights.wrap = grid && wrap === "word" ? "char" : wrap
  heights.rowHeight = rowHeight
  heights.columnsPerRow = cpr
  // Grid rows count as one row until they are parsed on screen.
  heights.fixedRows = grid ? (line) => !heights.columns.has(line) : null
  const estimateSize = React.useCallback((pos: number) => heights.size(pos), [heights])
  const getItemKey = React.useCallback((pos: number) => mirror.viewLine(pos), [mirror])

  // --- count, throttled by size (design doc 2.3) ---
  const viewSize = mirror.viewSize
  const [count, setCount] = React.useState(viewSize)
  const effectiveCount = Math.min(count, viewSize)
  // A throttle, not a debounce: a pending update is kept while lines keep
  // arriving, so the count catches up at least every interval.
  const countTimer = React.useRef<(() => void) | null>(null)
  const mirrorRef = React.useRef(mirror)
  mirrorRef.current = mirror
  /** Brings the count up to the view now (a jump to the last line). */
  const flushCount = () => {
    countTimer.current?.()
    countTimer.current = null
    setCount(mirrorRef.current.viewSize)
  }
  React.useEffect(() => {
    if (viewSize === count) return
    if (viewSize < count) {
      countTimer.current?.()
      countTimer.current = null
      setCount(viewSize)
      return
    }
    if (countTimer.current) return
    const update = () => {
      countTimer.current = null
      setCount(mirrorRef.current.viewSize)
    }
    const ms = countThrottleMs(viewSize)
    if (ms === 0) {
      const raf = requestAnimationFrame(update)
      countTimer.current = () => cancelAnimationFrame(raf)
    } else {
      const t = setTimeout(update, ms)
      countTimer.current = () => clearTimeout(t)
    }
  }, [viewSize, count, mirror])
  React.useEffect(
    () => () => {
      countTimer.current?.()
      countTimer.current = null
    },
    [],
  )

  // --- scaled scrolling (design doc 3.5) ---
  const followRef = React.useRef(ctx.follow)
  followRef.current = ctx.follow
  const centeredLine = React.useRef<number | null>(null)
  const setFollowRef = React.useRef(ctx.setFollow)
  setFollowRef.current = ctx.setFollow
  const scaled = React.useMemo<ScaledScroller>(
    () =>
      createScaledScroller({
        viewport: () => viewportRef.current,
        reducedMotion: () =>
          typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
        onScroll: (_real, _virtual, moved) => {
          if (moved === 0) return
          centeredLine.current = null
          if (moved <= -1 && followRef.current) {
            followRef.current = false
            setFollowRef.current(false)
          }
        },
      }),
    [],
  )
  const observeElementRect = React.useCallback(
    (instance: VirtualizerInstance, cb: (rect: { width: number; height: number }) => void) => {
      const el = instance.scrollElement
      if (!el) return
      const emit = () => {
        const h = el.clientHeight
        cb(h > 0 ? { width: el.clientWidth, height: h } : { width: 1024, height: viewportRef.current })
      }
      emit()
      if (typeof ResizeObserver === "undefined") return
      const ro = new ResizeObserver(emit)
      ro.observe(el)
      return () => ro.disconnect()
    },
    [],
  )

  const headerHeight = grid ? rowHeight : 0
  const virtualizer = useVirtualizer<HTMLDivElement, Element>({
    count: effectiveCount,
    getScrollElement: () => scrollRef.current,
    estimateSize,
    getItemKey,
    overscan: 10,
    initialRect: { width: 1024, height: viewportHeight },
    observeElementRect,
    observeElementOffset: scaled.observeElementOffset,
    scrollToFn: scaled.scrollToFn,
    scrollMargin: headerHeight,
    scrollPaddingStart: headerHeight,
    useFlushSync: false,
  })
  // TanStack's scroll commands clamp to the DOM's physical range. Resolve
  // jumps in the row layout and send them directly to our scroll adapter.
  const scrollToOffset = React.useCallback(
    (offset: number) => {
      centeredLine.current = null
      scaled.scrollToFn(Math.max(0, offset), {}, virtualizer)
    },
    [scaled, virtualizer],
  )
  const scrollToIndex = React.useCallback(
    (index: number, align: "auto" | "start" | "center" | "end" = "auto") => {
      virtualizer.getTotalSize()
      const item = virtualizer.measurementsCache[index]
      if (!item) return
      const height = viewportRef.current
      const offset = virtualizer.scrollOffset ?? 0
      const start = item.start - headerHeight
      const end = item.end - height
      if (align === "auto") {
        if (start >= offset && end <= offset) return
        if (start < offset && end > offset) return
        align = start < offset || item.size > height - headerHeight ? "start" : "end"
      }
      const target = align === "center"
        ? (start + end) / 2
        : align === "end" ? end : start
      scrollToOffset(target)
      if (align === "center") centeredLine.current = mirror.viewLine(index)
    },
    [virtualizer, headerHeight, scrollToOffset, mirror],
  )

  // Re-measure on any height setting change, keeping the first visible line in place.
  const anchorRef = React.useRef<{ line: number; inset: number } | null>(null)
  const pinTo = React.useCallback(
    (anchor: { line: number; inset: number } | null) => {
      const v = virtualizer
      if (followRef.current) {
        const n = v.options.count
        if (n > 0) scrollToIndex(n - 1, "end")
        return
      }
      if (!anchor) return
      const pos = mirror.viewPosition(anchor.line)
      if (pos < 0 || pos >= v.options.count) return
      v.getVirtualItems()
      const m = v.measurementsCache[pos]
      if (!m) return
      const target = Math.max(0, m.start + anchor.inset)
      if (Math.abs(target - (v.scrollOffset ?? 0)) >= 1) scrollToOffset(target)
    },
    [virtualizer, mirror, scrollToIndex, scrollToOffset],
  )
  const captureAnchor = React.useCallback(() => {
    const v = virtualizer
    const offset = v.scrollOffset ?? 0
    const item = v.getVirtualItems().find((it) => it.end > offset + headerHeight)
    if (!item) return null
    const line = mirror.viewLine(item.index)
    return line < 0 ? null : { line, inset: offset - item.start }
  }, [virtualizer, mirror, headerHeight])

  // Anchor a batch once, after TanStack has incorporated all the new sizes.
  // Its built-in correction assumes the DOM and layout share a scroll range.
  virtualizer.shouldAdjustScrollPositionOnItemSizeChange = () => false
  const resizeRows = React.useCallback(
    (positions: Iterable<number>) => {
      scaled.flush()
      const anchor = captureAnchor()
      const center = centeredLine.current
      const centerIndex = center === null ? -1 : mirror.viewPosition(center)
      const keepCentered = centerIndex >= 0 && virtualizer.getVirtualItems().some((item) => item.index === centerIndex)
      const scale = scrollScale(virtualizer.getTotalSize() + headerHeight, viewportRef.current)
      const atEnd = scale.ratio !== 1 && (virtualizer.scrollOffset ?? 0) >= maxVirtual(scale) - 1
      for (const pos of positions) {
        if (pos >= 0 && pos < virtualizer.options.count) virtualizer.resizeItem(pos, heights.size(pos))
      }
      if (atEnd) scrollToIndex(virtualizer.options.count - 1, "end")
      else if (keepCentered) scrollToIndex(centerIndex, "center")
      else pinTo(anchor)
    },
    [scaled, captureAnchor, virtualizer, headerHeight, heights, mirror, scrollToIndex, pinTo],
  )

  const measuredKey = React.useRef(heightsKey)
  useIsoLayoutEffect(() => {
    if (measuredKey.current === heightsKey) return
    measuredKey.current = heightsKey
    const anchor = captureAnchor()
    // Width, font or mode changed: exact word rows are stale.
    heights.clearWordRows()
    virtualizer.measure()
    pinTo(anchor)
  }, [heightsKey])

  // Eviction and filter changes: keep the anchor line (or the active line) in view.
  const firstLineRef = React.useRef(mirror.firstLine)
  const filteredRef = React.useRef(mirror.filtered)
  useIsoLayoutEffect(() => {
    const evicted = mirror.firstLine !== firstLineRef.current
    const filterChanged = mirror.filtered !== filteredRef.current
    firstLineRef.current = mirror.firstLine
    filteredRef.current = mirror.filtered
    if (mirror.lineCount === 0) heights.reset()
    if (evicted) heights.evict(mirror.firstLine)
    if (filterChanged && ctx.activeLine >= 0 && !ctx.follow) {
      api.scrollToLine(ctx.activeLine, "center", true)
    } else if (evicted && !ctx.follow) pinTo(anchorRef.current)
  })

  // Follow: keep the last line in view as lines arrive.
  useIsoLayoutEffect(() => {
    if (!ctx.follow || effectiveCount === 0) return
    // The user may have scrolled up just now.
    scaled.flush()
    if (followRef.current) scrollToIndex(effectiveCount - 1, "end")
  }, [ctx.follow, effectiveCount, scaled, scrollToIndex])

  // Under a ratio, a height change moves the real/virtual mapping without a
  // scroll event (most often at the bottom, where the element is clamped).
  // Keep the virtual offset, and the bottom at the bottom.
  useIsoLayoutEffect(() => {
    scaled.reconcile()
  })

  // --- rows ---
  const items = virtualizer.getVirtualItems()
  const observed = scaled.observed
  const totalSize = virtualizer.getTotalSize()
  const { ratio, spacer } = scrollScale(totalSize + headerHeight, viewportRef.current)

  // Tokenizer and per-line display cache.
  const tokenKey = configKey({ ansi: ctx.ansi, syntax: ctx.syntax, highlights: ctx.highlights })
  const tokenize = React.useMemo(
    () => createLineTokenizer({ ansi: ctx.ansi, syntax: ctx.syntax, highlights: ctx.highlights }),
    // `tokenKey` compares rules by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tokenKey],
  )
  const tokenCache = React.useMemo(() => new TokenCache(4000), [])
  const displayCache = React.useRef(new Map<number, LineDisplay>())
  const displayKey = `${tokenKey}|${ctx.format}|${JSON.stringify(ctx.fields ?? null)}|${JSON.stringify(ctx.columns ?? null)}|${ctx.parseLine ? 1 : 0}|${ctx.json ? 1 : 0}|${ctx.locale ?? ""}`
  const displayKeyRef = React.useRef(displayKey)
  if (displayKeyRef.current !== displayKey) {
    displayKeyRef.current = displayKey
    displayCache.current.clear()
  }
  const parseLineRef = React.useRef(ctx.parseLine)
  parseLineRef.current = ctx.parseLine

  const getDisplay = (line: number, raw: string): LineDisplay => {
    const cache = displayCache.current
    const hit = cache.get(line)
    if (hit && hit.raw === raw) return hit
    const d = buildDisplay(raw, line)
    if (cache.size > 2000) cache.delete(cache.keys().next().value!)
    cache.set(line, d)
    return d
  }
  const buildDisplay = (raw: string, line: number): LineDisplay => {
    const base: LineDisplay = { raw, kind: "plain", runs: [], text: "", rest: "", time: "", cells: [], level: null }
    const runsFor = (text: string) => {
      const v = `${tokenKey}\u0003${text}`
      let runs = tokenCache.get(line, v)
      if (!runs) {
        runs = tokenize(text)
        tokenCache.set(line, v, runs)
      }
      return runs
    }
    const json = ctx.json
    if (gridMode && ctx.columns && json) {
      const { parseJsonLine, parseLogfmt, formatCell, getPath } = json
      const rec = ctx.format === "logfmt" ? parseLogfmt(raw) : parseJsonLine(raw)
      if (!rec) {
        base.kind = "invalid"
        base.runs = runsFor(raw)
        base.text = base.runs.map((r) => r.text).join("")
        return base
      }
      base.kind = "grid"
      base.cells = ctx.columns.map((c) => formatCell(getPath(rec, c.path), c.format ?? "text", ctx.locale))
      return base
    }
    const custom = parseLineRef.current?.(raw)
    if (custom) {
      base.kind = "structured"
      base.runs = runsFor(custom.message ?? raw)
      base.time = custom.timestamp != null && json ? json.formatCell(custom.timestamp, "time", ctx.locale) : ""
      base.level = custom.level ?? null
    } else if (ctx.format !== "text" && json) {
      const { parseJsonLine, parseLogfmt, formatCell, readFields } = json
      const rec = ctx.format === "logfmt" ? parseLogfmt(raw) : parseJsonLine(raw)
      if (rec) {
        const parts = readFields(rec, ctx.fields)
        base.kind = "structured"
        base.runs = runsFor(parts.message ?? "")
        base.rest = parts.rest.map(([k, v]) => `${k}=${v}`).join(" ")
        base.time = parts.timestamp != null ? formatCell(parts.timestamp, "time", ctx.locale) : ""
        const lv = parts.level?.toLowerCase()
        base.level =
          lv === "warning" ? "warn" : lv === "err" ? "error" : lv && lv in LEVEL_NAME ? (lv as LogLevel) : null
      } else base.runs = runsFor(raw)
    } else base.runs = runsFor(raw)
    base.text = base.runs.map((r) => r.text).join("")
    return base
  }

  // Exact columns for decoded lines whose index count is not exact.
  const pendingResize = React.useRef(new Set<number>())
  const rows: { item: (typeof items)[number]; line: number; display: LineDisplay }[] = []
  for (const item of items) {
    const line = mirror.viewLine(item.index)
    if (line < 0) continue
    const raw = mirror.getLine(line)
    const display = getDisplay(line, raw)
    if (wrap !== "off" || heights.expanded.has(line)) {
      let cols = -1
      if (display.kind === "grid") cols = measureColumns(display.cells[display.cells.length - 1] ?? "").columns
      else if (display.kind === "invalid") cols = measureColumns(display.text).columns
      else if (display.kind === "structured")
        cols = measureColumns(display.rest ? `${display.text} ${display.rest}` : display.text).columns
      else if (!mirror.isAscii(line)) cols = measureColumns(display.text).columns
      if (cols >= 0 && heights.setColumns(line, cols, !!grid)) pendingResize.current.add(item.index)
    }
    rows.push({ item, line, display })
  }

  // Word wrap: exact rows near the viewport (main thread, sliced).
  const wrapperRef = React.useRef<{ key: string; wrapper: WordWrapper } | null>(null)
  const announceRef = React.useRef(ctx.announce)
  announceRef.current = ctx.announce
  const [pretextReady, setPretextReady] = React.useState(0)
  const fontString = `${font.size}px ${font.family || '"JetBrains Mono Variable", monospace'}`
  React.useEffect(() => {
    if (wrap !== "word") return
    let alive = true
    const key = `${fontString}|${rowHeight}|${font.letterSpacing}`
    if (wrapperRef.current?.key === key) return
    const locale = typeof document !== "undefined" ? document.documentElement.lang || undefined : undefined
    import("@ctrl-k/lapis-react/lib/log-wrap-word")
      .then((m) => m.loadWordWrapper({ font: fontString, lineHeight: rowHeight, letterSpacing: font.letterSpacing }, locale))
      .then((wrapper) => {
        if (!alive) return
        wrapperRef.current = { key, wrapper }
        heights.clearWordRows()
        setPretextReady((n) => n + 1)
      })
      .catch((error) => announceRef.current(`Word wrap failed to load: ${String(error)}`))
    return () => {
      alive = false
    }
  }, [wrap, fontString, font.letterSpacing, rowHeight, heights])
  const wordTextFor = React.useCallback(
    (line: number) => {
      const cached = displayCache.current.get(line)
      if (cached) return cached.kind === "structured" && cached.rest ? `${cached.text} ${cached.rest}` : cached.text
      return stripAnsi(mirror.getLine(line))
    },
    [mirror],
  )

  // Visible rows get exact word rows before paint.
  useIsoLayoutEffect(() => {
    const w = wrapperRef.current?.wrapper
    if (font.wordSpacing !== 0) {
      // Word spacing makes columns uneven, which neither the arithmetic nor
      // Pretext covers. Only then, read the rows on screen from the DOM.
      const el = scrollRef.current
      for (const r of rows) {
        if (!el || heights.wordRows.has(r.line) || (wrap === "off" && !heights.expanded.has(r.line))) continue
        const text = el.querySelector(`[id="${id}-row-${r.line}"] ${r.display.kind === "grid" ? "> :last-child" : '[data-slot="log-viewer-text"]'}`)
        if (!text) continue
        const range = document.createRange()
        range.selectNodeContents(text)
        const n = Math.max(1, Math.ceil(range.getBoundingClientRect().height / rowHeight))
        if (heights.setWordRows(r.line, n)) pendingResize.current.add(r.item.index)
      }
    } else if (wrap === "word" && w && !grid) {
      for (const r of rows) {
        if (heights.wordRows.has(r.line)) continue
        if (heights.setWordRows(r.line, w.rows(r.line, wordTextFor(r.line), wrapWidth))) pendingResize.current.add(r.item.index)
      }
    }
    if (pendingResize.current.size) {
      const set = pendingResize.current
      pendingResize.current = new Set()
      resizeRows(set)
    }
  })

  // Lines within ±2,000 of the viewport, refined outward in idle slices.
  const centerPos = items.length ? items[Math.floor(items.length / 2)].index : 0
  React.useEffect(() => {
    const w = wrapperRef.current?.wrapper
    if (wrap !== "word" || !w || grid || font.wordSpacing !== 0) return
    const it = outward(centerPos, WORD_RADIUS, virtualizer.options.count)
    let cancelled = false
    let handle: ReturnType<typeof setTimeout> | undefined
    const slice = () => {
      if (cancelled) return
      const end = performance.now() + 8
      const changed: number[] = []
      for (;;) {
        const next = it.next()
        if (next.done) break
        const pos = next.value
        const line = mirror.viewLine(pos)
        if (line < 0 || heights.wordRows.has(line)) continue
        if (heights.setWordRows(line, w.rows(line, wordTextFor(line), wrapWidth))) changed.push(pos)
        if (performance.now() > end) {
          handle = setTimeout(slice, 0)
          break
        }
      }
      if (changed.length) resizeRows(changed)
    }
    handle = setTimeout(slice, 0)
    return () => {
      cancelled = true
      clearTimeout(handle)
    }
  }, [wrap, centerPos, pretextReady, wrapWidth, grid, mirror, heights, virtualizer, wordTextFor, effectiveCount, resizeRows, font.wordSpacing])

  // Remember the first visible line for eviction pinning.
  React.useEffect(() => {
    anchorRef.current = captureAnchor()
  })

  // --- api for other parts ---
  // A scroll asked for before the virtualizer counts the line (the count
  // trails the mirror by a frame, e.g. a ref call right after `whenIdle()`).
  const pendingScroll = React.useRef<{ line: number; align: Parameters<ContentApi["scrollToLine"]>[1]; onlyIfHidden?: boolean } | null>(null)
  const api: ContentApi = {
    scrollToLine(line, align, onlyIfHidden) {
      let pos = mirror.viewPosition(line)
      if (pos < 0) return
      if (pos >= virtualizer.options.count && pos < mirror.viewSize) {
        pendingScroll.current = { line, align, onlyIfHidden }
        return
      }
      pendingScroll.current = null
      if (pos >= virtualizer.options.count) pos = virtualizer.options.count - 1
      if (pos < 0) return
      if (onlyIfHidden && api.isLineVisible(line)) return
      scrollToIndex(pos, align)
    },
    isLineVisible(line) {
      const pos = mirror.viewPosition(line)
      if (mirror.viewLine(pos) !== line) return false
      const m = virtualizer.measurementsCache[pos]
      if (!m) return false
      const off = virtualizer.scrollOffset ?? 0
      return m.start >= off + headerHeight && m.end <= off + viewportRef.current
    },
    firstVisibleLine() {
      const off = (virtualizer.scrollOffset ?? 0) + headerHeight
      const item = virtualizer.getVirtualItems().find((it) => it.end > off)
      return item ? mirror.viewLine(item.index) : mirror.firstLine
    },
    pageRows() {
      return Math.max(1, Math.floor((viewportRef.current - headerHeight) / rowHeight) - 1)
    },
    viewportFraction() {
      const total = Math.max(1, virtualizer.getTotalSize())
      return { top: (virtualizer.scrollOffset ?? 0) / total, size: Math.min(1, viewportRef.current / total) }
    },
    scrollToFraction(f) {
      const total = virtualizer.getTotalSize()
      if (followRef.current && f < 0.99) ctx.setFollow(false)
      scrollToOffset(f * total - viewportRef.current / 2)
    },
    scrollToEnd() {
      const total = mirror.viewSize
      if (total === 0) return
      if (total > virtualizer.options.count) {
        // The throttled count trails the view: catch it up, then scroll.
        flushCount()
        api.scrollToLine(mirror.viewLine(total - 1), "end")
        return
      }
      scrollToIndex(total - 1, "end")
    },
    focus() {
      scrollRef.current?.focus({ preventScroll: true })
    },
  }
  ctx.apiRef.current = api
  useIsoLayoutEffect(() => {
    const p = pendingScroll.current
    if (p && mirror.viewPosition(p.line) < virtualizer.options.count) api.scrollToLine(p.line, p.align, p.onlyIfHidden)
  })
  React.useEffect(() => {
    for (const cb of ctx.scrollListeners) cb()
  })
  React.useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onScroll = () => {
      for (const cb of ctx.scrollListeners) cb()
    }
    el.addEventListener("scroll", onScroll, { passive: true })
    return () => el.removeEventListener("scroll", onScroll)
  }, [ctx.scrollListeners])

  // --- search painting (CSS Custom Highlight API) ---
  const canHighlight = React.useMemo(() => supportsHighlights(), [])
  const searching = !!ctx.query && mirror.matchCount > 0
  useIsoLayoutEffect(() => {
    if (!canHighlight) return
    const el = scrollRef.current
    if (!el || !searching || grid) {
      setMatchRanges(id, [])
      return
    }
    const ranges: Range[] = []
    for (const r of rows) {
      if (r.display.kind !== "plain") continue
      const raw = mirror.getMatches(r.line)
      if (raw.length === 0) continue
      const textEl = el.querySelector(`[id="${id}-row-${r.line}"] [data-slot="log-viewer-text"]`)
      if (!textEl) continue
      const truncated = wrap === "off" && !heights.expanded.has(r.line) ? ctx.maxRenderedLineLength : Infinity
      const offsets = mapMatches(raw, ansiOffsetMap(r.display.raw), Math.min(truncated, r.display.text.length))
      const cur = ctx.current && ctx.current.line === r.line ? currentOffsets(r.display.raw, ctx.current) : null
      // The current match is a real <mark>; its text node offsets shift, so
      // skip it and rebuild ranges over the remaining matches.
      ranges.push(...rangesFor(textEl, offsets, cur ?? undefined))
    }
    setMatchRanges(id, ranges)
  })
  React.useEffect(() => () => setMatchRanges(id, []), [id])

  // Dev: predicted and rendered heights must agree (design doc 3.3). Checked
  // once rendering has settled (half a second without a render), so the lazy
  // word wrapper, fonts and the scrollbar have all landed first.
  const warnedHeight = React.useRef(false)
  const heightCheck = React.useRef({ rowHeight, wrapper: false })
  React.useEffect(() => {
    heightCheck.current = { rowHeight, wrapper: !!wrapperRef.current }
    const el = scrollRef.current
    if (!DEV || !el || warnedHeight.current || heights.wrap === "off") return
    const t = setTimeout(() => {
      const { rowHeight: rh, wrapper } = heightCheck.current
      if (heights.wrap === "off" || (heights.wrap === "word" && !wrapper)) return
      for (const rowEl of el.querySelectorAll<HTMLElement>("[data-slot=log-viewer-row][data-line]")) {
        const line = Number(rowEl.dataset.line) - 1
        const text = rowEl.querySelector<HTMLElement>('[data-slot="log-viewer-text"]')
        // `scrollHeight`: the text box is stretched to the row, so only overflow shows a wrong height.
        if (!text || text.scrollHeight === 0) continue
        // Word rows are estimates until the word wrapper has measured the line.
        if (heights.wrap === "word" && !heights.wordRows.has(line)) continue
        const predicted = heights.rows(line) * rh
        if (text.scrollHeight - predicted > 1) {
          warnedHeight.current = true
          console.warn(
            `LogViewer: line ${line + 1} rendered ${text.scrollHeight}px tall but its height was computed as ${predicted}px. ` +
              "Something inside the line changes text width: padding, margin, border, font size or letter spacing on spans or highlight classes (design doc 3.3).",
          )
          break
        }
      }
    }, 500)
    return () => clearTimeout(t)
  })

  // --- keyboard ---
  const matcher = React.useMemo(() => createKeyMatcher(ctx.keymap), [ctx.keymap])
  const [activeCol, setActiveCol] = React.useState(0)
  const moveActive = (deltaRows: number, extend: boolean) => {
    const n = virtualizer.options.count
    if (n === 0) return
    let pos: number
    if (ctx.activeLine < 0) {
      const first = api.firstVisibleLine()
      pos = Math.max(0, mirror.viewPosition(first))
    } else {
      pos = mirror.viewPosition(ctx.activeLine)
      if (mirror.viewLine(pos) !== ctx.activeLine && deltaRows < 0) pos--
      pos += deltaRows
    }
    pos = Math.max(0, Math.min(n - 1, pos))
    const line = mirror.viewLine(pos)
    if (extend) {
      const anchor = ctx.selection?.anchor ?? (ctx.activeLine >= 0 ? ctx.activeLine : line)
      ctx.setSelection({ anchor, focus: line })
    } else if (ctx.selection) ctx.setSelection(null)
    ctx.setActiveLine(line)
    if (deltaRows < 0 && ctx.follow) ctx.setFollow(false)
    scrollToIndex(pos)
  }

  /** Scrolls a grid column into view, clear of the sticky gutter (column 0). */
  const revealColumn = (col: number) => {
    const el = scrollRef.current
    if (!el || !grid) return
    if (col === 0) {
      el.scrollLeft = 0
      return
    }
    // Offsets past the gutter, which covers the start of the viewport.
    let start = 0
    for (let c = 0; c < col - 1; c++) start += grid[c].width + colGap
    const end = start + grid[col - 1].width - (width - gutterPx)
    if (el.scrollLeft > start || end > start) el.scrollLeft = start
    else if (el.scrollLeft < end) el.scrollLeft = end
  }

  const runAction = (action: LogViewerAction, spec: string): boolean => {
    const n = virtualizer.options.count
    switch (action) {
      case "lineDown":
        moveActive(1, false)
        return true
      case "lineUp":
        moveActive(-1, false)
        return true
      case "pageDown":
        moveActive(api.pageRows(), false)
        return true
      case "pageUp":
        moveActive(-api.pageRows(), false)
        return true
      case "first":
        if (n === 0) return true
        if (ctx.follow) ctx.setFollow(false)
        ctx.setSelection(null)
        ctx.setActiveLine(mirror.viewLine(0))
        scrollToIndex(0, "start")
        return true
      case "last": {
        // The current view, not the throttled count: right after a load the
        // count can trail by a whole chunk.
        const total = mirror.viewSize
        if (total === 0) return true
        ctx.setSelection(null)
        ctx.setActiveLine(mirror.viewLine(total - 1))
        api.scrollToEnd()
        if (!ctx.follow) ctx.setFollow(true)
        return true
      }
      case "cellLeft":
      case "cellRight": {
        if (!grid) return false
        const col = Math.max(0, Math.min(grid.length, activeCol + (action === "cellRight" ? 1 : -1)))
        setActiveCol(col)
        revealColumn(col)
        if (ctx.activeLine < 0) moveActive(0, false)
        return true
      }
      case "openSearch":
        // ⌘F is the root's job (`captureFind`).
        if (spec.startsWith("Mod+")) return false
        ctx.setSearchOpen(true)
        return true
      case "nextMatch":
        ctx.goToMatch(1)
        return true
      case "prevMatch":
        ctx.goToMatch(-1)
        return true
      case "escape":
        if (ctx.searchOpen) ctx.setSearchOpen(false)
        else if (ctx.selection) ctx.setSelection(null)
        else return false
        return true
      case "nextProblem":
        ctx.goToMarker(PROBLEM_KINDS, 1)
        return true
      case "prevProblem":
        ctx.goToMarker(PROBLEM_KINDS, -1)
        return true
      case "nextWarning":
        ctx.goToMarker(["warning"], 1)
        return true
      case "prevWarning":
        ctx.goToMarker(["warning"], -1)
        return true
      case "toggleFollow":
        ctx.setFollow(!ctx.follow)
        // A live log announces every follow change, whatever caused it.
        if (!ctx.live) ctx.announce(ctx.follow ? "Follow paused" : "Following new lines", "follow")
        return true
      case "toggleLayout":
        ctx.setLayout(ctx.layout === "compact" ? "inline" : "compact")
        return true
      case "cycleWrap": {
        const next = WRAP_ORDER[(WRAP_ORDER.indexOf(ctx.wrap) + 1) % WRAP_ORDER.length]
        ctx.setWrap(next)
        ctx.announce(`Wrap: ${WRAP_LABEL[next]}`, "wrap")
        return true
      }
      case "extendDown":
        moveActive(1, true)
        return true
      case "extendUp":
        moveActive(-1, true)
        return true
      case "selectAll":
        if (n === 0) return true
        ctx.setSelection({ anchor: mirror.viewLine(0), focus: mirror.viewLine(n - 1) })
        ctx.announce(`Selected ${formatNumber(n, ctx.locale)} lines`, "select")
        return true
      case "copy": {
        const sel = typeof window !== "undefined" ? window.getSelection() : null
        if (sel && !sel.isCollapsed && scrollRef.current?.contains(sel.anchorNode)) return false
        void ctx.copyLines()
        return true
      }
      case "expandLine": {
        const line = ctx.activeLine
        if (line < 0 || wrap !== "off") return false
        if (mirror.getLine(line).length <= ctx.maxRenderedLineLength) return false
        toggleExpand(line)
        return true
      }
      case "showShortcuts":
        ctx.setShortcutsOpen(true)
        return true
    }
    return false
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    props.onKeyDown?.(event)
    if (event.defaultPrevented || event.target !== event.currentTarget) return
    const m = matcher.match(event, ctx.keyboardShortcuts)
    if (!m) return
    if (runAction(m.action, m.spec)) event.preventDefault()
  }

  const toggleExpand = React.useCallback(
    (line: number) => {
      if (heights.expanded.has(line)) heights.expanded.delete(line)
      else heights.expanded.add(line)
      const pos = mirror.viewPosition(line)
      resizeRows([pos])
      setExpandVersion((n) => n + 1)
    },
    [heights, mirror, resizeRows],
  )
  const [, setExpandVersion] = React.useState(0)

  // --- pointer ---
  const onClick = (event: React.MouseEvent<HTMLDivElement>) => {
    props.onClick?.(event)
    const row = (event.target as Element).closest?.("[data-line]")
    if (!row) return
    const line = Number(row.getAttribute("data-line")) - 1
    if (event.shiftKey) {
      const anchor = ctx.selection?.anchor ?? (ctx.activeLine >= 0 ? ctx.activeLine : line)
      ctx.setSelection({ anchor, focus: line })
      window.getSelection?.()?.removeAllRanges()
    } else {
      const sel = window.getSelection?.()
      if (sel && !sel.isCollapsed) return
      const inGutter = (event.target as Element).closest?.("[data-slot=log-viewer-gutter]")
      ctx.setSelection(inGutter ? { anchor: line, focus: line } : null)
    }
    ctx.setActiveLine(line)
    if (grid) {
      const cell = (event.target as Element).closest?.("[aria-colindex]")
      const ci = cell ? Number(cell.getAttribute("aria-colindex")) - 1 : 0
      setActiveCol(Math.max(0, ci))
    }
  }

  const onWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    props.onWheel?.(event)
    if (event.deltaY < 0 && ctx.follow) ctx.setFollow(false)
  }

  const onCopy = (event: React.ClipboardEvent<HTMLDivElement>) => {
    props.onCopy?.(event)
    const sel = window.getSelection?.()
    if (sel && !sel.isCollapsed) return
    const value = ctx.selectionText()
    if (!value || !event.clipboardData) return
    event.clipboardData.setData("text/plain", value)
    event.preventDefault()
  }

  // --- render ---
  const selLo = ctx.selection ? Math.min(ctx.selection.anchor, ctx.selection.focus) : -1
  const selHi = ctx.selection ? Math.max(ctx.selection.anchor, ctx.selection.focus) : -1
  const rowIdFor = (line: number) => `${id}-row-${line}`
  const activeRow = ctx.activeLine >= 0 ? rows.find((r) => r.line === ctx.activeLine) : undefined
  const activeDescendant = activeRow
    ? // A line that isn't valid JSON has no cells, so the row itself is active.
      grid && activeCol > 0 && activeRow.display.kind === "grid"
      ? `${rowIdFor(ctx.activeLine)}-c${activeCol}`
      : rowIdFor(ctx.activeLine)
    : undefined
  const renderGutterRef = React.useRef(ctx.renderGutter)
  renderGutterRef.current = ctx.renderGutter
  const renderExtra = React.useCallback((line: number) => renderGutterRef.current?.(line), [])
  const fallbackMarks = !canHighlight && searching
  const ssr = mirror.lineCount === 0 && !!ctx.ssrLines?.length ? ctx.ssrLines : null
  const rowCount = ssr ? ssr.length : viewSize

  const continuationOf = (display: LineDisplay) =>
    layout === "inline" && display.kind === "plain" && CONTINUATION.test(display.text)
  const levelFor = (line: number, display: LineDisplay, continuation: boolean): LogLevel | null => {
    if (display.level) return display.level
    const own = mirror.getLevel(line)
    if (own || !continuation) return own
    // A continuation line shares its entry's level.
    for (let l = line - 1, k = 0; l >= mirror.firstLine && k < 10; l--, k++) {
      const lv = mirror.getLevel(l)
      if (lv) return lv
      if (!CONTINUATION.test(stripAnsi(mirror.getLine(l)))) break
    }
    return null
  }

  // Rows sit at `start - virtual + real` (design doc 3.5); the header is a scroll margin.
  const offsetBase = headerHeight + (ratio === 1 ? 0 : observed.virtual - observed.real)
  const contentHeight = ctx.height === "content" ? (ssr ? ssr.length * rowHeight : spacer) : undefined
  const actionsRow = ctx.lineActions && ctx.activeLine >= 0 ? rows.find((r) => r.line === ctx.activeLine) : undefined

  return (
    <div
      data-slot="log-viewer-content"
      className={cn("relative flex min-h-0 min-w-0 flex-1 flex-col", className)}
      // oxlint-disable-next-line shadcn/no-inline-styles -- the app's own style prop, passed through
      style={style}
    >
      <div
        {...props}
        ref={scrollRef}
        role="grid"
        tabIndex={0}
        aria-label={ctx.label}
        aria-rowcount={rowCount + (grid ? 1 : 0)}
        aria-colcount={grid ? grid.length + 1 : undefined}
        aria-multiselectable="true"
        aria-readonly="true"
        aria-busy={!mirror.ingest.idle || undefined}
        aria-activedescendant={activeDescendant}
        data-slot="log-viewer-grid"
        className={cn(
          "group/grid relative min-h-0 flex-1 overflow-auto overscroll-contain bg-log-background font-mono text-log-foreground outline-none scrollbar-thin",
          "[font-variant-ligatures:none] [tab-size:8] [contain:strict] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          "text-xs leading-(--log-row-h)",
          ctx.height === "content" && "h-(--log-content-h) max-h-(--log-max-h) flex-none",
        )}
        style={
          {
            "--log-row-h": px(rowHeight),
            "--log-col-gap": grid ? px(colGap) : undefined,
            "--log-content-h": contentHeight !== undefined ? px(contentHeight) : undefined,
            "--log-max-h": typeof ctx.maxHeight === "number" ? px(ctx.maxHeight) : ctx.maxHeight,
            "--log-gutter-w": px(gutterPx),
          } as React.CSSProperties
        }
        onKeyDown={onKeyDown}
        onClick={onClick}
        onWheel={onWheel}
        onCopy={onCopy}
      >
        <span ref={probeRef} aria-hidden="true" className="pointer-events-none invisible absolute whitespace-pre">
          0 0
        </span>
        {grid && (
          <div role="rowgroup" className="sticky top-0 z-20 w-max min-w-full bg-log-background">
            <div
              role="row"
              aria-rowindex={1}
              data-slot="log-viewer-header"
              className="flex h-(--log-row-h) border-b font-sans text-xs font-medium text-log-muted"
            >
              <div role="columnheader" aria-colindex={1} className="sticky left-0 z-10 w-(--log-gutter-w) shrink-0 bg-log-background">
                <span className="sr-only">Line</span>
              </div>
              {grid.map((col, c) => (
                <div
                  key={c}
                  role="columnheader"
                  aria-colindex={c + 2}
                  className={cn(
                    "w-(--log-col-w) shrink-0 truncate",
                    c < grid.length - 1 && "mr-(--log-col-gap)",
                    col.align === "end" && "text-right",
                  )}
                  style={{ "--log-col-w": px(col.width) } as React.CSSProperties}
                >
                  {col.header}
                </div>
              ))}
            </div>
          </div>
        )}
        <div
          role="rowgroup"
          data-slot="log-viewer-rows"
          className="relative h-(--log-spacer-h) w-full"
          style={{ "--log-spacer-h": px(ssr ? ssr.length * rowHeight : Math.max(0, spacer - headerHeight)) } as React.CSSProperties}
        >
          {ssr
            ? ssr.map((raw, i) => (
                <LogRow
                  key={i}
                  rowId={rowIdFor(i)}
                  line={i}
                  rowIndex={i + 1 + (grid ? 1 : 0)}
                  top={i * rowHeight}
                  height={rowHeight}
                  rowHeight={rowHeight}
                  display={ssrDisplay(raw)}
                  level={null}
                  markerCode={0}
                  continuation={false}
                  active={false}
                  selected={false}
                  wrap="off"
                  expanded={false}
                  truncateAt={ctx.maxRenderedLineLength}
                  textWidth={textWidth}
                  gutterPx={gutterPx}
                  showNumbers={ctx.showLineNumbers}
                  timeWidth={0}
                  extraWidth={0}
                  grid={null}
                  activeCol={0}
                  current={-1}
                  currentEnd={-1}
                  marks=""
                  onExpand={toggleExpand}
                />
              ))
            : rows.map(({ item, line, display }) => {
                const continuation = continuationOf(display)
                const level = levelFor(line, display, continuation)
                let current = -1
                let currentEnd = -1
                if (ctx.current && ctx.current.line === line && display.kind === "plain") {
                  const c = currentOffsets(display.raw, ctx.current)
                  if (c) [current, currentEnd] = c
                }
                let marks = ""
                if (fallbackMarks && display.kind === "plain") {
                  const raw = mirror.getMatches(line)
                  if (raw.length) {
                    const limit = wrap === "off" && !heights.expanded.has(line) ? ctx.maxRenderedLineLength : Infinity
                    marks = mapMatches(raw, ansiOffsetMap(display.raw), Math.min(limit, display.text.length)).join(",")
                  }
                }
                return (
                  <LogRow
                    key={item.key as number}
                    rowId={rowIdFor(line)}
                    line={line}
                    rowIndex={item.index + 1 + (grid ? 1 : 0)}
                    top={item.start - offsetBase}
                    height={item.size}
                    rowHeight={rowHeight}
                    display={display}
                    level={level}
                    markerCode={mirror.getMarkerCode(line)}
                    continuation={continuation}
                    active={line === ctx.activeLine}
                    selected={line >= selLo && line <= selHi}
                    // The grid's last column wraps by character arithmetic in both wrap modes.
                    wrap={grid && wrap === "word" ? "char" : wrap}
                    expanded={heights.expanded.has(line)}
                    truncateAt={ctx.maxRenderedLineLength}
                    textWidth={grid ? wrapWidth : textWidth}
                    gutterPx={gutterPx}
                    showNumbers={ctx.showLineNumbers}
                    timeWidth={timeWidth}
                    extraWidth={extraWidth}
                    renderExtra={ctx.renderGutter ? renderExtra : undefined}
                    grid={grid}
                    activeCol={activeCol}
                    current={current}
                    currentEnd={currentEnd}
                    marks={marks}
                    onExpand={toggleExpand}
                  />
                )
              })}
          {actionsRow && (
            <LineActions rowIndex={actionsRow.item.index + 1 + (grid ? 1 : 0)} top={actionsRow.item.start - offsetBase}>
              {ctx.lineActions!(actionsRow.line + 1)}
            </LineActions>
          )}
        </div>
      </div>
      {!ctx.follow && ctx.pausedAt >= 0 && mirror.viewSize > ctx.pausedAt && (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          data-slot="log-viewer-new-lines"
          className="absolute bottom-3 left-1/2 z-30 -translate-x-1/2 shadow-(--shadow-floating)"
          onClick={() => {
            ctx.setFollow(true)
            api.scrollToEnd()
            api.focus()
          }}
        >
          <ArrowDownIcon aria-hidden="true" />
          {formatNumber(mirror.viewSize - ctx.pausedAt, ctx.locale)} new{" "}
          {mirror.viewSize - ctx.pausedAt === 1 ? "line" : "lines"}
        </Button>
      )}
      {totalSize === 0 && !ssr && mirror.ingest.idle && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-log-muted">
          {mirror.filtered ? "No lines match the filter" : "No log output"}
        </div>
      )}
    </div>
  )
}

/** The active row's `lineActions`. A second row element with that row's index, so the buttons sit in a cell. */
function LineActions({ rowIndex, top, children }: { rowIndex: number; top: number; children: React.ReactNode }) {
  const { apiRef } = useLogViewer("LogViewerContent")
  const ref = React.useRef<HTMLDivElement>(null)
  // The row can scroll or be filtered away while a button has focus: hand
  // focus to the grid before the button leaves the DOM.
  useIsoLayoutEffect(() => {
    const el = ref.current
    return () => {
      if (el?.contains(document.activeElement)) apiRef.current?.focus()
    }
  }, [apiRef])
  return (
    <div
      ref={ref}
      role="row"
      aria-rowindex={rowIndex}
      data-slot="log-viewer-line-actions"
      className="absolute top-(--log-top) right-2 z-20 flex h-(--log-row-h) items-center font-sans"
      style={{ "--log-top": px(top) } as React.CSSProperties}
    >
      <div role="gridcell" className="flex items-center">
        {children}
      </div>
    </div>
  )
}

function ssrDisplay(raw: string): LineDisplay {
  const text = stripAnsi(raw)
  return { raw, kind: "plain", runs: [{ text }], text, rest: "", time: "", cells: [], level: null }
}

/** Shown-text offsets of the current match on its line. */
function currentOffsets(raw: string, current: CurrentMatch): [number, number] | null {
  const map = ansiOffsetMap(raw)
  const out = mapMatches([current.start, current.end], map, Infinity)
  return out.length === 2 ? [out[0], out[1]] : null
}

/* ------------------------------------------------------------------ */
/* Toolbar, level filter, problems                                     */
/* ------------------------------------------------------------------ */

// On-demand UI, split out so Base UI's popover and dialog (and floating-ui)
// load on first use. Preloaded when the pointer or focus reaches a trigger.
const loadProblems = () => import("@ctrl-k/lapis-react/lib/log-viewer-problems")
const loadShortcuts = () => import("@ctrl-k/lapis-react/lib/log-viewer-shortcuts")
const loadMoreMenu = () => import("@ctrl-k/lapis-react/lib/log-viewer-menu")
const preloadProblems = () => void loadProblems()
const preloadShortcuts = () => void loadShortcuts()
const preloadMoreMenu = () => void loadMoreMenu()
const LazyProblemsPopover = React.lazy(() => loadProblems().then((m) => ({ default: m.LogViewerProblemsPopover })))
const LazyShortcutsDialog = React.lazy(() => loadShortcuts().then((m) => ({ default: m.LogViewerShortcutsDialog })))
const LazyMoreMenu = React.lazy(() => loadMoreMenu().then((m) => ({ default: m.LogViewerMoreMenu })))

// The default toolbar is a size container (design doc 5.3). Below 40rem it
// keeps problems, search and copy in one row and moves the level filter, wrap,
// density, follow and shortcuts into the "More log tools" menu. Container
// queries rather than measuring, so the server render is already right. The
// classes only match inside the default toolbar, so composed toolbars keep
// their layout.
//
// On coarse pointers Lapis grows icon buttons to 44px (globals.css), so a narrow
// toolbar there also moves Copy into the menu, drops the word "problems" sooner
// and, below 16rem, settles for 40px buttons (below 14.5rem without the
// problems icon).
const NARROW_HIDDEN = "@max-[40rem]/log-toolbar:hidden"
const NARROW_ICON =
  "@max-[40rem]/log-toolbar:size-7 pointer-coarse:@max-[16rem]/log-toolbar:min-h-10 pointer-coarse:@max-[16rem]/log-toolbar:min-w-10"

/** A toggle button: `aria-pressed` on a plain button, styled and labelled like Lapis `Toggle`. */
function PressedToggle({
  pressed,
  onPressedChange,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "onClick"> & { pressed: boolean; onPressedChange: (pressed: boolean) => void }) {
  const [buttonProps, tooltip] = useLabelTooltip({ onClick: () => onPressedChange(!pressed), ...props })
  return (
    <>
      <button
        type="button"
        aria-pressed={pressed}
        data-slot="toggle"
        data-pressed={pressed ? "" : undefined}
        className={cn(toggleVariants({ size: "sm" }), className)}
        {...buttonProps}
      />
      {tooltip}
    </>
  )
}

/** Toolbar container. Without children it holds the default tools. */
function LogViewerToolbar({ className, children, ...props }: React.ComponentProps<"div">) {
  const ctx = useLogViewer("LogViewerToolbar")
  return (
    <div
      role="group"
      aria-label={`${ctx.label} tools`}
      data-slot="log-viewer-toolbar"
      className={cn(
        "flex min-h-10 flex-wrap items-center gap-1 border-b bg-background px-2 py-1 text-foreground",
        children == null && "@container/log-toolbar",
        className,
      )}
      {...props}
    >
      {children ?? (
        // No box at 40rem and up, so a `className` on the toolbar still lays out
        // the tools. Narrow, it clips to one row; the margin and padding leave
        // room for focus rings inside the clip.
        <div className="contents @max-[40rem]/log-toolbar:-m-1 @max-[40rem]/log-toolbar:flex @max-[40rem]/log-toolbar:min-w-0 @max-[40rem]/log-toolbar:flex-1 @max-[40rem]/log-toolbar:items-center @max-[40rem]/log-toolbar:gap-0.5 @max-[40rem]/log-toolbar:overflow-hidden @max-[40rem]/log-toolbar:p-1">
          <LogViewerLevelFilter className={NARROW_HIDDEN} />
          <LogViewerProblems />
          <div className={cn("flex-1", NARROW_HIDDEN)} />
          <LogViewerViewControls />
        </div>
      )}
    </div>
  )
}

/** Wrap, layout, follow, search, copy and shortcuts buttons. */
function LogViewerViewControls() {
  const ctx = useLogViewer("LogViewerToolbar")
  const shortcut = (action: LogViewerAction) => {
    const keys = ctx.keymap[action]
    return keys.length ? keyLabel(keys[0]) : undefined
  }
  return (
    <div
      className="flex flex-wrap items-center gap-1 @max-[40rem]/log-toolbar:ml-auto @max-[40rem]/log-toolbar:shrink-0 @max-[40rem]/log-toolbar:flex-nowrap @max-[40rem]/log-toolbar:gap-0.5"
      data-slot="log-viewer-view-controls"
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={NARROW_HIDDEN}
        aria-label={`Wrap lines: ${WRAP_LABEL[ctx.wrap]}`}
        title={shortcut("cycleWrap") ? `Wrap (${shortcut("cycleWrap")})` : "Wrap"}
        onClick={() => ctx.setWrap(WRAP_ORDER[(WRAP_ORDER.indexOf(ctx.wrap) + 1) % WRAP_ORDER.length])}
      >
        <WrapTextIcon aria-hidden="true" />
        <span aria-hidden="true">{WRAP_LABEL[ctx.wrap]}</span>
      </Button>
      <PressedToggle
        className={NARROW_HIDDEN}
        aria-label="Compact rows"
        pressed={ctx.layout === "compact"}
        onPressedChange={(pressed) => ctx.setLayout(pressed ? "compact" : "inline")}
      >
        <Rows3Icon aria-hidden="true" />
      </PressedToggle>
      <PressedToggle
        className={NARROW_HIDDEN}
        aria-label="Follow new lines"
        pressed={ctx.follow}
        onPressedChange={(pressed) => {
          ctx.setFollow(pressed)
          if (pressed) ctx.apiRef.current?.scrollToEnd()
        }}
      >
        <ArrowDownToLineIcon aria-hidden="true" />
      </PressedToggle>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className={NARROW_ICON}
        aria-label="Search log"
        onClick={() => ctx.setSearchOpen(true)}
      >
        <SearchIcon aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className={cn(NARROW_ICON, "pointer-coarse:@max-[40rem]/log-toolbar:hidden")}
        aria-label="Copy selected lines"
        disabled={!ctx.selection && ctx.activeLine < 0}
        onClick={() => void ctx.copyLines()}
      >
        <CopyIcon aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className={NARROW_HIDDEN}
        aria-label="Keyboard shortcuts"
        aria-haspopup="dialog"
        onPointerEnter={preloadShortcuts}
        onFocus={preloadShortcuts}
        onClick={() => ctx.setShortcutsOpen(true)}
      >
        <KeyboardIcon aria-hidden="true" />
      </Button>
      <LogViewerMoreButton />
    </div>
  )
}

/** The "More log tools" menu button, shown only while the default toolbar is narrow. */
function LogViewerMoreButton() {
  const ctx = useLogViewer("LogViewerToolbar")
  const [open, setOpen] = React.useState(false)
  // Mounted from the first open on, so closing can animate and return focus.
  const [mounted, setMounted] = React.useState(false)
  const [keyboard, setKeyboard] = React.useState(false)
  const ref = React.useRef<HTMLButtonElement>(null)
  const filtered = ctx.levels.length < LEVEL_GROUPS.length
  // Widening to 40rem hides the button, which would leave the menu unanchored.
  React.useEffect(() => {
    const el = ref.current
    if (!open || !el || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => {
      if (getComputedStyle(el).display === "none") setOpen(false)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [open])
  const show = (viaKeyboard: boolean) => {
    setKeyboard(viaKeyboard)
    setMounted(true)
    setOpen(true)
  }
  return (
    <>
      <Button
        ref={ref}
        type="button"
        variant="ghost"
        size="icon-sm"
        // Hidden at 40rem and up, where every tool has its own button.
        className={cn("relative hidden @max-[40rem]/log-toolbar:inline-flex", NARROW_ICON)}
        aria-label={filtered ? "More log tools, levels filtered" : "More log tools"}
        aria-haspopup="menu"
        aria-expanded={open}
        data-popup-open={open ? "" : undefined}
        data-filtered={filtered ? "" : undefined}
        data-slot="log-viewer-more"
        onPointerEnter={preloadMoreMenu}
        onFocus={preloadMoreMenu}
        onClick={(e) => {
          // detail is 0 for a click from Enter or Space.
          if (open) setOpen(false)
          else show(e.detail === 0)
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault()
            show(true)
          }
        }}
      >
        <EllipsisIcon aria-hidden="true" />
        {filtered && (
          <span
            aria-hidden="true"
            data-slot="log-viewer-more-indicator"
            className="absolute top-0.5 right-0.5 size-2 rounded-full bg-primary ring-2 ring-background forced-colors:bg-[CanvasText]"
          />
        )}
      </Button>
      {mounted && (
        <React.Suspense fallback={null}>
          <LazyMoreMenu open={open} onOpenChange={setOpen} anchor={ref} keyboard={keyboard} />
        </React.Suspense>
      )}
    </>
  )
}

/** Level filter: toggle buttons with live counts ("Errors 12 · Warnings 340 · Info · Debug"). */
function LogViewerLevelFilter({ className, ...props }: React.ComponentProps<"div">) {
  const ctx = useLogViewer("LogViewerLevelFilter")
  const { mirror, levels, setLevels } = ctx
  const counts = levelCounts(mirror)
  return (
    <div
      role="group"
      aria-label="Show levels"
      data-slot="log-viewer-level-filter"
      className={cn("flex w-fit max-w-full flex-wrap items-center gap-0.5", className)}
      {...props}
    >
      {LEVEL_GROUPS.map((g) => (
        <PressedToggle
          key={g}
          pressed={levels.includes(g)}
          className="gap-1.5"
          onPressedChange={(on) => setLevels(toggleLevel(levels, g, on))}
        >
          {GROUP_LABEL[g]}
          {counts[g] !== undefined && (
            <span className="text-xs text-muted-foreground tabular-nums">{formatNumber(counts[g]!, ctx.locale)}</span>
          )}
        </PressedToggle>
      ))}
    </div>
  )
}

// The problems count in full or short ("1.2K"): thousands shorten on coarse
// pointers below 22rem, ten thousands also below 18rem. [thousands, ten thousands]
const COUNT_FULL = [
  "pointer-coarse:@max-[22rem]/log-toolbar:hidden",
  "@max-[18rem]/log-toolbar:hidden pointer-coarse:@max-[22rem]/log-toolbar:hidden",
] as const
const COUNT_SHORT = [
  "hidden pointer-coarse:@max-[22rem]/log-toolbar:inline",
  "hidden @max-[18rem]/log-toolbar:inline pointer-coarse:@max-[22rem]/log-toolbar:inline",
] as const

/** Problems: the "N problems" popover list plus previous/next problem buttons. */
function LogViewerProblems({ className, ...props }: React.ComponentProps<"div">) {
  const ctx = useLogViewer("LogViewerProblems")
  const { mirror, id } = ctx
  const [open, setOpen] = React.useState(false)
  // Mounted from the first open on, so closing can animate and return focus.
  const [mounted, setMounted] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const kinds = KIND_ORDER.filter((k) => mirror.markers.count(k) > 0)
  const total = kinds.reduce((n, k) => n + mirror.markers.count(k), 0)
  const keyHint = (action: LogViewerAction) => {
    const k = ctx.keymap[action][0]
    return k ? ` (${keyLabel(k)})` : ""
  }
  return (
    <div data-slot="log-viewer-problems" className={cn(
        // Narrow: its buttons join the toolbar row, so the count can give way
        // without its group overlapping the buttons after it.
        "flex items-center gap-0.5 @max-[40rem]/log-toolbar:contents",
        className,
      )} {...props}>
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="sm"
        // Narrow: smaller, and it gives way before the buttons after it do, so
        // "More log tools" is never pushed out of the row.
        className="@max-[40rem]/log-toolbar:h-7 @max-[40rem]/log-toolbar:min-w-7 @max-[40rem]/log-toolbar:shrink @max-[40rem]/log-toolbar:gap-1 @max-[40rem]/log-toolbar:overflow-hidden @max-[40rem]/log-toolbar:px-2 @max-[18rem]/log-toolbar:px-1.5"
        disabled={total === 0}
        aria-label={`${formatNumber(total, ctx.locale)} ${total === 1 ? "problem" : "problems"}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? `${id}-problems` : undefined}
        data-popup-open={open ? "" : undefined}
        onPointerEnter={preloadProblems}
        onFocus={preloadProblems}
        onClick={() => {
          setMounted(true)
          setOpen(!open)
        }}
      >
        {total > 0 && (
          <CircleXIcon aria-hidden="true" className="text-destructive pointer-coarse:@max-[14.5rem]/log-toolbar:hidden" />
        )}
        {/* When the default toolbar is very narrow the word goes and large counts
            shorten ("25K"); the aria-label keeps both. */}
        <span className="@max-[40rem]/log-toolbar:truncate">
          {total >= 1_000 ? (
            <>
              <span className={COUNT_FULL[total >= 10_000 ? 1 : 0]}>{formatNumber(total, ctx.locale)}</span>
              <span className={COUNT_SHORT[total >= 10_000 ? 1 : 0]}>{formatCompact(total, ctx.locale)}</span>
            </>
          ) : (
            formatNumber(total, ctx.locale)
          )}
          <span className="@max-[18rem]/log-toolbar:hidden pointer-coarse:@max-[22rem]/log-toolbar:hidden">
            {" "}
            {total === 1 ? "problem" : "problems"}
          </span>
        </span>
      </Button>
      {mounted && (
        <React.Suspense fallback={null}>
          <LazyProblemsPopover open={open} onOpenChange={setOpen} anchor={triggerRef} kinds={kinds} />
        </React.Suspense>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className={NARROW_ICON}
        aria-label={`Previous problem${keyHint("prevProblem")}`}
        disabled={total === 0}
        onClick={() => ctx.goToMarker(PROBLEM_KINDS, -1)}
      >
        <ChevronUpIcon aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className={NARROW_ICON}
        aria-label={`Next problem${keyHint("nextProblem")}`}
        disabled={total === 0}
        onClick={() => ctx.goToMarker(PROBLEM_KINDS, 1)}
      >
        <ChevronDownIcon aria-hidden="true" />
      </Button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

/** Floating find bar at the top right of the content (design doc 4.2). */
function LogViewerSearch({ className, ...props }: React.ComponentProps<"div">) {
  const ctx = useLogViewer("LogViewerSearch")
  const { mirror, id, query, label } = ctx
  const inputRef = useSearchInputRef()
  if (!ctx.searchOpen) return null
  const s = mirror.search
  const count = mirror.matchCount
  const fmt = (n: number) => formatNumber(n, ctx.locale)
  let index = -1
  if (ctx.current) {
    let i = mirror.matchIndexAt(ctx.current.line)
    const runs = mirror.matches
    while (i < count && runs[i * 3] === ctx.current.line && runs[i * 3 + 1] < ctx.current.start) i++
    index = i
  }
  const total = `${fmt(s.count)}${s.capped ? "+" : ""}`
  const end = mirror.firstLine + mirror.lineCount
  const pct = end > 0 ? Math.min(99, Math.floor(((s.searched - mirror.firstLine) / Math.max(1, mirror.lineCount)) * 100)) : 0
  const countText = !ctx.query
    ? ""
    : s.error
      ? "Invalid"
      : !s.done && count === 0
        ? `Searching… ${pct}%`
        : count === 0
          ? "No matches"
          : index >= 0
            ? `${fmt(index + 1)} of ${total}`
            : `${total} ${s.count === 1 ? "match" : "matches"}`
  const errorId = `${id}-search-error`
  const searchLabel = `Search ${label.toLowerCase()}`
  const invalid = !!s.error && !!query
  const countId = `${id}-search-count`
  const opts = ctx.searchOptions
  const toggle = (key: keyof LogSearchOptions, label: string, Icon: LucideIcon) => (
    <PressedToggle
      aria-label={label}
      pressed={!!opts[key]}
      onPressedChange={(pressed) => ctx.setSearchOptions({ ...opts, [key]: pressed })}
      className="h-7 min-w-7 px-1.5"
    >
      <Icon aria-hidden="true" />
    </PressedToggle>
  )
  return (
    <div
      role="search"
      aria-label={`Search ${ctx.label.toLowerCase()}`}
      data-slot="log-viewer-search"
      className={cn(
        "absolute top-2 right-4 z-40 flex w-[min(28rem,calc(100%-2rem))] flex-col gap-1 rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-(--shadow-floating)",
        className,
      )}
      {...props}
    >
      {/* Wraps when narrow: the input keeps ~8rem and the buttons move to a second row. */}
      <div className="flex flex-wrap items-center justify-end gap-1">
        <div
          data-slot="input-group"
          className="flex h-8 min-w-0 flex-[1_1_13rem] items-center rounded-lg border border-input transition-colors has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/75 has-[[aria-invalid=true]]:border-destructive has-[[aria-invalid=true]]:ring-3 has-[[aria-invalid=true]]:ring-destructive/20 dark:bg-input/30"
        >
          <SearchIcon aria-hidden="true" className="ml-2.5 size-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            className="h-full min-w-16 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground"
            aria-label={searchLabel}
            aria-describedby={invalid ? `${countId} ${errorId}` : countId}
            aria-invalid={invalid}
            placeholder="Search"
            value={query}
            spellCheck={false}
            autoComplete="off"
            data-slot="log-viewer-search-input"
            onChange={(e) => ctx.setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                ctx.goToMatch(e.shiftKey ? -1 : 1)
              } else if (e.key === "Escape") {
                e.preventDefault()
                ctx.setSearchOpen(false)
              }
            }}
          />
          <span id={countId} className="pr-2.5 text-xs whitespace-nowrap text-muted-foreground tabular-nums" data-slot="log-viewer-search-count">
            {countText}
          </span>
        </div>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Previous match" disabled={count === 0} onClick={() => ctx.goToMatch(-1)}>
          <ChevronUpIcon aria-hidden="true" />
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Next match" disabled={count === 0} onClick={() => ctx.goToMatch(1)}>
          <ChevronDownIcon aria-hidden="true" />
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Close search" onClick={() => ctx.setSearchOpen(false)}>
          <XIcon aria-hidden="true" />
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {toggle("caseSensitive", "Match case", CaseSensitiveIcon)}
        {toggle("wholeWord", "Whole word", WholeWordIcon)}
        {toggle("regex", "Regular expression", RegexIcon)}
        <PressedToggle
          aria-label="Show only matching lines"
          pressed={ctx.onlyMatches}
          onPressedChange={ctx.setOnlyMatches}
          className="h-7 min-w-7 px-1.5"
        >
          <ListFilterIcon aria-hidden="true" />
        </PressedToggle>
        {ctx.onlyMatches && (
          <div className="flex items-center gap-0.5 text-xs text-muted-foreground" role="group" aria-label="Context lines">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Fewer context lines"
              disabled={ctx.contextLines === 0}
              onClick={() => ctx.setContextLines(Math.max(0, ctx.contextLines - 1))}
            >
              <MinusIcon aria-hidden="true" />
            </Button>
            <span className="min-w-16 text-center tabular-nums" aria-live="off">
              {ctx.contextLines} context
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="More context lines"
              disabled={ctx.contextLines >= 20}
              onClick={() => ctx.setContextLines(Math.min(20, ctx.contextLines + 1))}
            >
              <PlusIcon aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
      {s.error && ctx.query ? (
        <p id={errorId} className="px-1 text-xs text-destructive" data-slot="log-viewer-search-error">
          {s.error}
        </p>
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Overview ruler                                                      */
/* ------------------------------------------------------------------ */

/** A 10px canvas beside the scrollbar with markers, matches and the viewport (design doc 5.1). `aria-hidden`. */
function LogViewerOverview({ className, ...props }: React.ComponentProps<"div">) {
  const ctx = useLogViewer("LogViewerOverview")
  const { mirror, version } = ctx
  const ref = React.useRef<HTMLCanvasElement>(null)
  const frame = React.useRef(0)
  const draw = React.useCallback(() => {
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      const canvas = ref.current
      if (!canvas) return
      const g = canvas.getContext("2d")
      if (!g) return
      const dpr = window.devicePixelRatio || 1
      const cssH = canvas.clientHeight || 0
      const cssW = canvas.clientWidth || 10
      const H = Math.max(1, Math.round(cssH * dpr))
      const W = Math.max(1, Math.round(cssW * dpr))
      if (canvas.height !== H) canvas.height = H
      if (canvas.width !== W) canvas.width = W
      g.clearRect(0, 0, W, H)
      const size = mirror.viewSize
      if (size === 0) return
      // Highest severity per device pixel row: 1 match, 2 custom, 3 warning, 4 problem.
      const buckets = new Uint8Array(H)
      const put = (line: number, sev: number) => {
        let pos: number
        if (mirror.filtered) {
          pos = mirror.viewPosition(line)
          if (mirror.viewLine(pos) !== line) return
        } else pos = line - mirror.firstLine
        const y = Math.min(H - 1, Math.floor((pos / size) * H))
        if (buckets[y] < sev) buckets[y] = sev
      }
      if (ctx.query) {
        const runs = mirror.matches
        let prev = -1
        for (let i = 0; i < runs.length; i += 3) {
          if (runs[i] !== prev) put((prev = runs[i]), 1)
        }
      }
      for (const kind of KIND_ORDER) {
        const sev = kind === "warning" ? 3 : kind === "custom" ? 2 : 4
        const lines = mirror.markers.lines(kind)
        for (let i = 0; i < lines.length; i++) put(lines[i], sev)
      }
      const forced = window.matchMedia?.("(forced-colors: active)").matches
      const cs = getComputedStyle(canvas)
      const color = (v: string, fallback: string) => (forced ? fallback : cs.getPropertyValue(v).trim() || fallback)
      const colors = [
        "",
        color("--log-highlight", "Mark"),
        color("--primary", "LinkText"),
        color("--log-warning", "CanvasText"),
        color("--destructive", "CanvasText"),
      ]
      const mark = Math.max(1, Math.round(2 * dpr))
      for (let y = 0; y < H; y++) {
        const sev = buckets[y]
        if (!sev) continue
        g.fillStyle = colors[sev]
        g.fillRect(0, Math.min(H - mark, y), W, mark)
      }
      const vp = ctx.apiRef.current?.viewportFraction()
      if (vp) {
        g.globalAlpha = 0.15
        g.fillStyle = forced ? "Highlight" : cs.getPropertyValue("--foreground").trim() || "gray"
        g.fillRect(0, vp.top * H, W, Math.max(4 * dpr, vp.size * H))
        g.globalAlpha = 1
      }
    })
  }, [mirror, ctx.query, ctx.apiRef])
  React.useEffect(() => {
    draw()
  }, [draw, version])
  React.useEffect(() => {
    ctx.scrollListeners.add(draw)
    return () => {
      ctx.scrollListeners.delete(draw)
    }
  }, [ctx.scrollListeners, draw])
  React.useEffect(() => () => cancelAnimationFrame(frame.current), [])
  const jump = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.height <= 0) return
    ctx.apiRef.current?.scrollToFraction((event.clientY - rect.top) / rect.height)
  }
  return (
    <div
      aria-hidden="true"
      data-slot="log-viewer-overview"
      className={cn("w-2.5 shrink-0 border-l bg-log-background forced-colors:border-[CanvasText]", className)}
      {...props}
    >
      <canvas
        ref={ref}
        className="block h-full w-full cursor-pointer"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId)
          jump(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture?.(e.pointerId)) jump(e)
        }}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Status bar                                                          */
/* ------------------------------------------------------------------ */

/** Status bar: lines, size, follow state (live logs only) and the active line. Not a live region. */
function LogViewerStatus({ className, ...props }: React.ComponentProps<"div">) {
  const ctx = useLogViewer("LogViewerStatus")
  const { mirror, locale, store } = ctx
  const { idle, bytesIngested, bytesQueued } = mirror.ingest
  const loading = !idle && bytesQueued > 0
  const pct = loading ? Math.floor((bytesIngested / (bytesIngested + bytesQueued)) * 100) : 100
  let col = 1
  if (ctx.current && ctx.current.line === ctx.activeLine) {
    const c = currentOffsets(mirror.getLine(ctx.current.line), ctx.current)
    if (c) col = c[0] + 1
  }
  const parts = [
    `${formatNumber(mirror.lineCount, locale)} ${mirror.lineCount === 1 ? "line" : "lines"}`,
    formatBytes(bytesIngested, locale),
  ]
  if (mirror.filtered) parts.push(`${formatNumber(mirror.viewSize, locale)} shown`)
  return (
    <div
      data-slot="log-viewer-status"
      className={cn(
        "flex min-h-7 items-center gap-3 border-t bg-background px-3 text-xs text-muted-foreground tabular-nums",
        className,
      )}
      {...props}
    >
      <span>{parts.join(" · ")}</span>
      {loading && <span>Loading… {pct}%</span>}
      {store.error && (
        <span className="truncate text-destructive" title={store.error.message}>
          {store.error.message}
        </span>
      )}
      {/* Follow only applies while lines can still arrive. */}
      {ctx.live && <span className="ml-auto">{ctx.follow ? "Following" : "Paused"}</span>}
      {ctx.activeLine >= 0 && (
        <span className={ctx.live ? undefined : "ml-auto"}>
          Ln {formatNumber(ctx.activeLine + 1, locale)}, Col {formatNumber(col, locale)}
        </span>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Shortcuts dialog                                                    */
/* ------------------------------------------------------------------ */

/** The keyboard shortcuts dialog, generated from the active keymap. Opened with `?` or the toolbar button; loaded on first open. */
function LogViewerShortcuts() {
  const { shortcutsOpen } = useLogViewer("LogViewerShortcuts")
  // Stays mounted after the first open, so closing can animate and return focus.
  const [mounted, setMounted] = React.useState(shortcutsOpen)
  if (shortcutsOpen && !mounted) setMounted(true)
  if (!mounted) return null
  return (
    <React.Suspense fallback={null}>
      <LazyShortcutsDialog />
    </React.Suspense>
  )
}

export {
  LogViewer,
  LogViewerToolbar,
  LogViewerLevelFilter,
  LogViewerProblems,
  LogViewerSearch,
  LogViewerContent,
  LogViewerOverview,
  LogViewerStatus,
  LogViewerShortcuts,
}
export type {
  LogViewerProps,
  LogViewerHandle,
  LogViewerSource,
  LogLayout,
  LogFormat,
  LogColumn,
  LogLineParts,
  LogCaptureFind,
  LogViewerOptions,
}
