import { FileTextIcon, PaletteIcon, ShapesIcon, TypeIcon } from "lucide-react"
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
import { registry } from "@/registry"

const PAGES = [
  { title: "Overview", to: "/", icon: FileTextIcon },
  { title: "All components", to: "/components", icon: ShapesIcon },
  { title: "Colors", to: "/foundations/colors", icon: PaletteIcon },
  { title: "Typography", to: "/foundations/typography", icon: TypeIcon },
]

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
      description="Jump to a page or component."
    >
      <Command>
        <CommandInput placeholder="Search components and pages…" aria-label="Search documentation" />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Pages">
            {PAGES.map(({ title, to, icon: Icon }) => (
              <CommandItem key={to} value={`page ${title}`} onSelect={() => go(to)}>
                <Icon />
                {title}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Components">
            {registry.map((doc) => (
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
      </Command>
    </CommandDialog>
  )
}
