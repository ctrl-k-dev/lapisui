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

/** ⌘K palette to jump to any page or component. */
export function CommandMenu({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()

  function go(to: string) {
    onOpenChange(false)
    navigate(to)
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search documentation"
      description="Jump to a guide, foundation or component."
    >
      <Command>
        <CommandInput placeholder="Search guides, foundations and components…" aria-label="Search documentation" />
        <CommandList>
          {GROUPS.map((group) => (
            <CommandGroup key={group.title} heading={group.title}>
              {group.pages.map(({ title, to, icon: Icon, description }) => (
                <CommandItem
                  key={to}
                  value={`${group.title} ${title}`}
                  keywords={[description]}
                  onSelect={() => go(to)}
                >
                  <Icon />
                  {title}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
          <CommandGroup heading="Components">
            {registryMeta.map((doc) => (
              <CommandItem
                key={doc.slug}
                value={doc.name}
                keywords={[doc.category, ...doc.tags, doc.description]}
                onSelect={() => go(`/components/${doc.slug}`)}
              >
                {doc.name}
                <span className="ml-auto text-xs text-muted-foreground">{doc.category}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
        {/* Outside the listbox: an empty role="listbox" must not hold a non-option child. */}
        <CommandEmpty>No results found.</CommandEmpty>
      </Command>
    </CommandDialog>
  )
}
