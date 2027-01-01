"use client"

// Shared by the LogViewer parts and its lazily loaded popups (problems list,
// shortcuts dialog), so both sides read one context without a runtime cycle.
import * as React from "react"
import {
  BugIcon,
  CircleXIcon,
  FlagIcon,
  FlaskConicalOffIcon,
  PackageXIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react"

import type {
  LogColumn,
  LogLayout,
  LogViewerOptions,
} from "@ctrl-k/lapis-react/components/log-viewer"
import type { AnsiMode } from "@ctrl-k/lapis-react/lib/log-ansi"
import type { LogMarkerKind, LogSearchOptions } from "@ctrl-k/lapis-react/lib/log-chunk"
import type { LogWrap } from "@ctrl-k/lapis-react/lib/log-heights"
import type { LogFields } from "@ctrl-k/lapis-react/lib/log-json"
import type { LogViewerKeymap } from "@ctrl-k/lapis-react/lib/log-keymap"
import type { LogMirror } from "@ctrl-k/lapis-react/lib/log-mirror"
import type { LogStore } from "@ctrl-k/lapis-react/lib/log-store"
import type { HighlightRule } from "@ctrl-k/lapis-react/lib/log-tokenize"

export const KIND_ICON: Record<LogMarkerKind, LucideIcon> = {
  "build-failed": PackageXIcon,
  "test-failed": FlaskConicalOffIcon,
  exception: BugIcon,
  error: CircleXIcon,
  warning: TriangleAlertIcon,
  custom: FlagIcon,
}
export const KIND_COLOR: Record<LogMarkerKind, string> = {
  "build-failed": "text-destructive",
  "test-failed": "text-destructive",
  exception: "text-destructive",
  error: "text-destructive",
  warning: "text-log-warning",
  custom: "text-primary",
}
export const KIND_GROUP: Record<LogMarkerKind, string> = {
  "build-failed": "Build failed",
  "test-failed": "Test failed",
  exception: "Exceptions",
  error: "Errors",
  warning: "Warnings",
  custom: "Markers",
}

/** Level filter groups. Lines with no level count as info. */
export type LevelGroup = "error" | "warn" | "info" | "debug"

export const LEVEL_GROUPS: readonly LevelGroup[] = ["error", "warn", "info", "debug"]
export const GROUP_LABEL: Record<LevelGroup, string> = {
  error: "Errors",
  warn: "Warnings",
  info: "Info",
  debug: "Debug",
}

/** Turns a level group on or off. At least one level stays on: turning off the last one shows them all. */
export function toggleLevel(levels: readonly LevelGroup[], group: LevelGroup, on: boolean): readonly LevelGroup[] {
  const v = on ? [...levels, group] : levels.filter((x) => x !== group)
  return v.length ? LEVEL_GROUPS.filter((x) => v.includes(x)) : LEVEL_GROUPS
}

/** Problem counts shown beside the Errors and Warnings filters. */
export function levelCounts(mirror: LogMirror): Partial<Record<LevelGroup, number>> {
  const m = mirror.markers
  return {
    error: m.count("error") + m.count("exception") + m.count("test-failed") + m.count("build-failed"),
    warn: m.count("warning"),
  }
}

export const WRAP_ORDER: readonly LogWrap[] = ["off", "char", "word"]
export const WRAP_LABEL: Record<LogWrap, string> = { off: "Off", char: "Character", word: "Word" }

export const px = (n: number) => `${n}px`

const numberFormats = new Map<string, Intl.NumberFormat>()
export function formatNumber(n: number, locale?: string): string {
  const key = locale ?? ""
  let f = numberFormats.get(key)
  if (!f) {
    f = new Intl.NumberFormat(locale)
    numberFormats.set(key, f)
  }
  return f.format(n)
}

const compactFormats = new Map<string, Intl.NumberFormat>()
/** A short count for tight spaces: "25K", "1.2M". */
export function formatCompact(n: number, locale?: string): string {
  const key = locale ?? ""
  let f = compactFormats.get(key)
  if (!f) {
    f = new Intl.NumberFormat(locale, { notation: "compact" })
    compactFormats.set(key, f)
  }
  return f.format(n)
}

export interface CurrentMatch {
  line: number
  start: number
  end: number
}

export interface ContentApi {
  /** Scrolls a line (absolute index) into view. */
  scrollToLine(line: number, align: "start" | "center" | "end" | "auto", onlyIfHidden?: boolean): void
  /** Whether a line is fully in the viewport. */
  isLineVisible(line: number): boolean
  /** First line in the viewport, or -1. */
  firstVisibleLine(): number
  /** Rows per page. */
  pageRows(): number
  /** Scroll position as fractions of the content: top and height of the viewport. */
  viewportFraction(): { top: number; size: number }
  /** Centers the viewport on a fraction of the content. */
  scrollToFraction(f: number): void
  /** Scrolls to the end. */
  scrollToEnd(): void
  /** Focuses the grid. */
  focus(): void
}

export interface LogViewerContextValue {
  id: string
  store: LogStore
  /** Lines can still arrive: a `store` was passed and its input has not ended. */
  live: boolean
  mirror: LogMirror
  version: number
  label: string
  locale?: string
  layout: LogLayout
  setLayout: (layout: LogLayout) => void
  wrap: LogWrap
  setWrap: (wrap: LogWrap) => void
  follow: boolean
  setFollow: (follow: boolean) => void
  /** View size when follow was paused, for the "N new lines" pill. */
  pausedAt: number
  activeLine: number
  setActiveLine: (line: number) => void
  selection: { anchor: number; focus: number } | null
  setSelection: (selection: { anchor: number; focus: number } | null) => void
  searchOpen: boolean
  setSearchOpen: (open: boolean) => void
  query: string
  setQuery: (query: string) => void
  searchOptions: LogSearchOptions
  setSearchOptions: (options: LogSearchOptions) => void
  onlyMatches: boolean
  setOnlyMatches: (on: boolean) => void
  contextLines: number
  setContextLines: (n: number) => void
  current: CurrentMatch | null
  goToMatch: (dir: 1 | -1) => void
  levels: readonly LevelGroup[]
  setLevels: (levels: readonly LevelGroup[]) => void
  shortcutsOpen: boolean
  setShortcutsOpen: (open: boolean) => void
  goToMarker: (kinds: readonly LogMarkerKind[], dir: 1 | -1) => number
  jumpToLine: (line: number) => void
  copyLines: () => Promise<void>
  selectionText: () => string
  announce: (message: string, key?: string, minIntervalMs?: number) => void
  apiRef: React.RefObject<ContentApi | null>
  scrollListeners: Set<() => void>
  searchInputRef: React.RefObject<HTMLInputElement | null>
  // settings
  format: "text" | "jsonl" | "logfmt"
  /** The JSON/logfmt parsers, once loaded (`format` stays "text" until then). */
  json: typeof import("@ctrl-k/lapis-react/lib/log-json") | null
  fields?: LogFields
  columns?: readonly LogColumn[]
  highlights?: readonly HighlightRule[]
  ansi: AnsiMode
  syntax: boolean
  parseLine?: LogViewerOptions["parseLine"]
  showLineNumbers: boolean
  showTimestamps?: boolean
  maxRenderedLineLength: number
  keymap: LogViewerKeymap
  keyboardShortcuts: boolean
  lineActions?: LogViewerOptions["lineActions"]
  renderGutter?: LogViewerOptions["renderGutter"]
  gutterWidth: number
  height: "fill" | "content"
  maxHeight: string | number
  initialLines: number
  ssrLines: readonly string[] | null
  narrow: boolean
}

export const LogViewerContext = React.createContext<LogViewerContextValue | null>(null)

/** The search input ref, read from context without touching other context values. */
export function useSearchInputRef(): React.RefObject<HTMLInputElement | null> {
  const ctx = React.useContext(LogViewerContext)
  if (!ctx) throw new Error("LogViewerSearch must be used inside <LogViewer>.")
  return ctx.searchInputRef
}

export function useLogViewer(part: string): LogViewerContextValue {
  const ctx = React.useContext(LogViewerContext)
  if (!ctx) throw new Error(`${part} must be used inside <LogViewer>.`)
  return ctx
}
