import { Fragment } from "react"

import { ScrollArea } from "@ctrl-k/lapis-react/components/scroll-area"
import { Separator } from "@ctrl-k/lapis-react/components/separator"

import { control, defineComponent, defineScenario, jsx } from "../define"

const TAGS = Array.from({ length: 50 }, (_, i) => `v1.2.0-beta.${50 - i}`)

export const scrollAreaDoc = defineComponent({
  slug: "scroll-area",
  name: "Scroll Area",
  description: "A scrollable region with styled scrollbars that match the theme on every platform.",
  category: "Layout",
  tags: ["scroll", "scrollbar", "overflow", "viewport", "list"],
  importPath: "@ctrl-k/lapis-react/components/scroll-area",
  imports: ["ScrollArea", "ScrollBar"],
  usage: [
    "Give the `ScrollArea` a fixed height (or width) so its content overflows; it fills that box.",
    "Use it for bounded lists inside cards, sidebars and popovers. Let the page itself scroll natively.",
    "A vertical `ScrollBar` is included. Add `<ScrollBar orientation=\"horizontal\" />` as a child for horizontal scrolling.",
    "Native scrolling is preserved (wheel, touch, keyboard). Only the scrollbar is custom.",
  ],
  anatomy: [
    { name: "ScrollArea", description: "Root plus the focusable viewport that wraps your content." },
    { name: "ScrollBar", description: "Custom scrollbar and thumb. Vertical by default." },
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
        <ScrollArea className={`${p.height} w-48 rounded-md border`}>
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
