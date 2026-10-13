import { useEffect, useState } from "react"
import { Outlet, ScrollRestoration } from "react-router"

import { cn } from "@ctrl-k/lapis-react/lib/utils"
import { ScrollArea } from "@ctrl-k/lapis-react/components/scroll-area"
import { CommandMenu } from "@/components/command-menu"
import { SiteHeader } from "@/components/site-header"
import { SITE_NAV_ID, SiteNav } from "@/components/site-nav"
import { SkipLink } from "@/components/skip-link"
import { useLocalStorage } from "@/hooks/use-local-storage"
import { BREAKPOINTS } from "@/hooks/use-media-query"

export const NAV_COLLAPSED_STORAGE_KEY = "lapis-nav-collapsed"

/** Typing targets where single-key shortcuts must not fire. */
function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target.closest("input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=combobox], [role=textbox]") !== null
  )
}

export function DocsLayout() {
  const [searchOpen, setSearchOpen] = useState(false)
  const [navCollapsed, setNavCollapsed] = useLocalStorage(NAV_COLLAPSED_STORAGE_KEY, false)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setSearchOpen((open) => !open)
        return
      }
      // `[` toggles the desktop sidebar. No modifiers, not while typing, and only
      // where the sidebar exists (below lg the nav lives in a Sheet).
      if (
        event.key === "[" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.defaultPrevented &&
        !event.isComposing &&
        !isEditable(event.target) &&
        window.matchMedia(BREAKPOINTS.lg).matches
      ) {
        event.preventDefault()
        setNavCollapsed((collapsed) => !collapsed)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [setNavCollapsed])

  return (
    <div className="flex min-h-svh flex-col">
      <SkipLink />
      <SiteHeader
        onOpenSearch={() => setSearchOpen(true)}
        navCollapsed={navCollapsed}
        onToggleNav={() => setNavCollapsed((collapsed) => !collapsed)}
      />
      <div className="flex flex-1">
        {/* Collapsed: zero width, `inert` (out of the tab order and the
            accessibility tree) and `invisible` once the width transition ends. */}
        <aside
          data-collapsed={navCollapsed || undefined}
          inert={navCollapsed}
          className={cn(
            "sticky top-14 hidden h-[calc(100svh-3.5rem)] w-60 shrink-0 overflow-hidden border-r lg:block",
            "motion-safe:transition-[width,visibility] motion-safe:duration-200 motion-safe:ease-out",
            "data-collapsed:invisible data-collapsed:w-0 data-collapsed:border-r-0"
          )}
        >
          <ScrollArea className="h-full w-60">
            <SiteNav id={SITE_NAV_ID} />
          </ScrollArea>
        </aside>
        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 outline-none">
          <Outlet />
        </main>
      </div>
      <CommandMenu open={searchOpen} onOpenChange={setSearchOpen} />
      <ScrollRestoration />
    </div>
  )
}
