import { ChevronRightIcon } from "lucide-react"
import { useLocation } from "react-router"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@ctrl-k/lapis-react/components/collapsible"
import { ButtonLink } from "@/components/button-link"
import { COMPONENTS_PAGE, SITE_SECTIONS, type SiteSection } from "@/lib/site"
import { registryMeta } from "@/registry/meta"

interface NavItem {
  title: string
  to: string
}

interface NavSection {
  title: string
  items: NavItem[]
  count?: number
}

const toNavSection = (section: SiteSection): NavSection => ({
  title: section.title,
  items: section.pages.map(({ title, to }) => ({ title, to })),
})

const SECTIONS: NavSection[] = [
  ...SITE_SECTIONS.filter((section) => !section.afterComponents).map(toNavSection),
  {
    title: "Components",
    count: registryMeta.length,
    items: [
      { title: COMPONENTS_PAGE.title, to: COMPONENTS_PAGE.to },
      ...registryMeta.map((doc) => ({ title: doc.name, to: `/components/${doc.slug}` })),
    ],
  },
  ...SITE_SECTIONS.filter((section) => section.afterComponents).map(toNavSection),
]

function sectionId(title: string) {
  return `nav-${title.toLowerCase().replace(/\s+/g, "-")}`
}

/** `id` of the desktop sidebar nav; the header toggle points `aria-controls` at it. */
export const SITE_NAV_ID = "site-nav"

/** Primary navigation. Rendered in the desktop sidebar and the mobile sheet. */
export function SiteNav({ id, onNavigate }: { id?: string; onNavigate?: () => void }) {
  const { pathname } = useLocation()

  return (
    <nav id={id} aria-label="Documentation" className="flex flex-col gap-4 p-4">
      {SECTIONS.map((section) => {
        const headingId = sectionId(section.title)
        return (
          <Collapsible
            key={section.title}
            defaultOpen
            render={<section aria-labelledby={headingId} />}
            className="flex flex-col gap-1"
          >
            <h2 id={headingId} className="flex">
              <CollapsibleTrigger className="group/nav-trigger flex h-7 w-full items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/75 [&_svg]:size-3.5 [&_svg]:shrink-0">
                <ChevronRightIcon
                  className="transition-transform group-data-panel-open/nav-trigger:rotate-90 motion-reduce:transition-none"
                />
                {section.title}
                {section.count !== undefined && (
                  <Badge variant="secondary" className="ml-auto tabular-nums">
                    {section.count}
                  </Badge>
                )}
              </CollapsibleTrigger>
            </h2>
            <CollapsibleContent>
              <ul className="flex flex-col gap-0.5">
                {section.items.map((item) => {
                  const active = pathname === item.to
                  return (
                    <li key={item.to}>
                      <ButtonLink
                        to={item.to}
                        aria-current={active ? "page" : undefined}
                        onClick={onNavigate}
                        variant={active ? "secondary" : "ghost"}
                        size="sm"
                        className="w-full justify-start font-normal"
                      >
                        {item.title}
                      </ButtonLink>
                    </li>
                  )
                })}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        )
      })}
    </nav>
  )
}
