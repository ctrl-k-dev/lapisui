import { Separator } from "@ctrl-k/lapis-react/components/separator"

import { control, defineComponent, defineScenario, jsx } from "../define"

export const separatorDoc = defineComponent({
  slug: "separator",
  name: "Separator",
  description: "A thin rule that divides content horizontally or vertically.",
  category: "Layout",
  tags: ["divider", "hr", "rule", "line", "border"],
  importPath: "@ctrl-k/lapis-react/components/separator",
  imports: ["Separator"],
  usage: [
    "Use to divide groups of related content, such as menu sections, toolbar groups or list items.",
    "Prefer spacing (`gap-*`) over separators when whitespace alone makes the grouping clear.",
    "Vertical separators stretch to the height of a flex parent, so give the row a height (e.g. `h-5`) and `items-center`.",
    "Adjust spacing around it with margin classes (`my-4`, `mx-2`) rather than wrapping it in extra elements.",
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Separator",
      description: "A horizontal rule between sections, or vertical rules between inline items.",
      controls: [
        control.select("orientation", "Orientation", ["horizontal", "vertical"] as const, "horizontal", {
          description: "Direction of the rule. Also sets `aria-orientation`.",
          propType: `"horizontal" | "vertical"`,
        }),
      ],
      render: (p) =>
        p.orientation === "horizontal" ? (
          <div className="w-full max-w-sm">
            <div className="flex flex-col gap-1">
              <h4 className="text-sm font-medium">Lapis UI</h4>
              <p className="text-sm text-muted-foreground">An open-source component library.</p>
            </div>
            <Separator className="my-4" />
            <div className="flex h-5 items-center gap-4 text-sm">
              <div>Blog</div>
              <div>Docs</div>
              <div>Source</div>
            </div>
          </div>
        ) : (
          <div className="flex h-5 items-center gap-4 text-sm">
            <div>Blog</div>
            <Separator orientation="vertical" />
            <div>Docs</div>
            <Separator orientation="vertical" />
            <div>Source</div>
          </div>
        ),
      code: (p) =>
        p.orientation === "horizontal"
          ? jsx("div", { className: "w-full max-w-sm" }, [
              jsx("div", { className: "flex flex-col gap-1" }, [
                jsx("h4", { className: "text-sm font-medium" }, "Lapis UI"),
                jsx("p", { className: "text-sm text-muted-foreground" }, "An open-source component library."),
              ]),
              jsx("Separator", { className: "my-4" }),
              jsx("div", { className: "flex h-5 items-center gap-4 text-sm" }, [
                "<div>Blog</div>",
                "<div>Docs</div>",
                "<div>Source</div>",
              ]),
            ])
          : jsx("div", { className: "flex h-5 items-center gap-4 text-sm" }, [
              "<div>Blog</div>",
              jsx("Separator", { orientation: "vertical" }),
              "<div>Docs</div>",
              jsx("Separator", { orientation: "vertical" }),
              "<div>Source</div>",
            ]),
    }),
  ],
  a11y: {
    keyboard: [],
    aria: [
      "Renders a `<div>` with `role=\"separator\"` and `aria-orientation` matching the `orientation` prop.",
      "It is not focusable and has no interactive behaviour.",
      "For a purely decorative line (e.g. between items that are already grouped by headings), pass `role=\"none\"` so screen readers don't announce it.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships: a separator only hints at grouping. Use headings, lists or `role=\"group\"` with a label to convey structure.",
      "WCAG 1.4.11 Non-text Contrast: `bg-border` is intentionally subtle and below 3:1. That is acceptable only while the separator is decorative and the grouping is also conveyed by spacing or headings.",
      "Avoid separators between every list item: screen readers announce each one, which adds noise. Mark such repeated rules with `role=\"none\"`.",
    ],
  },
})
