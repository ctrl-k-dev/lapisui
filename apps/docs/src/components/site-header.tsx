import { useState } from "react"
import { GemIcon, MenuIcon, SearchIcon } from "lucide-react"
import { Link } from "react-router"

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
import { SiteNav } from "@/components/site-nav"
import { ThemeToggle } from "@/components/theme-toggle"
import { modKey } from "@/lib/platform"

export function SiteHeader({ onOpenSearch }: { onOpenSearch: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-background px-4">
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetTrigger
          render={<Button variant="ghost" size="icon" className="xl:hidden" aria-label="Open navigation" />}
        >
          <MenuIcon />
        </SheetTrigger>
        <SheetContent side="left" className="gap-0 p-0">
          <SheetHeader className="border-b p-4">
            <SheetTitle>Lapis</SheetTitle>
            <SheetDescription>Documentation navigation</SheetDescription>
          </SheetHeader>
          <ScrollArea className="min-h-0 flex-1">
            <SiteNav onNavigate={() => setMenuOpen(false)} />
          </ScrollArea>
        </SheetContent>
      </Sheet>

      <Button
        variant="ghost"
        className="text-base font-semibold"
        nativeButton={false}
        render={<Link to="/" />}
      >
        <GemIcon data-icon="inline-start" />
        Lapis
      </Button>

      <div className="ml-auto flex items-center gap-2">
        <Button
          variant="outline"
          className="justify-between font-normal text-muted-foreground md:w-64"
          onClick={onOpenSearch}
          aria-label="Search components"
          aria-keyshortcuts="Meta+K Control+K"
        >
          <span className="flex items-center gap-1.5">
            <SearchIcon data-icon="inline-start" />
            <span className="hidden md:inline">Search components…</span>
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
