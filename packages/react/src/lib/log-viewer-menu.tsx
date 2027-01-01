"use client"

// The LogViewer "More log tools" menu, shown in place of the level filter and
// the view toggles when the default toolbar is narrow. Loaded on first open
// (and preloaded when the pointer or focus reaches the button), so Base UI's
// menu and floating-ui stay out of the main LogViewer import.
import * as React from "react"

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "@ctrl-k/lapis-react/components/dropdown-menu"
import type { LogWrap } from "@ctrl-k/lapis-react/lib/log-heights"
import {
  formatNumber,
  GROUP_LABEL,
  LEVEL_GROUPS,
  levelCounts,
  toggleLevel,
  useLogViewer,
  WRAP_LABEL,
  WRAP_ORDER,
} from "@ctrl-k/lapis-react/lib/log-viewer-context"

interface LogViewerMoreMenuProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The toolbar button: the menu anchors to it and returns focus to it. */
  anchor: React.RefObject<HTMLButtonElement | null>
  /** Opened from the keyboard: the first item takes focus. */
  keyboard: boolean
}

const COARSE = "(pointer: coarse)"
const subscribeCoarse = (onChange: () => void) => {
  const mq = window.matchMedia?.(COARSE)
  mq?.addEventListener("change", onChange)
  return () => mq?.removeEventListener("change", onChange)
}
const isCoarse = () => !!window.matchMedia?.(COARSE).matches

/**
 * Level filter, wrap, row density, follow and keyboard shortcuts, for the
 * narrow toolbar. On coarse pointers the toolbar hides Copy too (its buttons
 * are 44px there), so the menu carries it.
 */
function LogViewerMoreMenu({ open, onOpenChange, anchor, keyboard }: LogViewerMoreMenuProps) {
  const ctx = useLogViewer("LogViewerToolbar")
  const { levels, setLevels } = ctx
  const counts = levelCounts(ctx.mirror)
  const listRef = React.useRef<HTMLDivElement>(null)
  // Set by the "Keyboard shortcuts" item: the dialog opens once the menu has
  // closed and focus is back on the button, so the dialog returns focus there.
  const openShortcuts = React.useRef(false)
  const coarse = React.useSyncExternalStore(subscribeCoarse, isCoarse, () => false)

  // The button is a plain button, so Base UI can't tell a keyboard open from a
  // pointer one: move focus to the first item for the keyboard, as a menu button should.
  React.useEffect(() => {
    if (!open || !keyboard) return
    const frame = requestAnimationFrame(() => {
      listRef.current?.querySelector<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])')?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [open, keyboard])

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next, details) => {
        // The button sits outside the menu: let its own click toggle, instead
        // of closing here and reopening on click.
        if (!next && details.reason === "outside-press" && anchor.current?.contains(details.event.target as Node | null)) return
        onOpenChange(next)
      }}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen || !openShortcuts.current) return
        openShortcuts.current = false
        ctx.setShortcutsOpen(true)
      }}
    >
      <DropdownMenuContent
        ref={listRef}
        anchor={anchor}
        align="end"
        // The button is hidden once the toolbar widens: go to Search instead.
        // Without a Base UI trigger, Tab would land on a focus guard and leave
        // the menu open: close it, which puts focus back on the button.
        onKeyDown={(e) => {
          if (e.key !== "Tab") return
          e.preventDefault()
          onOpenChange(false)
        }}
        finalFocus={() => {
          const button = anchor.current
          if (!button || getComputedStyle(button).display !== "none") return button
          return button.parentElement?.querySelector<HTMLElement>('[aria-label="Search log"]') ?? null
        }}
        aria-label="More log tools"
        className="w-56"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>Show levels</DropdownMenuLabel>
          {LEVEL_GROUPS.map((g) => (
            <DropdownMenuCheckboxItem
              key={g}
              checked={levels.includes(g)}
              closeOnClick={false}
              onCheckedChange={(on) => setLevels(toggleLevel(levels, g, on))}
            >
              {GROUP_LABEL[g]}
              {counts[g] !== undefined && (
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">{formatNumber(counts[g]!, ctx.locale)}</span>
              )}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Wrap lines</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={ctx.wrap} onValueChange={(v) => ctx.setWrap(v as LogWrap)}>
            {WRAP_ORDER.map((w) => (
              <DropdownMenuRadioItem key={w} value={w} closeOnClick={false}>
                {WRAP_LABEL[w]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem
          checked={ctx.layout === "compact"}
          closeOnClick={false}
          onCheckedChange={(on) => ctx.setLayout(on ? "compact" : "inline")}
        >
          Compact rows
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={ctx.follow}
          closeOnClick={false}
          onCheckedChange={(on) => {
            ctx.setFollow(on)
            if (on) ctx.apiRef.current?.scrollToEnd()
          }}
        >
          Follow new lines
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        {coarse && (
          <DropdownMenuItem disabled={!ctx.selection && ctx.activeLine < 0} onClick={() => void ctx.copyLines()}>
            Copy selected lines
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={() => {
            openShortcuts.current = true
          }}
        >
          Keyboard shortcuts
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export { LogViewerMoreMenu }
