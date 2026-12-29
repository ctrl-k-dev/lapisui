"use client"

// The LogViewer problems popover. Loaded on first open (and preloaded when
// the pointer or focus reaches the trigger), so Base UI's popover and
// floating-ui stay out of the main LogViewer import.
import * as React from "react"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import { useVirtualizer } from "@tanstack/react-virtual"
import { cn } from "cn"

import { stripAnsi } from "@ctrl-k/lapis-react/lib/log-ansi"
import { MARKER_LABELS, type LogMarkerKind } from "@ctrl-k/lapis-react/lib/log-chunk"
import {
  formatNumber,
  KIND_COLOR,
  KIND_GROUP,
  KIND_ICON,
  px,
  useLogViewer,
} from "@ctrl-k/lapis-react/lib/log-viewer-context"

interface LogViewerProblemsPopoverProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The toolbar trigger: the popover anchors to it and returns focus to it. */
  anchor: React.RefObject<HTMLButtonElement | null>
  kinds: readonly LogMarkerKind[]
}

/** The problems popover, anchored to the "N problems" button in the toolbar. */
function LogViewerProblemsPopover({ open, onOpenChange, anchor, kinds }: LogViewerProblemsPopoverProps) {
  const { id } = useLogViewer("LogViewerProblems")
  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(next, details) => {
        // The trigger is a plain button outside the popover: let its own
        // click toggle, instead of closing here and reopening on click.
        if (!next && details.reason === "outside-press" && anchor.current?.contains(details.event.target as Node | null)) return
        onOpenChange(next)
      }}
    >
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner anchor={anchor} side="bottom" align="start" sideOffset={4} collisionPadding={16} className="isolate z-popover">
          <PopoverPrimitive.Popup
            id={`${id}-problems`}
            data-slot="popover-content"
            aria-label="Problems"
            initialFocus={false}
            finalFocus={anchor}
            className={cn(
              "z-popover flex max-h-(--available-height) w-[min(24rem,calc(100vw-2rem))] origin-(--transform-origin) flex-col overflow-y-auto rounded-lg bg-popover p-0 text-sm text-popover-foreground shadow-(--shadow-floating) ring-1 ring-foreground/10 outline-hidden duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            )}
          >
            {open && <ProblemsList kinds={kinds} onPick={() => onOpenChange(false)} />}
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

/** The problems listbox, virtualized, grouped by kind. */
function ProblemsList({ kinds, onPick }: { kinds: readonly LogMarkerKind[]; onPick: () => void }) {
  const ctx = useLogViewer("LogViewerProblems")
  const { mirror, id } = ctx
  const listRef = React.useRef<HTMLDivElement>(null)
  // Flat rows: a header per kind, then its markers. Resolved by prefix sums,
  // so 1M warnings cost the same as 3.
  const groups = kinds.map((k) => ({ kind: k, lines: mirror.markers.lines(k) }))
  const starts: number[] = []
  let size = 0
  for (const g of groups) {
    starts.push(size)
    size += 1 + g.lines.length
  }
  const rowAt = (i: number): { kind: LogMarkerKind; line: number } => {
    let g = groups.length - 1
    while (g > 0 && starts[g] > i) g--
    const k = i - starts[g]
    return { kind: groups[g].kind, line: k === 0 ? -1 : groups[g].lines[k - 1] }
  }
  const [activeIndex, setActiveIndex] = React.useState(size > 1 ? 1 : -1)
  // The virtualizer's results are rendered here and never passed to memoized
  // children, so React Compiler skipping this component is what we want.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: size,
    getScrollElement: () => listRef.current,
    estimateSize: () => 32,
    overscan: 8,
    initialRect: { width: 384, height: 320 },
    observeElementRect: (instance, cb) => {
      const el = instance.scrollElement
      if (!el) return
      const h = el.clientHeight
      cb(h > 0 ? { width: el.clientWidth, height: h } : { width: 384, height: 320 })
    },
  })
  React.useEffect(() => {
    listRef.current?.focus()
  }, [])
  const pick = (line: number) => {
    ctx.jumpToLine(line)
    onPick()
    requestAnimationFrame(() => ctx.apiRef.current?.focus())
  }
  const move = (from: number, dir: 1 | -1) => {
    let i = from + dir
    while (i >= 0 && i < size && rowAt(i).line < 0) i += dir
    if (i < 0 || i >= size) return
    setActiveIndex(i)
    virtualizer.scrollToIndex(i, { align: "auto" })
  }
  const optionId = (i: number) => `${id}-problem-${i}`
  return (
    <div className="flex flex-col">
      <div className="border-b px-3 py-2 text-xs text-muted-foreground" id={`${id}-problems-summary`}>
        {groups.map((g) => `${KIND_GROUP[g.kind]} ${formatNumber(g.lines.length, ctx.locale)}`).join(" · ")}
      </div>
      <div
        ref={listRef}
        role="listbox"
        tabIndex={0}
        aria-label="Problems"
        aria-describedby={`${id}-problems-summary`}
        aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
        data-slot="log-viewer-problems-list"
        className="relative h-(--list-h) max-h-80 overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        style={{ "--list-h": px(Math.min(320, size * 32)) } as React.CSSProperties}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") move(activeIndex, 1)
          else if (e.key === "ArrowUp") move(activeIndex, -1)
          else if (e.key === "Home") move(-1, 1)
          else if (e.key === "End") move(size, -1)
          else if (e.key === "Enter" || e.key === " ") {
            const r = activeIndex >= 0 ? rowAt(activeIndex) : null
            if (r && r.line >= 0) pick(r.line)
          } else return
          e.preventDefault()
        }}
      >
        <div
          style={{ "--list-total": px(virtualizer.getTotalSize()) } as React.CSSProperties}
          className="relative h-(--list-total) w-full"
        >
          {virtualizer.getVirtualItems().map((item) => {
            const r = rowAt(item.index)
            const Icon = KIND_ICON[r.kind]
            const style = { "--item-top": px(item.start), "--item-h": px(item.size) } as React.CSSProperties
            if (r.line < 0) {
              return (
                <div
                  key={item.key}
                  aria-hidden="true"
                  className="absolute top-0 left-0 flex h-(--item-h) w-full translate-y-(--item-top) items-center gap-2 bg-muted/50 px-3 text-xs font-medium text-muted-foreground"
                  style={style}
                >
                  {KIND_GROUP[r.kind]} <span className="tabular-nums">{formatNumber(mirror.markers.count(r.kind), ctx.locale)}</span>
                </div>
              )
            }
            const marker = mirror.getMarker(r.line)
            const text = stripAnsi(mirror.getLine(r.line)).trim().slice(0, 160)
            const label = marker?.label ?? MARKER_LABELS[r.kind as Exclude<LogMarkerKind, "custom">] ?? "Marker"
            const lineNo = formatNumber(r.line + 1, ctx.locale)
            return (
              <div
                key={item.key}
                id={optionId(item.index)}
                role="option"
                aria-label={text ? `${label}, line ${lineNo}: ${text}` : `${label}, line ${lineNo}`}
                aria-selected={item.index === activeIndex}
                data-line={r.line + 1}
                className="absolute top-0 left-0 flex h-(--item-h) w-full translate-y-(--item-top) cursor-default items-center gap-2 px-3 text-xs aria-selected:bg-muted"
                style={style}
                onClick={() => pick(r.line)}
                onMouseMove={() => setActiveIndex(item.index)}
              >
                {item.index === activeIndex && (
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-ring" />
                )}
                <Icon aria-hidden="true" className={cn("size-3.5 shrink-0", KIND_COLOR[r.kind])} />
                <span className="min-w-0 flex-1 truncate font-mono">{text}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">{lineNo}</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export { LogViewerProblemsPopover }
export type { LogViewerProblemsPopoverProps }
