import { useEffect, useState } from "react"
import { Outlet, ScrollRestoration } from "react-router"

import { ScrollArea } from "@ctrl-k/lapis-react/components/scroll-area"
import { CommandMenu } from "@/components/command-menu"
import { SiteHeader } from "@/components/site-header"
import { SiteNav } from "@/components/site-nav"
import { SkipLink } from "@/components/skip-link"

export function DocsLayout() {
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setSearchOpen((open) => !open)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <div className="flex min-h-svh flex-col">
      <SkipLink />
      <SiteHeader onOpenSearch={() => setSearchOpen(true)} />
      <div className="flex flex-1">
        <aside className="sticky top-14 hidden h-[calc(100svh-3.5rem)] w-60 shrink-0 border-r lg:block">
          <ScrollArea className="h-full">
            <SiteNav />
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
