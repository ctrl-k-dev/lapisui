import { useId } from "react"

import { Checkbox } from "@ctrl-k/lapis-react/components/checkbox"
import { Input } from "@ctrl-k/lapis-react/components/input"
import { Label } from "@ctrl-k/lapis-react/components/label"

import { control, defineComponent, defineScenario, jsx } from "../define"

type ControlKind = "checkbox" | "input"

function LabelDemo(p: { control: ControlKind; children: string; disabled: boolean }) {
  const id = useId()
  if (p.control === "checkbox") {
    return (
      <div className="group flex items-center gap-2" data-disabled={p.disabled || undefined}>
        <Checkbox id={id} disabled={p.disabled} />
        <Label htmlFor={id}>{p.children}</Label>
      </div>
    )
  }
  return (
    <div className="group flex max-w-sm flex-col gap-2" data-disabled={p.disabled || undefined}>
      <Label htmlFor={id}>{p.children}</Label>
      <Input id={id} placeholder="Ada Lovelace" disabled={p.disabled} />
    </div>
  )
}

export const labelDoc = defineComponent({
  slug: "label",
  name: "Label",
  description: "An accessible caption for a form control.",
  category: "Forms",
  tags: ["form", "caption", "label", "htmlFor", "accessibility"],
  importPath: "@ctrl-k/lapis-react/components/label",
  imports: ["Label"],
  usage: [
    "In forms, use `FieldLabel` inside a `Field`. It wraps Label and adds field-specific styles.",
    "Use Label directly for one-off controls outside a Field, like a standalone checkbox.",
    "Always set `htmlFor` to the control's `id` (use `useId()`), so clicking the label focuses or toggles the control.",
    "Label dims when an ancestor with the `group` class has `data-disabled=\"true\"`, or when it follows a disabled `peer` control.",
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Label",
      description: "A label paired with a checkbox or a text input.",
      controls: [
        control.text("children", "Text", "Accept terms and conditions", {
          description: "Label content.",
          propType: "ReactNode",
        }),
        control.select("control", "Control", ["checkbox", "input"] as const, "checkbox", {
          description: "The control the label is paired with in the demo.",
          propType: "—",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables the control and sets `data-disabled` on the wrapping `group`, which dims the label.",
          propType: "—",
        }),
      ],
      render: (p) => <LabelDemo {...p} />,
      code: (p) => {
        const wrapper = {
          className: p.control === "checkbox" ? "group flex items-center gap-2" : "group flex flex-col gap-2",
          "data-disabled": p.disabled,
        }
        const label = jsx("Label", { htmlFor: "terms" }, p.children)
        return p.control === "checkbox"
          ? jsx("div", wrapper, [jsx("Checkbox", { id: "terms", disabled: p.disabled }), label])
          : jsx("div", wrapper, [
              jsx("Label", { htmlFor: "name" }, p.children),
              jsx("Input", { id: "name", disabled: p.disabled }),
            ])
      },
    }),
  ],
  a11y: {
    keyboard: [{ key: "—", action: "Not focusable. Clicking the label focuses or toggles its control." }],
    aria: [
      "Renders a native `<label>`; `htmlFor` gives the associated control its accessible name.",
      "Wrapping the control inside the Label also associates them, without `htmlFor`.",
      "Label has `select-none`, so double-clicking it won't select the text.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships / 4.1.2 Name, Role, Value: the `htmlFor`/`id` association lets assistive tech announce the label when the control is focused.",
      "WCAG 2.5.3 Label in Name: if you add an `aria-label` to the control, it must contain the visible label text.",
      "WCAG 2.5.8 Target Size: the label enlarges the click area of small controls like checkboxes. Keep it associated.",
      "WCAG 1.4.3 Contrast: disabled labels drop to 50% opacity. That's exempt from contrast rules, but don't use disabled styling for content users still need to read.",
    ],
  },
})
