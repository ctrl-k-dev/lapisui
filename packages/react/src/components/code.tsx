"use client"

import * as React from "react"
import { flushSync } from "react-dom"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { CopyButton } from "@ctrl-k/lapis-react/components/copy-button"
import { CodeBarContext } from "@ctrl-k/lapis-react/lib/code-bar"
import { useCodeLexer } from "@ctrl-k/lapis-react/hooks/use-code-lexer"
import { useOverflows } from "@ctrl-k/lapis-react/hooks/use-overflows"
import {
  languageLabel,
  type CodeLexer,
  type LiveLexer,
} from "@ctrl-k/lapis-react/lib/code-highlight"
import {
  estimateRows,
  indexLines,
  lineAtRow,
  lineEnd,
  setRows,
  type CodeLines,
} from "@ctrl-k/lapis-react/lib/code-lines"
import {
  lapisStyles,
  stylesOf,
  surfaceOf,
  type CodeTheme,
  type CodeThemeColors,
  type ScopeStyle,
  type ScopeStyles,
} from "@ctrl-k/lapis-react/lib/code-theme"
import { maxVirtual, rowTop, scrollScale, toReal, toVirtual } from "@ctrl-k/lapis-react/lib/log-scroll"
import { cn } from "@ctrl-k/lapis-react/lib/utils"

type CodeProps = {
  /** Text to display and copy. */
  code: string
  /**
   * Language to highlight, by name or alias in any case: `tsx`, `bash`, `py`.
   * Shown in a badge. Code in an unknown language stays plain.
   */
  language?: string
  /** Visible caption, shown in a header above the code. */
  title?: string
  /** Name of the scroll region. Default the title, the language followed by "code", or "Code". */
  label?: string
  /** Name and tooltip of the copy button. Default "Copy code". */
  copyLabel?: string
  /** Soft-wrap long lines instead of scrolling horizontally. */
  wrap?: boolean
  showLineNumbers?: boolean
  /** Your own colors for the page's light and dark mode, in the format of a Zed theme. Default the Lapis ones. */
  theme?: CodeTheme
  /**
   * Light or dark colors whatever the page has, for a reader who prefers that.
   * Default "auto", which follows the page.
   */
  mode?: "auto" | "light" | "dark"
  /** Styles for the outer figure. A large file scrolls in a fixed height, `h-128` unless this has another. */
  className?: string
}

/** More lines than this, and only those in view are mounted. */
const MAX_FULL_LINES = 500
/** Longer text is lexed in the background, and virtualized unless it has only a few, very long lines. */
const MAX_FULL_LENGTH = 100_000
const FEW_LINES = 25

/** The colors around the code of a theme with a background, mixed from it so they don't depend on the page's. Important, to win over the tokens where `mode` puts them on the same element. */
const CHROME = {
  light:
    "not-dark:bg-background not-dark:[--background:var(--code-light-background)]! not-dark:[--border:color-mix(in_oklab,var(--foreground)_15%,var(--background))]! not-dark:[--muted-foreground:color-mix(in_oklab,var(--foreground)_65%,var(--background))]! not-dark:[--muted:color-mix(in_oklab,var(--foreground)_8%,var(--background))]! not-dark:[--ring:var(--foreground)]!",
  dark: "dark:bg-background dark:[--background:var(--code-dark-background)]! dark:[--border:color-mix(in_oklab,var(--foreground)_15%,var(--background))]! dark:[--muted-foreground:color-mix(in_oklab,var(--foreground)_65%,var(--background))]! dark:[--muted:color-mix(in_oklab,var(--foreground)_8%,var(--background))]! dark:[--ring:var(--foreground)]!",
}

type Surface = ReturnType<typeof surfaceOf>

/** What a mode of the theme leaves out is Lapis's. */
function surfaceClass({ light, dark }: Surface) {
  return cn(
    light.background && CHROME.light,
    light.foreground && "not-dark:[--foreground:var(--code-light-foreground)]!",
    dark.background && CHROME.dark,
    dark.foreground && "dark:[--foreground:var(--code-dark-foreground)]!"
  )
}

/** Read-only code with syntax highlighting and a copy button, for blocks rather than inline code. Renders only the lines in view of a large file. */
function Code({
  code,
  title,
  language,
  label,
  copyLabel = "Copy code",
  wrap = false,
  showLineNumbers = false,
  theme,
  mode = "auto",
  className,
}: CodeProps) {
  const preRef = React.useRef<HTMLPreElement>(null)
  const lines = React.useMemo(() => indexLines(code), [code])
  const long = code.length > MAX_FULL_LENGTH
  const virtual = lines.count > MAX_FULL_LINES || (long && lines.count > FEW_LINES)
  const styles = theme ? stylesOf(theme) : lapisStyles
  const surface = theme && surfaceOf(theme)
  const { lexer, live } = useCodeLexer(code, language, !long ? "full" : virtual ? "live" : "off")

  // A new value whenever the text's size may have changed, to measure again.
  const content = React.useMemo(
    () => ({ code, lexer, virtual, wrap, showLineNumbers }),
    [code, lexer, virtual, wrap, showLineNumbers]
  )
  const overflows = useOverflows(preRef, content)
  useKeptSelection(preRef, lines)
  const badge = language && languageLabel(language)

  const bar = React.useContext(CodeBarContext) && !title
  const actions = (
    <div
      data-slot="code-actions"
      // Beside a long title it keeps its width, up to half the header, and room for the button.
      className={cn("flex min-w-0 max-w-[max(50%,4rem)] items-center gap-1.5", title ? "shrink-0" : "m-2", bar && "max-sm:hidden")}
    >
      {badge && (
        <Badge variant="outline" className="min-w-0 shrink">
          <span className="truncate font-mono">{badge}</span>
        </Badge>
      )}
      <CopyButton value={code} label={copyLabel} />
    </div>
  )

  const viewport: React.ComponentProps<"pre"> = {
    tabIndex: overflows ? 0 : undefined,
    role: overflows ? "region" : undefined,
    "aria-label": overflows ? label || title || (badge ? `${badge} code` : "Code") : undefined,
    style: showLineNumbers
      ? ({ "--code-digits": `${Math.max(2, String(lines.count).length)}ch` } as React.CSSProperties)
      : undefined,
    className: cn(
      "min-w-0 flex-1 rounded-lg font-mono text-sm leading-relaxed outline-none selection:bg-primary/25 focus-visible:ring-3 focus-visible:ring-ring/75",
      wrap && "break-words whitespace-pre-wrap"
    ),
  }

  return (
    <figure
      data-slot="code"
      data-lang={language}
      data-highlighted={lexer ? "" : undefined}
      className={cn(
        "flex min-w-0 flex-col rounded-lg border text-foreground",
        // The Lapis surface lets the page through, so a mode of its own needs the page's color of that mode under it.
        mode === "auto" ? "bg-muted/50" : [mode, "bg-[color-mix(in_srgb,var(--muted)_50%,var(--background))]"],
        surface && surfaceClass(surface),
        virtual && "h-128 max-h-dvh",
        className
      )}
      style={
        {
          "--code-light-background": surface?.light.background,
          "--code-light-foreground": surface?.light.foreground,
          "--code-dark-background": surface?.dark.background,
          "--code-dark-foreground": surface?.dark.foreground,
        } as React.CSSProperties
      }
    >
      {title && (
        <figcaption
          data-slot="code-header"
          className="flex items-center justify-between gap-2 border-b py-1 pr-2 pl-4"
        >
          <span data-slot="code-title" className="truncate font-mono text-xs text-muted-foreground">
            {title}
          </span>
          {actions}
        </figcaption>
      )}
      {bar && (
        // The same again rather than one that moves, so that reading and tab order match what is seen.
        <div data-slot="code-bar" className="flex items-center justify-between gap-2 border-b py-1 pr-2 pl-4 sm:hidden">
          <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">{badge}</span>
          <CopyButton value={code} label={copyLabel} />
        </div>
      )}
      <div data-slot="code-body" className={cn("flex items-start", virtual && "min-h-0 flex-1")}>
        {virtual ? (
          <VirtualLines
            preRef={preRef}
            viewport={viewport}
            lines={lines}
            lexer={lexer}
            styles={styles}
            live={live}
            wrap={wrap}
            showLineNumbers={showLineNumbers}
          />
        ) : (
          <pre
            ref={preRef}
            data-slot="code-content"
            {...viewport}
            className={cn(viewport.className, "overflow-x-auto p-4")}
          >
            <code data-slot="code-text">
              {Array.from({ length: lines.count }, (_, index) => (
                <Line key={index} {...lineProps(lines, lexer, styles, index, showLineNumbers)} index={index} />
              ))}
            </code>
          </pre>
        )}
        {!title && actions}
      </div>
    </figure>
  )
}

// ── Lines ───────────────────────────────────────────────────────────────────

/** A stretch of a line up to `end`, and how it looks. */
type StyledRun = [end: number, style: ScopeStyle | undefined]

type LineProps = {
  text: string
  /** The line's terminator, so the rendered text is exactly `code`. */
  eol: string
  runs: readonly StyledRun[] | undefined
  number: number | undefined
  /** Lines are found by it in the DOM. */
  index: number
  className?: string
}

function lineProps(
  lines: CodeLines,
  lexer: CodeLexer | undefined,
  styles: ScopeStyles,
  index: number,
  numbered: boolean
): Omit<LineProps, "index"> {
  const end = lineEnd(lines, index)
  const text = lines.code.slice(lines.starts[index], end)
  let runs: StyledRun[] | undefined
  for (const [end, scope] of lexer?.runs(index) ?? []) {
    const style = styles(scope)
    const last = runs?.at(-1)
    if (last && last[1] === style) last[0] = end
    else (runs ??= []).push([end, style])
  }
  return {
    text,
    eol: lines.code.slice(end, lines.starts[index + 1]),
    // Runs only place colours over the text. If they don't fit it exactly, it stays plain.
    runs: runs?.at(-1)?.[0] === text.length ? runs : undefined,
    number: numbered ? index + 1 : undefined,
  }
}

function sameRuns(a: LineProps["runs"], b: LineProps["runs"]) {
  return a?.length === b?.length && (a ?? []).every(([end, style], i) => end === b![i]![0] && style === b![i]![1])
}

/** One line. Runs compare by value, so lexing streamed text again renders only the lines it changed. */
const Line = React.memo(
  function Line({ text, eol, runs, number, index, className }: LineProps) {
    return (
      <span data-slot="code-line" data-line={number} data-index={index} className={className}>
        {runs?.map(([end, style], i) => {
          const content = text.slice(i ? runs[i - 1]![0] : 0, end)
          return style ? (
            <span
              key={i}
              data-slot="code-token"
              className={style.className}
              style={
                style.light ? ({ "--code-light": style.light, "--code-dark": style.dark } as React.CSSProperties) : undefined
              }
            >
              {content}
            </span>
          ) : (
            content
          )
        }) ?? text}
        {eol}
      </span>
    )
  },
  (a, b) =>
    a.text === b.text &&
    a.eol === b.eol &&
    a.number === b.number &&
    a.index === b.index &&
    a.className === b.className &&
    sameRuns(a.runs, b.runs)
)

// ── Virtualized lines ───────────────────────────────────────────────────────

/** Lines mounted above and below the viewport. */
const OVERSCAN = 20
/** Space around the lines in px, the `p-4` of a small file. */
const PADDING = 16

/** What the server and the first render assume: `h-128`, and `text-sm leading-relaxed`. */
const FIRST_VIEW = { top: 0, height: 512, lineHeight: 22.75, columns: 80 }

/**
 * A scroll area that mounts the lines in view. Heights are in visual rows of one
 * line height: one per line, or with `wrap` an estimate that is corrected once a
 * line has mounted. The mounted lines flow in one positioned block.
 */
function VirtualLines({
  preRef,
  viewport,
  lines,
  lexer,
  styles,
  live,
  wrap,
  showLineNumbers,
}: {
  preRef: React.RefObject<HTMLPreElement | null>
  viewport: React.ComponentProps<"pre">
  lines: CodeLines
  lexer: CodeLexer | undefined
  styles: ScopeStyles
  live: LiveLexer | undefined
  wrap: boolean
  showLineNumbers: boolean
}) {
  const [view, setView] = React.useState(FIRST_VIEW)
  const [pins, setPins] = React.useState<readonly number[]>([])
  const [measurements, remeasured] = React.useReducer((n: number) => n + 1, 0)

  const { lineHeight } = view
  const columns = wrap ? view.columns : 0
  const rows = React.useMemo(() => (columns ? estimateRows(lines, columns) : null), [lines, columns])
  const offsetOf = (line: number) => PADDING + (rows ? rows[line]! : line) * lineHeight
  const lineAt = (offset: number) => lineAtRow(rows, lines.count, (offset - PADDING) / lineHeight)

  const scale = scrollScale(offsetOf(lines.count) + PADDING, view.height)
  const offset = toVirtual(view.top, scale)
  const start = Math.max(0, lineAt(offset) - OVERSCAN)
  const end = Math.min(lines.count, lineAt(offset + view.height) + 1 + OVERSCAN)

  React.useLayoutEffect(() => {
    const pre = preRef.current
    if (!pre) return
    const measure = () => {
      const style = getComputedStyle(pre)
      const height = pre.clientHeight || FIRST_VIEW.height
      const lineHeight = parseFloat(style.lineHeight) || FIRST_VIEW.lineHeight
      // A monospace character is about 0.6em wide. It only has to be a good estimate.
      const width = (pre.clientWidth - 2 * PADDING) / (parseFloat(style.fontSize) * 0.6)
      const columns = width >= 1 ? Math.floor(width) : FIRST_VIEW.columns
      setView((v) =>
        v.height === height && v.lineHeight === lineHeight && v.columns === columns
          ? v
          : { ...v, height, lineHeight, columns }
      )
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(pre)
    return () => observer.disconnect()
  }, [preRef])

  React.useEffect(() => live?.want(end), [live, lines, end])

  // The line at the top of the viewport, kept there when lines above it turn out
  // taller or shorter. At the end it is the end that stays.
  const anchor = React.useRef({ line: 0, delta: 0, atEnd: false, lines })
  const onScroll = (event: React.UIEvent<HTMLPreElement>) => {
    const top = event.currentTarget.scrollTop
    if (top === view.top) return
    const offset = toVirtual(top, scale)
    const line = lineAt(offset)
    anchor.current = { line, delta: offset - offsetOf(line), atEnd: offset >= maxVirtual(scale) - 1, lines }
    // Before the browser paints the scrolled position.
    flushSync(() => setView((v) => ({ ...v, top })))
  }
  // After every render, as any can mount lines. It renders again only when a height was off.
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  React.useLayoutEffect(() => {
    const pre = preRef.current
    if (!pre || !rows) return
    const measured = new Map<number, number>()
    for (const line of pre.querySelectorAll<HTMLElement>("[data-index]")) {
      const index = Number(line.dataset.index)
      // Not the pinned ones, which are out of the flow.
      if (index < start || index >= end || !line.offsetHeight) continue
      measured.set(index, Math.max(1, Math.round(line.offsetHeight / lineHeight)))
    }
    if (setRows(rows, measured)) remeasured()
  })
  const total = scale.total
  React.useLayoutEffect(() => {
    const pre = preRef.current
    const { line, delta, atEnd, lines: anchored } = anchor.current
    if (!pre || pre.scrollTop === 0 || line >= lines.count) return
    // A line that wraps less than it did may end above where the viewport started in it. Then show its last row.
    const height = offsetOf(line + 1) - offsetOf(line)
    const within = delta < height ? delta : height - lineHeight
    const target = atEnd && anchored === lines ? maxVirtual(scale) : offsetOf(line) + within
    const top = toReal(target, scale)
    if (Math.abs(top - pre.scrollTop) < 1) return
    pre.scrollTop = top
    setView((v) => ({ ...v, top: pre.scrollTop }))
    // Only when heights change. Scrolling moves the anchor instead.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [total, view.height, lineHeight, rows, measurements])

  // Lines where the selection starts and ends stay mounted, or scrolling them
  // away would change the selection.
  React.useEffect(() => {
    const update = () => {
      const pre = preRef.current
      const selection = document.getSelection()
      const found = [selection?.anchorNode, selection?.focusNode]
        .map((node) => (node && pre?.contains(node) ? lineElement(node)?.dataset.index : undefined))
        .filter((index) => index !== undefined)
        .map(Number)
        .sort((a, b) => a - b)
      setPins((pins) => (pins.join() === found.join() ? pins : found))
    }
    document.addEventListener("selectionchange", update)
    return () => document.removeEventListener("selectionchange", update)
  }, [preRef])

  /** Since Ctrl/Cmd+A, until the pointer or focus goes elsewhere. */
  const allSelected = React.useRef(false)
  const endSelectAll = () => {
    allSelected.current = false
  }
  const onKeyDown = (event: React.KeyboardEvent<HTMLPreElement>) => {
    if (event.key.toLowerCase() !== "a" || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return
    event.preventDefault()
    allSelected.current = true
    document.getSelection()?.selectAllChildren(event.currentTarget)
  }
  React.useLayoutEffect(() => {
    // Safari moves the ends of the selection into the mounted lines, so select the new ones too.
    if (allSelected.current && preRef.current) document.getSelection()?.selectAllChildren(preRef.current)
  }, [preRef, start, end])
  const onCopy = (event: React.ClipboardEvent<HTMLPreElement>) => {
    const selection = document.getSelection()
    if (!selection?.rangeCount || selection.isCollapsed) return
    if (allSelected.current) {
      event.preventDefault()
      event.clipboardData.setData("text/plain", lines.code)
      return
    }
    const range = selection.getRangeAt(0)
    const from = sourceOffset(event.currentTarget, lines, range.startContainer, range.startOffset)
    const to = sourceOffset(event.currentTarget, lines, range.endContainer, range.endOffset)
    if (from === undefined || to === undefined) return
    event.preventDefault()
    event.clipboardData.setData("text/plain", lines.code.slice(from, to))
  }

  // One keyed list in file order, so a line keeps its element when it is pinned.
  const shown = Array.from({ length: end - start }, (_, i) => start + i)
  const pinned = [...new Set(pins)].filter((index) => index < lines.count && (index < start || index >= end))
  const mounted = [...shown, ...pinned].sort((a, b) => a - b)

  return (
    <pre
      ref={preRef}
      data-slot="code-content"
      data-virtual=""
      {...viewport}
      onScroll={onScroll}
      onKeyDown={onKeyDown}
      onPointerDown={endSelectAll}
      onBlur={endSelectAll}
      onCopy={onCopy}
      className={cn(viewport.className, "self-stretch overflow-auto [overflow-anchor:none]")}
    >
      <code
        data-slot="code-text"
        className={cn("relative block h-(--code-height)", !wrap && "min-w-[max(100%,var(--code-width))]")}
        style={
          {
            "--code-height": `${scale.spacer}px`,
            // Of the widest line in the file, so it doesn't change as lines mount.
            "--code-width": `calc(${lines.columns}ch + ${2 * PADDING}px${showLineNumbers ? " + var(--code-digits) + 1.5ch" : ""})`,
          } as React.CSSProperties
        }
      >
        <span
          data-slot="code-lines"
          className="absolute inset-x-0 top-(--code-top) block px-4"
          style={{ "--code-top": `${rowTop(offsetOf(start), offset, view.top)}px` } as React.CSSProperties}
        >
          {mounted.map((index) => (
            <Line
              key={index}
              {...lineProps(lines, lexer, styles, index, showLineNumbers)}
              index={index}
              // A pinned line is out of the flow and out of sight.
              className={index < start || index >= end ? "absolute -top-[9999px] block" : "block"}
            />
          ))}
        </span>
      </code>
    </pre>
  )
}

function lineElement(node: Node): HTMLElement | null {
  const element = node instanceof Element ? node : node.parentElement
  return element?.closest<HTMLElement>("[data-index]") ?? null
}

/** The offset in the source of a point in the DOM, or undefined when it is outside the code. */
function sourceOffset(pre: HTMLElement, lines: CodeLines, node: Node, offset: number): number | undefined {
  if (!pre.contains(node)) return undefined
  const line = lineElement(node)
  if (line) {
    const before = document.createRange()
    before.setStart(line, 0)
    before.setEnd(node, offset)
    const index = Number(line.dataset.index)
    return Math.min(lines.starts[index]! + before.toString().length, lines.starts[index + 1]!)
  }
  // Between lines, or around them all.
  const next = node instanceof Element ? node.childNodes[offset] : undefined
  if (next instanceof HTMLElement && next.dataset.index) return lines.starts[Number(next.dataset.index)]
  return offset === 0 ? 0 : lines.code.length
}

/** The point in the DOM of an offset in the source, or undefined when its line isn't mounted. */
function domPoint(pre: HTMLElement, lines: CodeLines, offset: number): [Node, number] | undefined {
  const index = lineAtRow(lines.starts, lines.count, offset)
  const line = pre.querySelector(`[data-index="${index}"]`)
  if (!line) return undefined
  let left = offset - lines.starts[index]!
  const texts = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
  while (texts.nextNode()) {
    const text = texts.currentNode as Text
    if (left <= text.length) return [text, left]
    left -= text.length
  }
  return undefined
}

/** An end of a selection: its offset in the source if it is in the code, and what the browser moves it by. */
type SelectionEnd = { node: Node; text: string | null; children: ChildNode[]; source: number | undefined }

/** Highlighting a line replaces the nodes in it, which would move or drop a selection that starts or ends there. */
function useKeptSelection(ref: React.RefObject<HTMLElement | null>, lines: CodeLines) {
  const kept = React.useRef<{ lines: CodeLines; anchor: SelectionEnd; focus: SelectionEnd }>(undefined)
  React.useEffect(() => {
    const update = () => {
      const pre = ref.current
      const selection = document.getSelection()
      kept.current = undefined
      if (!pre || !selection?.anchorNode || !selection.focusNode || selection.isCollapsed) return
      if (!pre.contains(selection.anchorNode) && !pre.contains(selection.focusNode)) return
      const end = (node: Node, offset: number): SelectionEnd => ({
        node,
        text: node.nodeValue,
        children: [...node.childNodes],
        source: sourceOffset(pre, lines, node, offset),
      })
      kept.current = {
        lines,
        anchor: end(selection.anchorNode, selection.anchorOffset),
        focus: end(selection.focusNode, selection.focusOffset),
      }
    }
    document.addEventListener("selectionchange", update)
    return () => document.removeEventListener("selectionchange", update)
  }, [ref, lines])
  // After every render, as any can highlight lines.
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  React.useLayoutEffect(() => {
    const pre = ref.current
    const selection = document.getSelection()
    if (!pre || !kept.current || !selection) return
    const { lines: before, anchor, focus } = kept.current
    const changed = ({ node, text, children, source }: SelectionEnd) =>
      source !== undefined &&
      (!node.isConnected ||
        node.nodeValue !== text ||
        node.childNodes.length !== children.length ||
        children.some((child, i) => child !== node.childNodes[i]))
    if (!changed(anchor) && !changed(focus)) return
    // Streamed text only grows, so the offsets still hold.
    if (before !== lines && !lines.code.startsWith(before.code)) return
    const point = ({ source }: SelectionEnd, node: Node | null, offset: number): [Node, number] | undefined =>
      source !== undefined ? domPoint(pre, lines, source) : node ? [node, offset] : undefined
    const from = point(anchor, selection.anchorNode, selection.anchorOffset)
    const to = point(focus, selection.focusNode, selection.focusOffset)
    if (from && to) selection.setBaseAndExtent(...from, ...to)
  })
}

export { Code }
export type { CodeProps, CodeTheme, CodeThemeColors }
