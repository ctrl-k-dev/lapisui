import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  ItalicIcon,
  LinkIcon,
  UnderlineIcon,
} from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Separator } from "@ctrl-k/lapis-react/components/separator"

import { control, defineComponent, defineScenario, expr, indent, jsx } from "../define"

const TOOL_GROUPS = [
  [
    { label: "Bold", icon: BoldIcon, iconName: "BoldIcon" },
    { label: "Italic", icon: ItalicIcon, iconName: "ItalicIcon" },
    { label: "Underline", icon: UnderlineIcon, iconName: "UnderlineIcon" },
  ],
  [
    { label: "Align left", icon: AlignLeftIcon, iconName: "AlignLeftIcon" },
    { label: "Align center", icon: AlignCenterIcon, iconName: "AlignCenterIcon" },
    { label: "Align right", icon: AlignRightIcon, iconName: "AlignRightIcon" },
  ],
  [{ label: "Insert link", icon: LinkIcon, iconName: "LinkIcon" }],
] as const

const SETTINGS = [
  { title: "Profile", description: "Name, avatar and bio." },
  { title: "Notifications", description: "Email and push preferences." },
  { title: "Security", description: "Password and two-factor sign-in." },
] as const

export const separatorDoc = defineComponent({
  slug: "separator",
  name: "Separator",
  description: "A thin rule that divides content horizontally or vertically.",
  category: "Layout",
  tags: ["divider", "hr", "rule", "line", "border"],
  importPath: "@ctrl-k/lapis",
  subpath: "separator",
  imports: ["Separator"],
  usage: [
    "Use to divide groups of related content, such as menu sections, toolbar groups or list items.",
    "Prefer spacing (`gap-*`) over separators when whitespace alone makes the grouping clear.",
    "Vertical separators stretch to the height of a flex parent, so give the row a height (e.g. `h-5`) and `items-center`.",
    "Adjust spacing around it with margin classes (`my-4`, `mx-2`) rather than wrapping it in extra elements.",
    "For a labelled divider (\"or\"), put the label between two separators with `className=\"flex-1\"` in a flex row.",
    "In toolbars, use vertical separators between groups of related buttons, not between every button.",
    "There's no `decorative` prop. For rules that only add visual rhythm, pass `aria-hidden` so they aren't announced.",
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
    defineScenario({
      id: "toolbar",
      name: "In a toolbar",
      description: "Vertical separators between groups of icon buttons.",
      controls: [
        control.select("size", "Button size", ["icon-sm", "icon"] as const, "icon-sm", {
          description: "Not a Separator prop: size of the buttons. The separator stretches to the row height.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <div role="group" aria-label="Text formatting" className="flex flex-wrap items-center gap-1 rounded-lg border p-1">
          {TOOL_GROUPS.flatMap((group, i) => [
            i > 0 ? <Separator key={`sep-${i}`} orientation="vertical" className="mx-1" /> : null,
            ...group.map(({ label, icon: Icon }) => (
              <Button key={label} variant="ghost" size={p.size} aria-label={label}>
                <Icon />
              </Button>
            )),
          ])}
        </div>
      ),
      code: (p) =>
        jsx(
          "div",
          { role: "group", "aria-label": "Text formatting", className: "flex flex-wrap items-center gap-1 rounded-lg border p-1" },
          TOOL_GROUPS.flatMap((group, i) => [
            i > 0 ? jsx("Separator", { orientation: "vertical", className: "mx-1" }) : null,
            ...group.map(({ label, iconName }) =>
              jsx("Button", { variant: "ghost", size: p.size, "aria-label": label }, `<${iconName} />`)
            ),
          ])
        ),
    }),
    defineScenario({
      id: "with-label",
      name: "With label",
      description: "Two separators either side of a short label, e.g. \"or\" between sign-in options.",
      controls: [
        control.text("label", "Label", "or continue with", {
          description: "Not a prop: the text between the two separators.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <div className="flex w-full max-w-sm flex-col gap-4">
          <Button className="w-full">Sign in with email</Button>
          <div className="flex items-center gap-3">
            <Separator className="flex-1" />
            <span className="text-xs text-muted-foreground">{p.label}</span>
            <Separator className="flex-1" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline">GitHub</Button>
            <Button variant="outline">Google</Button>
          </div>
        </div>
      ),
      code: (p) =>
        jsx("div", { className: "flex w-full max-w-sm flex-col gap-4" }, [
          jsx("Button", { className: "w-full" }, "Sign in with email"),
          jsx("div", { className: "flex items-center gap-3" }, [
            `<Separator className="flex-1" />`,
            jsx("span", { className: "text-xs text-muted-foreground" }, p.label),
            `<Separator className="flex-1" />`,
          ]),
          jsx("div", { className: "grid grid-cols-2 gap-2" }, [
            jsx("Button", { variant: "outline" }, "GitHub"),
            jsx("Button", { variant: "outline" }, "Google"),
          ]),
        ]),
    }),
    defineScenario({
      id: "decorative",
      name: "Decorative",
      description: "Rules between list items that are already grouped. Hide them from assistive tech with `aria-hidden`.",
      controls: [
        control.boolean("decorative", "Decorative", true, {
          description: "Not a prop: sets `aria-hidden` so screen readers skip the rule. Leave it off when the separator marks a real boundary.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <ul className="flex w-full max-w-xs flex-col gap-3 text-sm">
          {SETTINGS.map((item, i) => (
            <li key={item.title} className="flex flex-col gap-3">
              {i > 0 && <Separator aria-hidden={p.decorative || undefined} />}
              <div className="flex flex-col gap-0.5">
                <span className="font-medium">{item.title}</span>
                <span className="text-muted-foreground">{item.description}</span>
              </div>
            </li>
          ))}
        </ul>
      ),
      code: (p) =>
        jsx("ul", { className: "flex w-full max-w-xs flex-col gap-3 text-sm" }, [
          "{settings.map((item, i) => (",
          indent(
            jsx("li", { key: expr("item.title"), className: "flex flex-col gap-3" }, [
              `{i > 0 && ${jsx("Separator", { "aria-hidden": p.decorative ? true : undefined })}}`,
              jsx("div", { className: "flex flex-col gap-0.5" }, [
                jsx("span", { className: "font-medium" }, "{item.title}"),
                jsx("span", { className: "text-muted-foreground" }, "{item.description}"),
              ]),
            ])
          ),
          "))}",
        ]),
    }),
  ],
  a11y: {
    keyboard: [],
    aria: [
      "Renders a `<div>` with `role=\"separator\"` and `aria-orientation` matching the `orientation` prop.",
      "It is not focusable and has no interactive behaviour.",
      "For a purely decorative line (e.g. between items that are already grouped by headings or list items), pass `aria-hidden` so screen readers don't announce it. Avoid `role=\"none\"`: the built-in `aria-orientation` isn't allowed on that role.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships: a separator only hints at grouping. Use headings, lists or `role=\"group\"` with a label to convey structure.",
      "WCAG 1.4.11 Non-text Contrast: `bg-border` is intentionally subtle and below 3:1. That is acceptable only while the separator is decorative and the grouping is also conveyed by spacing or headings.",
      "Avoid separators between every list item: screen readers announce each one, which adds noise. Mark such repeated rules with `aria-hidden`.",
    ],
  },
})
