import { ArrowRightIcon, DotIcon, FileTextIcon, FolderIcon, HomeIcon, SlashIcon } from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"

import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@ctrl-k/lapis-react/components/breadcrumb"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@ctrl-k/lapis-react/components/dropdown-menu"

import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const PATH = [
  { label: "Home", href: "/" },
  { label: "Projects", href: "/projects" },
  { label: "Lapis", href: "/projects/lapis" },
  { label: "Settings", href: "/projects/lapis/settings" },
  { label: "Members", href: "/projects/lapis/settings/members" },
] as const

const SEPARATOR_ICONS = { slash: "SlashIcon", dot: "DotIcon", arrow: "ArrowRightIcon" } as const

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
    "To keep collapsed levels reachable, wrap `BreadcrumbEllipsis` in a `DropdownMenuTrigger` (rendered as an icon Button with an `aria-label`) and list the hidden pages as menu items.",
    "Icons next to labels are decorative (`aria-hidden`). An icon-only link, such as a home icon, needs an `aria-label`.",
  ],
  anatomy: [
    { name: "Breadcrumb", description: "`<nav aria-label=\"breadcrumb\">` landmark." },
    { name: "BreadcrumbList", description: "Ordered list (`<ol>`) of items." },
    { name: "BreadcrumbItem", description: "A list item that wraps one link or the page." },
    { name: "BreadcrumbLink", description: "Link to an ancestor page. Supports `render`." },
    { name: "BreadcrumbPage", description: "The current page, marked with `aria-current=\"page\"`." },
    { name: "BreadcrumbSeparator", description: "Decorative divider, hidden from assistive tech." },
    { name: "BreadcrumbEllipsis", description: "Placeholder for collapsed items, with a visually hidden \"More\" label. Wrap in a DropdownMenuTrigger to make it interactive." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Breadcrumb",
      description: "A trail of links ending in the current page.",
      controls: [
        control.range("depth", "Depth", 3, {
          min: 2,
          max: 5,
          description: "Not a prop: number of levels in the demo trail, including the current page.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const trail = PATH.slice(0, p.depth)
        const page = trail[trail.length - 1]!
        return (
          <Breadcrumb>
            <BreadcrumbList>
              {trail.slice(0, -1).flatMap((link) => [
                <BreadcrumbItem key={link.href}>
                  <BreadcrumbLink href={link.href}>{link.label}</BreadcrumbLink>
                </BreadcrumbItem>,
                <BreadcrumbSeparator key={`${link.href}-sep`} />,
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
        const page = trail[trail.length - 1]!
        return jsx("Breadcrumb", {}, [
          jsx("BreadcrumbList", {}, [
            ...trail.slice(0, -1).flatMap((link) => [
              jsx("BreadcrumbItem", {}, jsx("BreadcrumbLink", { href: link.href }, link.label)),
              jsx("BreadcrumbSeparator"),
            ]),
            jsx("BreadcrumbItem", {}, jsx("BreadcrumbPage", {}, page.label)),
          ]),
        ])
      },
    }),
    defineScenario({
      id: "collapsed",
      name: "Collapsed",
      description: "Middle levels collapse into `BreadcrumbEllipsis`, which opens a DropdownMenu of the hidden pages.",
      controls: [
        control.boolean("menu", "Menu on ellipsis", true, {
          description: "Not a prop: wraps `BreadcrumbEllipsis` in a `DropdownMenuTrigger` so hidden levels stay reachable.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const hidden = PATH.slice(1, -2)
        return (
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href={PATH[0]!.href}>{PATH[0]!.label}</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {p.menu ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button variant="ghost" size="icon-xs" aria-label="Show hidden pages" />}
                    >
                      <BreadcrumbEllipsis />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      <DropdownMenuGroup>
                        {hidden.map((link) => (
                          <DropdownMenuItem key={link.href} render={<a href={link.href} />}>
                            {link.label}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <BreadcrumbEllipsis />
                )}
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href={PATH[3]!.href}>{PATH[3]!.label}</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{PATH[4]!.label}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        )
      },
      code: (p) => {
        const hidden = PATH.slice(1, -2)
        const ellipsis = p.menu
          ? jsx("DropdownMenu", {}, [
              jsx(
                "DropdownMenuTrigger",
                { render: expr(`<Button variant="ghost" size="icon-xs" aria-label="Show hidden pages" />`) },
                "<BreadcrumbEllipsis />"
              ),
              jsx("DropdownMenuContent", { align: "start" }, [
                jsx(
                  "DropdownMenuGroup",
                  {},
                  hidden.map((link) =>
                    jsx("DropdownMenuItem", { render: expr(`<a href="${link.href}" />`) }, link.label)
                  )
                ),
              ]),
            ])
          : "<BreadcrumbEllipsis />"
        return jsx("Breadcrumb", {}, [
          jsx("BreadcrumbList", {}, [
            jsx("BreadcrumbItem", {}, jsx("BreadcrumbLink", { href: PATH[0]!.href }, PATH[0]!.label)),
            "<BreadcrumbSeparator />",
            jsx("BreadcrumbItem", {}, ellipsis),
            "<BreadcrumbSeparator />",
            jsx("BreadcrumbItem", {}, jsx("BreadcrumbLink", { href: PATH[3]!.href }, PATH[3]!.label)),
            "<BreadcrumbSeparator />",
            jsx("BreadcrumbItem", {}, jsx("BreadcrumbPage", {}, PATH[4]!.label)),
          ]),
        ])
      },
    }),
    defineScenario({
      id: "custom-separator",
      name: "Custom separator",
      description: "Pass an icon or character as the child of `BreadcrumbSeparator` to replace the chevron.",
      controls: [
        control.select("separator", "Separator", ["slash", "dot", "arrow"] as const, "slash", {
          description: "Child of `BreadcrumbSeparator`. Defaults to a `ChevronRightIcon` when empty.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => {
        const trail = PATH.slice(0, 3)
        const sep = (key: string) => (
          <BreadcrumbSeparator key={key}>
            {p.separator === "slash" ? <SlashIcon /> : p.separator === "dot" ? <DotIcon /> : <ArrowRightIcon />}
          </BreadcrumbSeparator>
        )
        return (
          <Breadcrumb>
            <BreadcrumbList>
              {trail.slice(0, -1).flatMap((link) => [
                <BreadcrumbItem key={link.href}>
                  <BreadcrumbLink href={link.href}>{link.label}</BreadcrumbLink>
                </BreadcrumbItem>,
                sep(`${link.href}-sep`),
              ])}
              <BreadcrumbItem>
                <BreadcrumbPage>{trail[2]!.label}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        )
      },
      code: (p) => {
        const trail = PATH.slice(0, 3)
        const icon = SEPARATOR_ICONS[p.separator]
        return jsx("Breadcrumb", {}, [
          jsx("BreadcrumbList", {}, [
            ...trail.slice(0, -1).flatMap((link) => [
              jsx("BreadcrumbItem", {}, jsx("BreadcrumbLink", { href: link.href }, link.label)),
              jsx("BreadcrumbSeparator", {}, `<${icon} />`),
            ]),
            jsx("BreadcrumbItem", {}, jsx("BreadcrumbPage", {}, trail[2]!.label)),
          ]),
        ])
      },
    }),
    defineScenario({
      id: "with-icons",
      name: "With icons",
      description: "A home icon for the root and icons next to labels. Icon-only links need an `aria-label`.",
      controls: [
        control.boolean("iconOnlyHome", "Icon-only home", true, {
          description: "Not a prop: shows only the home icon, labelled with `aria-label=\"Home\"`.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/" aria-label={p.iconOnlyHome ? "Home" : undefined} className="flex items-center gap-1.5">
                <HomeIcon aria-hidden="true" className="size-4" />
                {!p.iconOnlyHome && "Home"}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/projects" className="flex items-center gap-1.5">
                <FolderIcon aria-hidden="true" className="size-4" />
                Projects
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="flex items-center gap-1.5">
                <FileTextIcon aria-hidden="true" className="size-4" />
                Roadmap
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      ),
      code: (p) =>
        jsx("Breadcrumb", {}, [
          jsx("BreadcrumbList", {}, [
            jsx(
              "BreadcrumbItem",
              {},
              jsx(
                "BreadcrumbLink",
                { href: "/", "aria-label": p.iconOnlyHome ? "Home" : undefined, className: "flex items-center gap-1.5" },
                [`<HomeIcon aria-hidden="true" className="size-4" />`, p.iconOnlyHome ? null : "Home"]
              )
            ),
            "<BreadcrumbSeparator />",
            jsx(
              "BreadcrumbItem",
              {},
              jsx("BreadcrumbLink", { href: "/projects", className: "flex items-center gap-1.5" }, [
                `<FolderIcon aria-hidden="true" className="size-4" />`,
                "Projects",
              ])
            ),
            "<BreadcrumbSeparator />",
            jsx(
              "BreadcrumbItem",
              {},
              jsx("BreadcrumbPage", { className: "flex items-center gap-1.5" }, [
                `<FileTextIcon aria-hidden="true" className="size-4" />`,
                "Roadmap",
              ])
            ),
          ]),
        ]),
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
      "Separators are `aria-hidden`. The ellipsis icon is hidden and a visually hidden \"More\" label is read instead; inside a menu trigger, the trigger's `aria-label` takes over.",
    ],
    notes: [
      "WCAG 2.4.8 Location: breadcrumbs tell users where they are within the site.",
      "WCAG 1.3.1 Info and Relationships: the list structure and `aria-current` express the hierarchy without relying on separators.",
      "If a page has more than one breadcrumb trail, give each `<nav>` a distinct `aria-label`.",
      "`BreadcrumbEllipsis` isn't interactive. If collapsed levels must stay reachable, wrap it in a DropdownMenu trigger; the menu then adds Enter/Space/Arrow key handling.",
      "WCAG 2.5.8 Target Size (Minimum): breadcrumb links are inline text, which is exempt, but an icon-only ellipsis trigger should be at least 24×24px (`size=\"icon-xs\"` is 24px).",
    ],
  },
})
