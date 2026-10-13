import { BoldIcon } from "lucide-react"

import { Toggle } from "@ctrl-k/lapis-react/components/toggle"

import { control, defineComponent, defineScenario, jsx, nd } from "../define"

export const toggleDoc = defineComponent({
  slug: "toggle",
  name: "Toggle",
  description: "A two-state button that can be switched on or off.",
  category: "Actions",
  tags: ["toggle button", "pressed", "on off", "formatting", "toolbar"],
  importPath: "@ctrl-k/lapis-react/components/toggle",
  imports: ["Toggle"],
  usage: [
    "Use for an on/off state that applies immediately, such as bold in an editor toolbar or a \"favourite\" button.",
    "For settings in a form, use Switch or Checkbox. For a set of related options, use ToggleGroup.",
    "Icon-only toggles need an `aria-label`. Keep the label constant; the pressed state is announced separately.",
    "Control it with `pressed` / `onPressedChange`, or set `defaultPressed` for uncontrolled use.",
    "Icons inside a Toggle are sized by the component; with text, add `data-icon=\"inline-start\"`.",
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
    ],
    notes: [
      "WCAG 4.1.2 Name, Role, Value: don't swap the label between states (\"Bold on\"/\"Bold off\"); `aria-pressed` already conveys the state.",
      "WCAG 1.4.11 Non-text Contrast: the pressed state is a `bg-muted` fill. Check it is distinguishable from the unpressed state, or use the `outline` variant.",
      "WCAG 1.4.1 Use of Color: if pressed and unpressed differ only by background tint, pair the toggle with a visible label or tooltip.",
      "WCAG 2.5.8 Target Size: `sm` is 28px. Leave space around it on touch layouts.",
    ],
  },
})
