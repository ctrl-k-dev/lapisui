import { useState, type Ref } from "react"
import { CodeXmlIcon, GemIcon, MenuIcon, PanelLeftCloseIcon, PanelLeftOpenIcon, SearchIcon } from "lucide-react"
import { useLocation } from "react-router"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Kbd, KbdGroup } from "@ctrl-k/lapis-react/components/kbd"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@ctrl-k/lapis-react/components/sheet"
import { ScrollArea } from "@ctrl-k/lapis-react/components/scroll-area"
import { Separator } from "@ctrl-k/lapis-react/components/separator"
import { Tooltip, TooltipContent, TooltipTrigger } from "@ctrl-k/lapis-react/components/tooltip"
import { ButtonLink } from "@/components/button-link"
import { SITE_NAV_ID, SiteNav } from "@/components/site-nav"
import { ThemeToggle } from "@/components/theme-toggle"
import { modKey } from "@/lib/platform"

export function SiteHeader({
  onOpenSearch,
  navCollapsed,
  onToggleNav,
  navToggleRef,
}: {
  onOpenSearch: () => void
  navCollapsed: boolean
  onToggleNav: () => void
  navToggleRef: Ref<HTMLButtonElement>
}) {
  const { pathname } = useLocation()
  // The menu belongs to the route it was opened on, so any navigation (links,
  // back/forward, ⌘K) closes it without an effect.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null)
  const menuOpen = menuOpenOn === pathname
  const setMenuOpen = (open: boolean) => setMenuOpenOn(open ? pathname : null)

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-background px-4">
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetTrigger
          render={<Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" data-testid="mobile-nav-trigger" />}
        >
          <MenuIcon />
        </SheetTrigger>
        <SheetContent side="left" className="gap-0 p-0" data-testid="mobile-nav">
          <SheetHeader>
            <SheetTitle>Lapis</SheetTitle>
            <SheetDescription>Documentation navigation</SheetDescription>
          </SheetHeader>
          <Separator />
          <ScrollArea className="min-h-0 flex-1">
            <SiteNav onNavigate={() => setMenuOpen(false)} />
          </ScrollArea>
        </SheetContent>
      </Sheet>

      {/* Desktop sidebar toggle. Below lg the Sheet above replaces the sidebar. */}
      <Tooltip>
        <TooltipTrigger
          ref={navToggleRef}
          render={
            <Button
              variant="ghost"
              size="icon"
              className="hidden lg:inline-flex"
              aria-label={navCollapsed ? "Show navigation" : "Hide navigation"}
              aria-expanded={!navCollapsed}
              aria-controls={SITE_NAV_ID}
              aria-keyshortcuts="Meta+B Control+B"
              data-testid="nav-toggle"
              onClick={onToggleNav}
            />
          }
        >
          {navCollapsed ? <PanelLeftOpenIcon /> : <PanelLeftCloseIcon />}
        </TooltipTrigger>
        <TooltipContent>
          {navCollapsed ? "Show navigation" : "Hide navigation"}
          <KbdGroup>
            <Kbd>{modKey}</Kbd>
            <Kbd>B</Kbd>
          </KbdGroup>
        </TooltipContent>
      </Tooltip>

      {/* Icon buttons grow to 44px on coarse pointers (globals.css); the text
          buttons opt in here so every header target is >= 44px on touch. */}
      <ButtonLink to="/" variant="ghost" className="text-base font-semibold pointer-coarse:min-h-11">
        <GemIcon data-icon="inline-start" />
        Lapis
      </ButtonLink>

      <div className="ml-auto flex items-center gap-2">
        <ButtonLink
          to="/playground"
          variant="ghost"
          aria-current={pathname === "/playground" ? "page" : undefined}
          className="hidden sm:inline-flex"
          data-testid="header-playground-link"
        >
          <CodeXmlIcon data-icon="inline-start" />
          Playground
        </ButtonLink>
        <Button
          variant="outline"
          className="justify-between pointer-coarse:min-h-11 pointer-coarse:min-w-11 md:min-w-64"
          onClick={onOpenSearch}
          aria-label="Search documentation"
          aria-keyshortcuts="Meta+K Control+K"
        >
          <span className="flex items-center gap-1.5 font-normal text-muted-foreground">
            <SearchIcon data-icon="inline-start" />
            <span className="hidden md:inline">Search documentation…</span>
          </span>
          <KbdGroup className="hidden md:inline-flex">
            <Kbd>{modKey}</Kbd>
            <Kbd>K</Kbd>
          </KbdGroup>
        </Button>
        <ThemeToggle />
      </div>
    </header>
  )
}
