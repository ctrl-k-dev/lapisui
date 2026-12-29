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
      <Input id={id} autoComplete="name" placeholder="Ada Lovelace" disabled={p.disabled} />
    </div>
  )
}

function RequiredDemo(p: { required: boolean; indicator: "asterisk" | "text" }) {
  const id = useId()
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <Label htmlFor={id}>
        Email
        {p.required &&
          (p.indicator === "asterisk" ? (
            <span aria-hidden="true" className="text-destructive">
              *
            </span>
          ) : (
            <span className="font-normal text-muted-foreground">(required)</span>
          ))}
      </Label>
      <Input id={id} type="email" autoComplete="email" required={p.required} />
    </div>
  )
}

function WrappingDemo(p: { children: string; disabled: boolean }) {
  return (
    <div className="group" data-disabled={p.disabled || undefined}>
      <Label>
        <Checkbox defaultChecked disabled={p.disabled} />
        {p.children}
      </Label>
    </div>
  )
}

export const labelDoc = defineComponent({
  slug: "label",
  name: "Label",
  description: "An accessible caption for a form control.",
  category: "Forms",
  tags: ["form", "caption", "label", "htmlFor", "accessibility"],
  importPath: "@ctrl-k/lapis",
  subpath: "label",
  imports: ["Label"],
  usage: [
    "In forms, use `FieldLabel` inside a `Field`. It wraps Label and adds field-specific styles.",
    "Use Label directly for one-off controls outside a Field, like a standalone checkbox.",
    "Always set `htmlFor` to the control's `id` (use `useId()`), so clicking the label focuses or toggles the control.",
    "Label dims when an ancestor with the `group` class has `data-disabled=\"true\"`, or when it follows a disabled `peer` control.",
    "Mark required fields consistently. An asterisk is visual only, so hide it with `aria-hidden` and set `required` on the control; or write \"(required)\" in the label text.",
    "You can also wrap the control inside the Label instead of using `htmlFor`. Label is a flex row with `gap-2`, so a checkbox and its text line up.",
  ],
  anatomy: [
    { name: "Label", description: "A native `<label>`: inline flex row with `gap-2`, `text-sm font-medium`." },
    { name: "Control", description: "The associated input, linked with `htmlFor`/`id` or nested inside the label." },
    { name: "Required indicator (optional)", description: "A `*` with `aria-hidden`, or visible \"(required)\" text." },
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
              jsx("Input", { id: "name", autoComplete: "name", disabled: p.disabled }),
            ])
      },
    }),
    defineScenario({
      id: "required",
      name: "Required",
      description: "A label with a required indicator.",
      controls: [
        control.boolean("required", "Required", true, {
          description: "Demo only: sets `required` on the input and shows the indicator.",
          propType: "—",
        }),
        control.select("indicator", "Indicator", ["asterisk", "text"] as const, "asterisk", {
          description: "Demo only: an `aria-hidden` asterisk, or \"(required)\" text that is read aloud.",
          propType: "—",
        }),
      ],
      render: (p) => <RequiredDemo {...p} />,
      code: (p) =>
        jsx("div", { className: "flex flex-col gap-2" }, [
          jsx("Label", { htmlFor: "email" }, [
            "Email",
            p.required
              ? p.indicator === "asterisk"
                ? jsx("span", { "aria-hidden": "true", className: "text-destructive" }, "*")
                : jsx("span", { className: "font-normal text-muted-foreground" }, "(required)")
              : null,
          ]),
          jsx("Input", { id: "email", type: "email", autoComplete: "email", required: p.required }),
        ]),
    }),
    defineScenario({
      id: "wrapping",
      name: "Wrapping a control",
      description: "The checkbox nested inside the Label, so no `htmlFor` is needed.",
      controls: [
        control.text("children", "Text", "Remember me on this device", {
          description: "Label text after the nested control.",
          propType: "ReactNode",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables the checkbox and sets `data-disabled` on the wrapping `group`, which dims the label.",
          propType: "—",
        }),
      ],
      render: (p) => <WrappingDemo {...p} />,
      code: (p) =>
        jsx("div", { className: "group", "data-disabled": p.disabled }, [
          jsx("Label", {}, [jsx("Checkbox", { defaultChecked: true, disabled: p.disabled }), p.children]),
        ]),
    }),
  ],
  a11y: {
    keyboard: [{ key: "—", action: "Not focusable. Clicking the label focuses or toggles its control." }],
    aria: [
      "Renders a native `<label>`; `htmlFor` gives the associated control its accessible name.",
      "Wrapping the control inside the Label also associates them, without `htmlFor`.",
      "Label has `select-none`, so double-clicking it won't select the text.",
      "A visual `*` should carry `aria-hidden=\"true\"`; the control's `required` attribute is what screen readers announce.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships / 4.1.2 Name, Role, Value: the `htmlFor`/`id` association lets assistive tech announce the label when the control is focused.",
      "WCAG 2.5.3 Label in Name: if you add an `aria-label` to the control, it must contain the visible label text.",
      "WCAG 2.5.8 Target Size: the label enlarges the click area of small controls like checkboxes. Keep it associated.",
      "WCAG 1.4.3 Contrast: disabled labels drop to 60% opacity. That's exempt from contrast rules, but don't use disabled styling for content users still need to read.",
    ],
  },
})
