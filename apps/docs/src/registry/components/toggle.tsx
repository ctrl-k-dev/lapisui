import { useState } from "react"
import { BellIcon, BellOffIcon, BoldIcon, BookmarkIcon, ItalicIcon, UnderlineIcon } from "lucide-react"

import { Toggle } from "@ctrl-k/lapis-react/components/toggle"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const VARIANTS = ["default", "outline"] as const
const SIZES = ["sm", "default", "lg"] as const

const variant = control.select("variant", "Variant", VARIANTS, "outline", {
  description: "`outline` adds a border.",
})

const FORMATS = [
  { label: "Bold", icon: BoldIcon, iconName: "BoldIcon" },
  { label: "Italic", icon: ItalicIcon, iconName: "ItalicIcon" },
  { label: "Underline", icon: UnderlineIcon, iconName: "UnderlineIcon" },
] as const

function ControlledDemo(p: { variant: (typeof VARIANTS)[number]; disabled: boolean }) {
  const [pressed, setPressed] = useState(true)
  return (
    <div className="flex items-center gap-3">
      <Toggle
        variant={p.variant}
        pressed={pressed}
        onPressedChange={setPressed}
        disabled={p.disabled}
        aria-label="Notifications"
      >
        {pressed ? <BellIcon /> : <BellOffIcon />}
      </Toggle>
      <p className="text-sm text-muted-foreground">Notifications are {pressed ? "on" : "off"}.</p>
    </div>
  )
}

export const toggleDoc = defineComponent({
  slug: "toggle",
  name: "Toggle",
  description: "A two-state button that can be switched on or off.",
  category: "Actions",
  tags: ["toggle button", "pressed", "on off", "formatting", "toolbar"],
  importPath: "@ctrl-k/lapis",
  subpath: "toggle",
  imports: ["Toggle"],
  usage: [
    "Use for an on/off state that applies immediately, such as bold in an editor toolbar or a \"favourite\" button.",
    "For settings in a form, use Switch or Checkbox. For a set of related options, use ToggleGroup.",
    "Icon-only toggles need an `aria-label`, which they also show in a tooltip on hover and keyboard focus. Keep the label constant; the pressed state is announced separately.",
    "A toggle that stands for a category can take a categorical `tone` (1–5) or inherit one from an ancestor's `data-tone`: the `outline` border takes the tone and the pressed state fills with it. Not for status, and not through `className`.",
    "Control it with `pressed` / `onPressedChange`, or set `defaultPressed` for uncontrolled use.",
    "Icons inside a Toggle are sized by the component; with text, add `data-icon=\"inline-start\"`.",
    "Several independent toggles side by side (Bold, Italic, Underline) are better as a `ToggleGroup multiple`, which adds a group label and arrow-key navigation.",
  ],
  anatomy: [
    { name: "Toggle", description: "A native `<button>` with `aria-pressed` and `data-pressed`." },
    { name: "Icon / text", description: "Children. Icons are sized automatically; with text, mark the icon with `data-icon`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Toggle",
      description: "An icon-only bold toggle.",
      controls: [
        control.select("variant", "Variant", ["default", "outline"] as const, "default", {
          description: "`outline` adds a border.",
        }),
        control.select("size", "Size", ["sm", "default", "lg"] as const, "default", {
          description: "Height and padding.",
        }),
        control.boolean("defaultPressed", "Pressed", false, {
          description: "Initial pressed state (uncontrolled).",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Prevents interaction.",
        }),
      ],
      render: (p) => (
        <Toggle
          key={String(p.defaultPressed)}
          variant={p.variant}
          size={p.size}
          defaultPressed={p.defaultPressed}
          disabled={p.disabled}
          aria-label="Toggle bold"
        >
          <BoldIcon />
        </Toggle>
      ),
      code: (p) =>
        jsx(
          "Toggle",
          {
            variant: nd(p.variant, "default"),
            size: nd(p.size, "default"),
            defaultPressed: p.defaultPressed,
            disabled: p.disabled,
            "aria-label": "Toggle bold",
          },
          "<BoldIcon />"
        ),
    }),
    defineScenario({
      id: "with-text",
      name: "With text",
      description: "A toggle with an icon and a visible label.",
      controls: [
        variant,
        control.select("size", "Size", SIZES, "default", { description: "Height and padding." }),
        control.boolean("defaultPressed", "Pressed", false, {
          description: "Initial pressed state (uncontrolled).",
        }),
        control.text("children", "Label", "Bookmark", {
          description: "Visible text. It is the accessible name, so no `aria-label` is needed.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Toggle key={String(p.defaultPressed)} variant={p.variant} size={p.size} defaultPressed={p.defaultPressed}>
          <BookmarkIcon data-icon="inline-start" />
          {p.children}
        </Toggle>
      ),
      code: (p) =>
        jsx(
          "Toggle",
          { variant: nd(p.variant, "default"), size: nd(p.size, "default"), defaultPressed: p.defaultPressed },
          [`<BookmarkIcon data-icon="inline-start" />`, p.children]
        ),
    }),
    defineScenario({
      id: "sizes",
      name: "Sizes",
      description: "The three sizes side by side, with the first toggle pressed.",
      controls: [
        variant,
        control.boolean("disabled", "Disabled", false, {
          description: "Prevents interaction and dims the toggles.",
        }),
      ],
      render: (p) => (
        <div className="flex items-center gap-2">
          {SIZES.map((size, i) => {
            const { icon: Icon, label } = FORMATS[i]
            return (
              <Toggle
                key={size}
                variant={p.variant}
                size={size}
                defaultPressed={i === 0}
                disabled={p.disabled}
                aria-label={`Toggle ${label.toLowerCase()}`}
              >
                <Icon />
              </Toggle>
            )
          })}
        </div>
      ),
      code: (p) =>
        jsx(
          "div",
          { className: "flex items-center gap-2" },
          SIZES.map((size, i) =>
            jsx(
              "Toggle",
              {
                variant: nd(p.variant, "default"),
                size: nd<string>(size, "default"),
                defaultPressed: i === 0,
                disabled: p.disabled,
                "aria-label": `Toggle ${FORMATS[i].label.toLowerCase()}`,
              },
              `<${FORMATS[i].iconName} />`
            )
          )
        ),
    }),
    defineScenario({
      id: "controlled",
      name: "Controlled",
      description: "`pressed` and `onPressedChange` driving state elsewhere on the page.",
      controls: [
        variant,
        control.boolean("disabled", "Disabled", false, {
          description: "Prevents interaction.",
        }),
      ],
      render: (p) => <ControlledDemo {...p} />,
      code: (p) =>
        [
          "const [pressed, setPressed] = useState(true)",
          "",
          jsx("div", { className: "flex items-center gap-3" }, [
            jsx(
              "Toggle",
              {
                variant: nd(p.variant, "default"),
                pressed: expr("pressed"),
                onPressedChange: expr("setPressed"),
                disabled: p.disabled,
                "aria-label": "Notifications",
              },
              "{pressed ? <BellIcon /> : <BellOffIcon />}"
            ),
            jsx("p", { className: "text-sm text-muted-foreground" }, `Notifications are {pressed ? "on" : "off"}.`),
          ]),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Space", action: "Toggles the pressed state." },
      { key: "Enter", action: "Toggles the pressed state." },
      { key: "Tab", action: "Moves focus to the next focusable element." },
    ],
    aria: [
      "Renders a native `<button>` with `aria-pressed=\"true\"` or `\"false\"`, which screen readers announce as a toggle button.",
      "The pressed style is applied through `aria-pressed`, so the visual and accessible states can't drift apart.",
      "Icon-only toggles must have an `aria-label` describing the action (\"Toggle bold\"), not the state.",
      "Swapping the icon with the state (bell / bell-off) is fine: the icon is decorative and `aria-pressed` carries the state.",
    ],
    notes: [
      "WCAG 4.1.2 Name, Role, Value: don't swap the label between states (\"Bold on\"/\"Bold off\"); `aria-pressed` already conveys the state.",
      "WCAG 1.4.11 Non-text Contrast: the pressed state is a `bg-muted` fill, about 1.1:1 on its own, plus a 1px `foreground` outline that reaches 3:1 in both variants and themes. Keep the outline if you restyle the toggle. Toned toggles fill with the tone instead.",
      "WCAG 1.4.1 Use of Color: the outline marks the pressed state without relying on the background tint. If you remove it, show the state another way, such as a different icon.",
      "WCAG 2.5.8 Target Size: `sm` is 32px. Leave space around it on touch layouts.",
    ],
  },
})
