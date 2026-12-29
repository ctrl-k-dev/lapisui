import { Fragment } from "react"
import { MusicIcon } from "lucide-react"

import { ScrollArea, ScrollBar } from "@ctrl-k/lapis-react/components/scroll-area"
import { Separator } from "@ctrl-k/lapis-react/components/separator"
import { cn } from "@ctrl-k/lapis-react/lib/utils"

import { control, defineComponent, defineScenario, expr, indent, jsx } from "../define"

const TAGS = Array.from({ length: 50 }, (_, i) => `v1.2.0-beta.${50 - i}`)

const ALBUMS = [
  { title: "Blue Hour", artist: "Mara Quinn" },
  { title: "Paper Kites", artist: "The Lanterns" },
  { title: "Low Tide", artist: "Ines Okafor" },
  { title: "Northbound", artist: "Copper & Ash" },
  { title: "Glass Garden", artist: "Juno Park" },
  { title: "Slow Motion", artist: "Field Notes" },
  { title: "Saltwater", artist: "Ada Reyes" },
  { title: "Static Bloom", artist: "Neon Orchard" },
  { title: "Half Light", artist: "Tomas Lind" },
  { title: "Open Roads", artist: "The Wayfarers" },
  { title: "Small Hours", artist: "Lena Brook" },
  { title: "Echo Park", artist: "Sunday Club" },
] as const

const LOG = [
  "$ pnpm --filter @ctrl-k/lapis-docs build",
  "> @ctrl-k/lapis-docs@0.0.0 build /workspace/apps/docs",
  "> pnpm run scenarios && vite build",
  "scenarios.json: 112 scenarios across 39 components",
  "vite v7.1.0 building for production...",
  "transforming (412) src/registry/components/scroll-area.tsx",
  "✓ 1874 modules transformed.",
  "rendering chunks...",
  "computing gzip size...",
  "dist/index.html                                   0.62 kB │ gzip:   0.38 kB",
  "dist/assets/inter-latin-wght-normal-Dx4kXJAl.woff2  48.26 kB",
  "dist/assets/index-B9c1kOj2.css                  112.40 kB │ gzip:  17.91 kB",
  "dist/assets/preview-Cq3dVb8n.js                   9.84 kB │ gzip:   3.62 kB",
  "dist/assets/registry-DkP0aZ1r.js                241.07 kB │ gzip:  58.33 kB",
  "dist/assets/index-Bd0m2XcQ.js                   388.15 kB │ gzip: 121.70 kB",
  "✓ built in 4.21s",
  "Done in 6.8s using pnpm v10.18.0",
] as const

export const scrollAreaDoc = defineComponent({
  slug: "scroll-area",
  name: "Scroll Area",
  description: "A scrollable region with styled scrollbars that match the theme on every platform.",
  category: "Layout",
  tags: ["scroll", "scrollbar", "overflow", "viewport", "list"],
  importPath: "@ctrl-k/lapis",
  subpath: "scroll-area",
  imports: ["ScrollArea", "ScrollBar"],
  usage: [
    "Give the `ScrollArea` a fixed height (or width) so its content overflows; it fills that box.",
    "Use it for bounded lists inside cards, sidebars and popovers. Let the page itself scroll natively.",
    "A vertical `ScrollBar` is included. Add `<ScrollBar orientation=\"horizontal\" />` as a child for horizontal scrolling.",
    "Native scrolling is preserved (wheel, touch, keyboard). Only the scrollbar is custom.",
    "For a horizontal row, wrap the items in `flex w-max` and add `whitespace-nowrap` to the root so they don't wrap.",
    "Scrollbars only render on an axis that overflows. There's no `type` prop; scrollbars stay visible while content overflows.",
    "When the region holds meaningful content (logs, results), add `role=\"region\"` and an `aria-label` to the root.",
  ],
  anatomy: [
    { name: "ScrollArea", description: "Root plus the focusable viewport that wraps your content." },
    { name: "ScrollBar", description: "Custom scrollbar and thumb. A vertical one is built in; add `orientation=\"horizontal\"` as a child for the other axis." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Scroll Area",
      description: "A fixed-height list of release tags.",
      controls: [
        control.select("height", "Height", ["h-48", "h-72"] as const, "h-72", {
          description: "Height class on the root. Content scrolls once it overflows.",
          propType: "—",
        }),
        control.text("heading", "Heading", "Tags", {
          description: "Heading text above the list.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <ScrollArea className={cn("w-48 rounded-md border", p.height === "h-48" ? "h-48" : "h-72")}>
          <div className="p-4">
            <h4 className="mb-4 text-sm leading-none font-medium">{p.heading}</h4>
            {TAGS.map((tag) => (
              <Fragment key={tag}>
                <div className="text-sm">{tag}</div>
                <Separator className="my-2" />
              </Fragment>
            ))}
          </div>
        </ScrollArea>
      ),
      code: (p) =>
        [
          `const tags = Array.from({ length: 50 }, (_, i) => \`v1.2.0-beta.\${50 - i}\`)`,
          "",
          jsx("ScrollArea", { className: `${p.height} w-48 rounded-md border` }, [
            jsx("div", { className: "p-4" }, [
              jsx("h4", { className: "mb-4 text-sm leading-none font-medium" }, p.heading),
              "{tags.map((tag) => (",
              "  <React.Fragment key={tag}>",
              `    <div className="text-sm">{tag}</div>`,
              `    <Separator className="my-2" />`,
              "  </React.Fragment>",
              "))}",
            ]),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "horizontal",
      name: "Horizontal",
      description: "A row of cards that scrolls sideways, with `<ScrollBar orientation=\"horizontal\" />` added as a child.",
      controls: [
        control.range("count", "Items", 8, {
          min: 3,
          max: 12,
          description: "Not a prop: number of cards in the row.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <ScrollArea className="w-96 max-w-full rounded-md border whitespace-nowrap">
          <div className="flex w-max gap-4 p-4">
            {ALBUMS.slice(0, p.count).map((album) => (
              <figure key={album.title} className="flex w-32 shrink-0 flex-col gap-2">
                <div className="flex aspect-square items-center justify-center rounded-md bg-muted text-muted-foreground">
                  <MusicIcon aria-hidden="true" className="size-6" />
                </div>
                <figcaption className="flex flex-col text-xs">
                  <span className="truncate font-medium">{album.title}</span>
                  <span className="truncate text-muted-foreground">{album.artist}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      ),
      code: (p) =>
        [
          "const albums = [",
          ...ALBUMS.slice(0, p.count).map((a) => `  { title: "${a.title}", artist: "${a.artist}" },`),
          "]",
          "",
          jsx("ScrollArea", { className: "w-96 max-w-full rounded-md border whitespace-nowrap" }, [
            jsx("div", { className: "flex w-max gap-4 p-4" }, [
              "{albums.map((album) => (",
              indent(
                jsx("figure", { key: expr("album.title"), className: "flex w-32 shrink-0 flex-col gap-2" }, [
                  jsx(
                    "div",
                    { className: "flex aspect-square items-center justify-center rounded-md bg-muted text-muted-foreground" },
                    `<MusicIcon aria-hidden="true" className="size-6" />`
                  ),
                  jsx("figcaption", { className: "flex flex-col text-xs" }, [
                    jsx("span", { className: "truncate font-medium" }, "{album.title}"),
                    jsx("span", { className: "truncate text-muted-foreground" }, "{album.artist}"),
                  ]),
                ])
              ),
              "))}",
            ]),
            `<ScrollBar orientation="horizontal" />`,
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "both-axes",
      name: "Both axes",
      description: "Long, unwrapped log output that scrolls vertically and horizontally, labelled as a region.",
      controls: [
        control.select("height", "Height", ["h-48", "h-64"] as const, "h-48", {
          description: "Not a prop: height class on the root.",
          propType: "—",
        }),
        control.text("label", "Region label", "Build log", {
          description: "`aria-label` on the root, together with `role=\"region\"`, so the scrollable area is announced as a landmark.",
          propType: "string",
        }),
      ],
      render: (p) => (
        <ScrollArea
          role="region"
          aria-label={p.label}
          className={cn("w-80 max-w-full rounded-md border", p.height === "h-64" ? "h-64" : "h-48")}
        >
          <pre className="p-4 font-mono text-xs leading-relaxed">{LOG.join("\n")}</pre>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      ),
      code: (p) =>
        [
          "const log = [",
          ...LOG.slice(0, 3).map((line) => `  ${JSON.stringify(line)},`),
          "  // …",
          "]",
          "",
          jsx(
            "ScrollArea",
            { role: "region", "aria-label": p.label, className: `${p.height} w-80 max-w-full rounded-md border` },
            [
              jsx("pre", { className: "p-4 font-mono text-xs leading-relaxed" }, `{log.join("\\n")}`),
              `<ScrollBar orientation="horizontal" />`,
            ]
          ),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Focuses the viewport when its content overflows (it gets `tabIndex=0`)." },
      { key: "Arrow Up / Arrow Down", action: "Scrolls the focused viewport by a small amount." },
      { key: "Page Up / Page Down / Space", action: "Scrolls the focused viewport by one page." },
      { key: "Home / End", action: "Scrolls to the start or end of the content." },
    ],
    aria: [
      "The viewport is a native scroll container, so assistive tech and browser find-in-page work normally.",
      "The custom scrollbars are presentational. Scrolling relies on the viewport, not the thumb.",
      "If the region holds meaningful content, give the root `role=\"region\"` and an `aria-label` so it shows up as a landmark.",
    ],
    notes: [
      "WCAG 2.1.1 Keyboard: the viewport is only focusable while it overflows. Content inside that is already focusable scrolls into view on focus.",
      "WCAG 2.4.7 Focus Visible: the focused viewport shows a 3px `ring` outline. Don't clip it with `overflow-hidden` on a parent.",
      "WCAG 1.4.10 Reflow: avoid nesting a horizontal ScrollArea inside a page that already scrolls horizontally. Two-axis scrolling is hard at high zoom.",
      "WCAG 1.4.11 Non-text Contrast: the thumb uses `bg-border`, which is low contrast. That's fine because native scrolling remains the primary affordance.",
    ],
  },
})
