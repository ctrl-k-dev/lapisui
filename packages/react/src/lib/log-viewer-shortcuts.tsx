"use client"

// The LogViewer keyboard shortcuts dialog. Loaded on first open (and
// preloaded when the pointer or focus reaches the toolbar button), so Base
// UI's dialog stays out of the main LogViewer import.
import * as React from "react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@ctrl-k/lapis-react/components/dialog"
import { Kbd, KbdGroup } from "@ctrl-k/lapis-react/components/kbd"
import { formatKey } from "@ctrl-k/lapis-react/lib/log-keymap"
import { LOG_VIEWER_SHORTCUTS } from "@ctrl-k/lapis-react/lib/log-shortcuts"
import { useLogViewer } from "@ctrl-k/lapis-react/lib/log-viewer-context"

/** The keyboard shortcuts dialog, generated from the active keymap. Opened with `?` or the toolbar button. */
function LogViewerShortcutsDialog() {
  const ctx = useLogViewer("LogViewerShortcuts")
  const groups = new Map<string, { label: string; keys: readonly string[] }[]>()
  for (const s of LOG_VIEWER_SHORTCUTS) {
    let keys = ctx.keymap[s.action]
    if (!ctx.keyboardShortcuts) keys = keys.filter((k) => !/^\S$|^\S \S$/.test(k))
    if ((s.action === "cellLeft" || s.action === "cellRight") && !ctx.columns?.length) continue
    if (!keys.length) continue
    const list = groups.get(s.group) ?? []
    list.push({ label: s.label, keys })
    groups.set(s.group, list)
  }
  return (
    <Dialog open={ctx.shortcutsOpen} onOpenChange={ctx.setShortcutsOpen}>
      <DialogContent className="sm:max-w-lg" data-slot="log-viewer-shortcuts">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Single keys work while the log has focus.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {[...groups].map(([group, list]) => (
            <section key={group} className="flex flex-col gap-1.5">
              <h3 className="text-xs font-medium text-muted-foreground">{group}</h3>
              <dl className="flex flex-col gap-1">
                {list.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3">
                    <dt>{row.label}</dt>
                    <dd className="flex shrink-0 items-center gap-1">
                      {row.keys.map((spec, i) => (
                        <React.Fragment key={spec}>
                          {i > 0 && <span className="text-xs text-muted-foreground">or</span>}
                          <KbdGroup>
                            {formatKey(spec).flatMap((part, j) =>
                              part.map((k, x) => <Kbd key={`${j}-${x}`}>{k}</Kbd>),
                            )}
                          </KbdGroup>
                        </React.Fragment>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export { LogViewerShortcutsDialog }
