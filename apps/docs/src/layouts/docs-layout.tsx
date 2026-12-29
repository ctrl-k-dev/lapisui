import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { Outlet, ScrollRestoration, useLocation } from "react-router"

import { cn } from "@ctrl-k/lapis-react/lib/utils"
import { ScrollArea } from "@ctrl-k/lapis-react/components/scroll-area"
import { CommandMenu } from "@/components/command-menu"
import { SiteHeader } from "@/components/site-header"
import { SITE_NAV_ID, SiteNav } from "@/components/site-nav"
import { SkipLink } from "@/components/skip-link"
import { useLocalStorage } from "@/hooks/use-local-storage"
import { BREAKPOINTS } from "@/hooks/use-media-query"

export const NAV_COLLAPSED_STORAGE_KEY = "lapis-nav-collapsed"

/** Text fields and code editors, where Mod+B is an editing command. */
function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target.closest("input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=textbox]") !== null
  )
}

export function DocsLayout() {
  const [searchOpen, setSearchOpen] = useState(false)
  const [navCollapsed, setNavCollapsed] = useLocalStorage(NAV_COLLAPSED_STORAGE_KEY, false)
  const mainRef = useRef<HTMLElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const navToggleRef = useRef<HTMLButtonElement>(null)
  const { pathname, hash } = useLocation()

  // From lg up `<main>` is the scroll container, not the window, so
  // ScrollRestoration (window only) cannot reset it: start each page at the top.
  // Hash links are left to the browser, which scrolls the target into view.
  useLayoutEffect(() => {
    if (!hash) mainRef.current?.scrollTo(0, 0)
  }, [pathname, hash])

  const toggleNav = useCallback(() => {
    // The sidebar turns inert when it closes: hand focus to the toggle, not <body>.
    if (sidebarRef.current?.contains(document.activeElement)) navToggleRef.current?.focus()
    setNavCollapsed((collapsed) => !collapsed)
  }, [setNavCollapsed])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setSearchOpen((open) => !open)
        return
      }
      // Mod+B toggles the desktop sidebar. Not while typing, and only where the
      // sidebar exists (below lg the nav lives in a Sheet).
      if (
        event.key.toLowerCase() === "b" &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey &&
        !event.repeat &&
        !event.defaultPrevented &&
        !event.isComposing &&
        !isEditable(event.target) &&
        window.matchMedia(BREAKPOINTS.lg).matches
      ) {
        event.preventDefault()
        toggleNav()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [toggleNav])

  return (
    // From lg up the page is a fixed viewport frame: header on top, nav and
    // <main> scroll on their own, so main's scrollbar starts below the header
    // instead of running the full window height. Below lg the window scrolls
    // (mobile browsers collapse their toolbars on window scroll). Every scroller
    // inside is `relative` so absolutely positioned descendants (sr-only text)
    // stay in it rather than overflowing the document.
    <div className="flex min-h-svh flex-col lg:h-svh lg:overflow-hidden">
      <SkipLink />
      <SiteHeader
        onOpenSearch={() => setSearchOpen(true)}
        navCollapsed={navCollapsed}
        onToggleNav={toggleNav}
        navToggleRef={navToggleRef}
      />
      <div className="flex flex-1 lg:min-h-0">
        {/* Collapsed: zero width, `inert` (out of the tab order and the
            accessibility tree) and `invisible` once the width transition ends. */}
        <aside
          ref={sidebarRef}
          data-collapsed={navCollapsed || undefined}
          inert={navCollapsed}
          className={cn(
            "hidden w-60 shrink-0 overflow-hidden border-r lg:block",
            "motion-safe:transition-all motion-safe:duration-200 motion-safe:ease-out",
            "data-collapsed:invisible data-collapsed:w-0 data-collapsed:border-r-0"
          )}
        >
          <ScrollArea className="h-full w-60">
            <SiteNav id={SITE_NAV_ID} />
          </ScrollArea>
        </aside>
        <main
          ref={mainRef}
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 outline-none lg:relative lg:overflow-y-auto lg:overscroll-contain"
        >
          <Outlet />
        </main>
      </div>
      <CommandMenu open={searchOpen} onOpenChange={setSearchOpen} />
      <ScrollRestoration />
    </div>
  )
}
