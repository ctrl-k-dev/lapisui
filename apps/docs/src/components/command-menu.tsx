import { useMemo, useState } from "react"
import type { LucideIcon } from "lucide-react"
import { useNavigate } from "react-router"

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@ctrl-k/lapis-react/components/command"
import { COMPONENTS_PAGE, SITE_SECTIONS } from "@/lib/site"
import { registryMeta } from "@/registry/meta"

const GROUPS = SITE_SECTIONS.map((section) =>
  section.title === "Getting started"
    ? { ...section, pages: [...section.pages, COMPONENTS_PAGE] }
    : section
)

type Entry = {
  to: string
  title: string
  /** Section or component category, shown on the right of search results. */
  group: string
  icon?: LucideIcon
  keywords: string[]
  description: string
}

const PAGE_ENTRIES: Entry[] = GROUPS.flatMap((group) =>
  group.pages.map((page) => ({
    to: page.to,
    title: page.title,
    group: group.title,
    icon: page.icon,
    keywords: [group.title],
    description: page.description,
  }))
)

const COMPONENT_ENTRIES: Entry[] = registryMeta.map((doc) => ({
  to: `/components/${doc.slug}`,
  title: doc.name,
  group: doc.category,
  keywords: [doc.category, ...doc.tags],
  description: doc.description,
}))

const ALL_ENTRIES = [...COMPONENT_ENTRIES, ...PAGE_ENTRIES]

/**
 * Ranks title matches above keyword and description matches, so "button"
 * lands on Button rather than a guide that mentions buttons. cmdk's built-in
 * fuzzy scorer matches scattered letters across long descriptions, which
 * pushed unrelated pages to the top.
 */
function scoreEntry(entry: Entry, query: string): number {
  const q = query.trim().toLowerCase()
  if (!q) return 0
  const title = entry.title.toLowerCase()
  if (title === q) return 100
  if (title.startsWith(q)) return 90 - (title.length - q.length) / 100
  if (title.split(/\s+/).some((word) => word.startsWith(q))) return 80
  if (title.includes(q)) return 70
  const keywords = entry.keywords.map((k) => k.toLowerCase())
  if (keywords.some((k) => k === q)) return 60
  if (keywords.some((k) => k.split(/\s+/).some((word) => word.startsWith(q)))) return 50
  if (entry.description.toLowerCase().includes(q)) return 30
  return 0
}

function searchEntries(query: string): Entry[] {
  return ALL_ENTRIES.map((entry, index) => ({ entry, index, score: scoreEntry(entry, query) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.entry)
}

/** ⌘K palette to jump to any page or component. */
export function CommandMenu({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const [search, setSearch] = useState("")
  const results = useMemo(() => (search.trim() ? searchEntries(search) : null), [search])

  function go(to: string) {
    onOpenChange(false)
    setSearch("")
    navigate(to)
  }

  const item = (entry: Entry, showGroup: boolean) => {
    const Icon = entry.icon
    return (
      <CommandItem key={entry.to} value={entry.to} onSelect={() => go(entry.to)}>
        {Icon && <Icon />}
        {entry.title}
        {showGroup && <span className="ml-auto text-xs text-muted-foreground">{entry.group}</span>}
      </CommandItem>
    )
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search documentation"
      description="Jump to a guide, foundation or component."
    >
      {/* Filtering is ours (see scoreEntry); cmdk handles keyboard navigation. */}
      <Command shouldFilter={false}>
        <CommandInput
          placeholder="Search guides, foundations and components…"
          aria-label="Search documentation"
          value={search}
          onValueChange={setSearch}
        />
        <CommandList>
          {results ? (
            results.length > 0 && (
              <CommandGroup heading="Results">{results.map((entry) => item(entry, true))}</CommandGroup>
            )
          ) : (
            <>
              {GROUPS.map((group) => (
                <CommandGroup key={group.title} heading={group.title}>
                  {PAGE_ENTRIES.filter((e) => e.group === group.title).map((entry) => item(entry, false))}
                </CommandGroup>
              ))}
              <CommandGroup heading="Components">{COMPONENT_ENTRIES.map((entry) => item(entry, true))}</CommandGroup>
            </>
          )}
        </CommandList>
        {/* Outside the listbox: an empty role="listbox" must not hold a non-option child. */}
        {results?.length === 0 && <CommandEmpty>No results found.</CommandEmpty>}
      </Command>
    </CommandDialog>
  )
}
