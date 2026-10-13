import { SlashIcon } from "lucide-react"

import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@ctrl-k/lapis-react/components/breadcrumb"

import { control, defineComponent, defineScenario, jsx } from "../define"

const PATH = [
  { label: "Home", href: "/" },
  { label: "Projects", href: "/projects" },
  { label: "Lapis", href: "/projects/lapis" },
  { label: "Settings", href: "/projects/lapis/settings" },
  { label: "Members", href: "/projects/lapis/settings/members" },
]

export const breadcrumbDoc = defineComponent({
  slug: "breadcrumb",
  name: "Breadcrumb",
  description: "Shows where the current page sits in the site hierarchy, with links to its ancestors.",
  category: "Navigation",
  tags: ["navigation", "path", "hierarchy", "trail", "location"],
  importPath: "@ctrl-k/lapis-react/components/breadcrumb",
  imports: [
    "Breadcrumb",
    "BreadcrumbList",
    "BreadcrumbItem",
    "BreadcrumbLink",
    "BreadcrumbPage",
    "BreadcrumbSeparator",
    "BreadcrumbEllipsis",
  ],
  usage: [
    "Use on pages two or more levels deep. Breadcrumbs supplement the main navigation; they don't replace it.",
    "The last item is the current page: use `BreadcrumbPage`, not a link.",
    "Collapse the middle of long trails with `BreadcrumbEllipsis`, and keep the root and the current page visible.",
    "For client-side routing, pass your router link with `render={<Link href=\"…\" />}` on `BreadcrumbLink`.",
    "Put a `BreadcrumbSeparator` between items; pass a child icon to replace the default chevron.",
  ],
  anatomy: [
    { name: "Breadcrumb", description: "`<nav aria-label=\"breadcrumb\">` landmark." },
    { name: "BreadcrumbList", description: "Ordered list (`<ol>`) of items." },
    { name: "BreadcrumbItem", description: "A list item that wraps one link or the page." },
    { name: "BreadcrumbLink", description: "Link to an ancestor page. Supports `render`." },
    { name: "BreadcrumbPage", description: "The current page, marked with `aria-current=\"page\"`." },
    { name: "BreadcrumbSeparator", description: "Decorative divider, hidden from assistive tech." },
    { name: "BreadcrumbEllipsis", description: "Placeholder for collapsed items." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Breadcrumb",
      description: "A trail ending in the current page.",
      controls: [
        control.range("depth", "Depth", 3, {
          min: 2,
          max: 5,
          description: "Number of levels in the demo trail, including the current page.",
          propType: "—",
        }),
        control.select("separator", "Separator", ["chevron", "slash"] as const, "chevron", {
          description: "Uses the default chevron, or passes a `SlashIcon` child to `BreadcrumbSeparator`.",
          propType: "ReactNode",
        }),
        control.boolean("collapsed", "Collapse middle", false, {
          description: "Replaces the levels between the root and the parent with `BreadcrumbEllipsis`.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const trail = PATH.slice(0, p.depth)
        const links = trail.slice(0, -1)
        const page = trail[trail.length - 1]!
        const visible =
          p.collapsed && links.length > 2 ? [links[0]!, null, links[links.length - 1]!] : links
        const sep = (key: string) => (
          <BreadcrumbSeparator key={key}>{p.separator === "slash" ? <SlashIcon /> : undefined}</BreadcrumbSeparator>
        )
        return (
          <Breadcrumb>
            <BreadcrumbList>
              {visible.flatMap((link, i) => [
                <BreadcrumbItem key={`i${i}`}>
                  {link ? <BreadcrumbLink href={link.href}>{link.label}</BreadcrumbLink> : <BreadcrumbEllipsis />}
                </BreadcrumbItem>,
                sep(`s${i}`),
              ])}
              <BreadcrumbItem>
                <BreadcrumbPage>{page.label}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        )
      },
      code: (p) => {
        const trail = PATH.slice(0, p.depth)
        const links = trail.slice(0, -1)
        const page = trail[trail.length - 1]!
        const visible =
          p.collapsed && links.length > 2 ? [links[0]!, null, links[links.length - 1]!] : links
        const sep =
          p.separator === "slash"
            ? jsx("BreadcrumbSeparator", {}, "<SlashIcon />")
            : jsx("BreadcrumbSeparator")
        return jsx("Breadcrumb", {}, [
          jsx("BreadcrumbList", {}, [
            ...visible.flatMap((link) => [
              jsx(
                "BreadcrumbItem",
                {},
                link ? jsx("BreadcrumbLink", { href: link.href }, link.label) : jsx("BreadcrumbEllipsis")
              ),
              sep,
            ]),
            jsx("BreadcrumbItem", {}, jsx("BreadcrumbPage", {}, page.label)),
          ]),
        ])
      },
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus through the breadcrumb links in order. The current page and separators are skipped." },
      { key: "Enter", action: "Follows the focused link." },
    ],
    aria: [
      "The root is a `<nav>` landmark with `aria-label=\"breadcrumb\"`.",
      "Items are in an ordered list, so screen readers announce the number of levels.",
      "`BreadcrumbPage` has `aria-current=\"page\"` (plus `role=\"link\"` and `aria-disabled=\"true\"`).",
      "Separators and the ellipsis are `aria-hidden`. The ellipsis includes a visually hidden \"More\" label.",
    ],
    notes: [
      "WCAG 2.4.8 Location: breadcrumbs tell users where they are within the site.",
      "WCAG 1.3.1 Info and Relationships: the list structure and `aria-current` express the hierarchy without relying on separators.",
      "If a page has more than one breadcrumb trail, give each `<nav>` a distinct `aria-label`.",
      "`BreadcrumbEllipsis` isn't interactive. If collapsed levels must stay reachable, wrap it in a DropdownMenu trigger.",
    ],
  },
})
