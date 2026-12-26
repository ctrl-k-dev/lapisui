import { ArrowUpRightIcon, BadgeCheckIcon, CircleAlertIcon, CircleCheckIcon, TriangleAlertIcon } from "lucide-react"

import { Badge } from "@ctrl-k/lapis-react/components/badge"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const VARIANTS = [
  "default",
  "secondary",
  "outline",
  "destructive",
  "success",
  "warning",
  "ghost",
  "link",
] as const

/** Demo statuses for the "with-icon" scenario: icon, variant and label move together. */
const STATUS = {
  verified: { Icon: BadgeCheckIcon, iconName: "BadgeCheckIcon", variant: "secondary", label: "Verified" },
  healthy: { Icon: CircleCheckIcon, iconName: "CircleCheckIcon", variant: "success", label: "Healthy" },
  degraded: { Icon: TriangleAlertIcon, iconName: "TriangleAlertIcon", variant: "warning", label: "Degraded" },
  failed: { Icon: CircleAlertIcon, iconName: "CircleAlertIcon", variant: "destructive", label: "Failed" },
} as const

const variant = control.select("variant", "Variant", VARIANTS, "default", {
  description: "Visual emphasis of the badge.",
})
const children = control.text("children", "Label", "Badge", {
  description: "Badge content: short text and an optional icon.",
  propType: "ReactNode",
})

export const badgeDoc = defineComponent({
  slug: "badge",
  name: "Badge",
  description: "A small label for a status, count or category.",
  category: "Data display",
  tags: ["status", "tag", "label", "pill", "chip", "count", "indicator"],
  importPath: "@ctrl-k/lapis",
  subpath: "badge",
  imports: ["Badge"],
  usage: [
    "Keep the label to one or two words. Badges don't wrap (`whitespace-nowrap`), so long text will overflow its container.",
    "Use `secondary` or `outline` for neutral metadata and keep `default` for the one status that should stand out.",
    "Use `destructive` for errors, failures and overdue items. Don't use it just to draw attention.",
    "Use `success` for a positive outcome or healthy state: \"Deployed\", \"Healthy\", \"Passed\", a rising metric. Don't use it for neutral metadata or decoration.",
    "Use `warning` for a state that needs attention but has not failed: \"Degraded\", \"Partial\", \"Expiring\". Use `destructive` once it has failed.",
    "`success`, `warning` and `destructive` differ mainly in hue, which many colour-blind users can't tell apart. Always pair them with a label that states the status, and add an icon where the status matters.",
    "Badges are not buttons. If the badge links somewhere, render it as an anchor with `render={<a href=\"…\" />}`. Use a Button or Toggle for actions and filters.",
    "Icons take `data-icon=\"inline-start\"` or `\"inline-end\"`; the badge sizes them to 12px, so don't add size classes.",
    "Don't build custom status pills from styled spans; use Badge so colours and focus styles stay consistent.",
    "For categories that must be told apart (a release, a team), pass a categorical `tone` (1–5): a `default` badge fills with the tone, an `outline` badge takes it as its border. Status variants ignore it. A `data-tone` on any ancestor tones the badges inside too.",
  ],
  anatomy: [
    { name: "Badge", description: "Root element. Renders a `<span>` by default, or any element passed to `render`." },
    { name: "Icon (optional)", description: "A lucide icon with `data-icon` to set its position and padding." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Badge",
      description: "A text badge in any variant.",
      controls: [variant, children],
      render: (p) => <Badge variant={p.variant}>{p.children}</Badge>,
      code: (p) => jsx("Badge", { variant: nd(p.variant, "default") }, p.children),
    }),
    defineScenario({
      id: "with-icon",
      name: "With icon",
      description: "A status badge with a leading icon, so the meaning doesn't rely on colour alone.",
      controls: [
        control.select("status", "Status", ["verified", "healthy", "degraded", "failed"] as const, "verified", {
          description: "Demo only: picks the icon, label and variant together.",
          propType: "—",
        }),
        control.select("iconPosition", "Icon position", ["inline-start", "inline-end"] as const, "inline-start", {
          description: "Value of the icon's `data-icon` attribute.",
          propType: `"inline-start" | "inline-end"`,
        }),
      ],
      render: (p) => {
        const { Icon, variant: v, label } = STATUS[p.status]
        return (
          <Badge variant={v}>
            {p.iconPosition === "inline-start" && <Icon data-icon="inline-start" />}
            {label}
            {p.iconPosition === "inline-end" && <Icon data-icon="inline-end" />}
          </Badge>
        )
      },
      code: (p) => {
        const { iconName: icon, variant: v, label } = STATUS[p.status]
        return jsx(
          "Badge",
          { variant: v },
          p.iconPosition === "inline-start"
            ? [`<${icon} data-icon="inline-start" />`, label]
            : [label, `<${icon} data-icon="inline-end" />`]
        )
      },
    }),
    defineScenario({
      id: "as-link",
      name: "As link",
      description: "Rendered as an anchor with `render`. Link badges get a hover state and a focus ring.",
      controls: [
        control.select("variant", "Variant", VARIANTS, "outline", {
          description: "Visual emphasis of the badge.",
        }),
        control.text("href", "href", "#", { propType: "string", description: "Link target of the rendered anchor." }),
        control.text("children", "Label", "Changelog", { propType: "ReactNode", description: "Link text." }),
      ],
      render: (p) => (
        <Badge variant={p.variant} render={<a href={p.href} />}>
          {p.children}
          <ArrowUpRightIcon data-icon="inline-end" />
        </Badge>
      ),
      code: (p) =>
        jsx(
          "Badge",
          {
            variant: nd(p.variant, "default"),
            render: expr(`<a href=${JSON.stringify(p.href)} />`),
          },
          [p.children, `<ArrowUpRightIcon data-icon="inline-end" />`]
        ),
    }),
    defineScenario({
      id: "tones",
      name: "Categorical tones",
      description: "Release links told apart by tone, filled or outlined. The tone comes from the `tone` prop or a wrapper's `data-tone`. A filled link stays opaque on hover and underlines.",
      controls: [
        control.select("variant", "Variant", ["default", "outline"] as const, "default", {
          description: "`default` fills with the tone; `outline` takes it as the border.",
        }),
      ],
      render: (p) => (
        <div className="flex flex-wrap items-center gap-2">
          {([1, 2, 3, 4, 5] as const).map((tone) => (
            <Badge key={tone} tone={tone} variant={p.variant} render={<a href={`#r${40 + tone}`} />}>
              R{40 + tone}
            </Badge>
          ))}
        </div>
      ),
      code: (p) =>
        jsx(
          "div",
          { className: "flex flex-wrap items-center gap-2" },
          [1, 2, 3, 4, 5].map((tone) => jsx(
              "Badge",
              {
                tone: expr(String(tone)),
                variant: nd(p.variant, "default"),
                render: expr(`<a href="#r${40 + tone}" />`),
              },
              `R${40 + tone}`
            ))
        ),
    }),
    defineScenario({
      id: "count",
      name: "Count",
      description: "A numeric badge next to a label, e.g. unread items.",
      controls: [
        control.number("count", "Count", 8, {
          min: 0,
          max: 999,
          description: "Demo only: the number shown in the badge.",
          propType: "—",
        }),
        control.select("variant", "Variant", VARIANTS, "secondary", {
          description: "Visual emphasis of the badge.",
        }),
      ],
      render: (p) => (
        <div className="flex items-center gap-2 text-sm">
          <span>Inbox</span>
          <Badge variant={p.variant} className="tabular-nums">
            {p.count > 99 ? "99+" : p.count}
            <span className="sr-only"> unread messages</span>
          </Badge>
        </div>
      ),
      code: (p) =>
        jsx("div", { className: "flex items-center gap-2 text-sm" }, [
          "<span>Inbox</span>",
          jsx("Badge", { variant: nd(p.variant, "default"), className: "tabular-nums" }, [
            p.count > 99 ? "99+" : String(p.count),
            `<span className="sr-only"> unread messages</span>`,
          ]),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus to the badge only when it is rendered as a link or other focusable element." },
      { key: "Enter", action: "Follows the link when the badge is rendered as an anchor." },
    ],
    aria: [
      "Renders a plain `<span>` with no role, so screen readers read its text inline with the surrounding content.",
      "When rendered as an anchor (`render={<a href=\"…\" />}`) it has native link semantics and a visible focus ring.",
      "Icons are decorative; the label carries the meaning. Icon-only badges need visually hidden text (`sr-only`).",
      "For counts, add context with `sr-only` text (\"8 unread messages\") so the number makes sense on its own.",
      "A badge that changes at runtime (e.g. a live status) is not announced. Pair it with a live region or toast if the change matters.",
    ],
    notes: [
      "WCAG 1.4.1 Use of Color: don't rely on the variant colour alone to convey status. `success` (green), `warning` (amber) and `destructive` (red) can look alike with red-green colour blindness, so the label must state the status (\"Healthy\", \"Degraded\", \"Failed\") and an icon helps.",
      "WCAG 1.4.3 Contrast: `default`, `secondary` and `outline` text meet 4.5:1. `destructive`, `success` and `warning` use tinted text on an 8% (light) or 10% (dark) tint of the same colour, tested at 4.5:1 over `--background`, `--card` and `--muted`, including the link hover tint; check them on custom surfaces.",
      "WCAG 1.3.1 Info and Relationships: a badge is visual decoration of nearby content. If it states something important (e.g. \"Required\"), that information must also exist in the markup the control references.",
      "WCAG 2.5.8 Target Size (Minimum): badges are 20px tall. Link badges fall below the 24×24 target, so give them enough spacing or use a Button for primary navigation.",
      "WCAG 2.4.4 Link Purpose: link badges need text that makes sense out of context (\"Changelog\", not \"New\").",
      "Categorical tones: a toned `default` badge draws `tone-foreground` text on the tone (4.5:1 for all five tones in both themes, checked by the token tests). The tone only tells badges apart; the label still names the item.",
    ],
  },
})
