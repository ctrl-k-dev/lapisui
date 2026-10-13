import { Link, useLocation } from "react-router"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { registry } from "@/registry"

interface NavItem {
  title: string
  to: string
}

const SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: "Getting started",
    items: [
      { title: "Overview", to: "/" },
      { title: "All components", to: "/components" },
    ],
  },
  {
    title: "Foundations",
    items: [
      { title: "Colors", to: "/foundations/colors" },
      { title: "Typography", to: "/foundations/typography" },
    ],
  },
  {
    title: "Components",
    items: registry.map((doc) => ({
      title: doc.name,
      to: `/components/${doc.slug}`,
    })),
  },
]

/** Primary navigation. Rendered in the desktop sidebar and the mobile sheet. */
export function SiteNav({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation()

  return (
    <nav aria-label="Documentation" className="flex flex-col gap-6 p-4">
      {SECTIONS.map((section) => {
        const headingId = `nav-${section.title.toLowerCase().replace(/\s+/g, "-")}`
        return (
          <section key={section.title} aria-labelledby={headingId} className="flex flex-col gap-1">
            <h2 id={headingId} className="px-2.5 text-xs font-medium text-muted-foreground">
              {section.title}
            </h2>
            <ul className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const active = pathname === item.to
                return (
                  <li key={item.to}>
                    <Button
                      variant={active ? "secondary" : "ghost"}
                      size="sm"
                      className="w-full justify-start font-normal"
                      nativeButton={false}
                      render={
                        <Link
                          to={item.to}
                          aria-current={active ? "page" : undefined}
                          onClick={onNavigate}
                        />
                      }
                    >
                      {item.title}
                    </Button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </nav>
  )
}
