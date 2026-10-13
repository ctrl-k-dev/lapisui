import { useId } from "react"

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@ctrl-k/lapis-react/components/field"
import { Input } from "@ctrl-k/lapis-react/components/input"

import { control, defineComponent, defineScenario, jsx, nd } from "../define"

type Orientation = "vertical" | "horizontal" | "responsive"

function FieldDemo(p: {
  orientation: Orientation
  label: string
  description: string
  invalid: boolean
  disabled: boolean
}) {
  const id = useId()
  return (
    <Field
      orientation={p.orientation}
      data-invalid={p.invalid || undefined}
      data-disabled={p.disabled || undefined}
      className="max-w-sm"
    >
      <FieldLabel htmlFor={id}>{p.label}</FieldLabel>
      <Input
        id={id}
        type="email"
        placeholder="you@example.com"
        aria-invalid={p.invalid || undefined}
        disabled={p.disabled}
      />
      {p.invalid ? (
        <FieldError>Enter a valid email address.</FieldError>
      ) : (
        p.description && <FieldDescription>{p.description}</FieldDescription>
      )}
    </Field>
  )
}

export const fieldDoc = defineComponent({
  slug: "field",
  name: "Field",
  description: "Lays out a form control with its label, description and error message.",
  category: "Forms",
  tags: ["form", "label", "description", "error", "validation", "fieldset", "layout"],
  importPath: "@ctrl-k/lapis-react/components/field",
  imports: ["Field", "FieldLabel", "FieldDescription", "FieldError"],
  usage: [
    "Wrap every form control in a `Field`, and stack several Fields in a `FieldGroup`.",
    "Connect `FieldLabel` to the control with `htmlFor` and `id`.",
    "For errors, set `data-invalid` on Field and `aria-invalid` on the control, then render `FieldError`.",
    "Use `orientation=\"horizontal\"` for switches and checkboxes, and `responsive` to switch to horizontal at wider container widths.",
    "Use `FieldSet` with `FieldLegend` to group related checkboxes or radios.",
  ],
  anatomy: [
    { name: "FieldGroup", description: "Stacks several Fields with consistent spacing." },
    { name: "Field", description: "`role=\"group\"` wrapper. `orientation`: `vertical` | `horizontal` | `responsive`." },
    { name: "FieldLabel", description: "Label for the control (wraps Label)." },
    { name: "FieldContent", description: "Groups the label and description beside a control in horizontal layouts." },
    { name: "FieldDescription", description: "Helper text." },
    { name: "FieldError", description: "Error message with `role=\"alert\"`. Accepts children or an `errors` array." },
    { name: "FieldSet / FieldLegend", description: "Native fieldset and legend for groups of controls." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Field",
      description: "An email input with label and helper text.",
      controls: [
        control.select("orientation", "Orientation", ["vertical", "horizontal", "responsive"] as const, "vertical", {
          description: "How the label and control are laid out.",
        }),
        control.text("description", "Description", "We'll only use this to send receipts.", {
          description: "Content of `FieldDescription`. Empty hides it.",
          propType: "ReactNode",
        }),
        control.boolean("invalid", "Invalid", false, {
          description: "Sets `data-invalid` on Field and `aria-invalid` on the input, and shows FieldError.",
          propType: "boolean (data-invalid)",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Sets `data-disabled` on Field and `disabled` on the input.",
          propType: "boolean (data-disabled)",
        }),
      ],
      render: (p) => <FieldDemo {...p} label="Email" />,
      code: (p) =>
        jsx(
          "Field",
          {
            orientation: nd(p.orientation, "vertical"),
            "data-invalid": p.invalid,
            "data-disabled": p.disabled,
          },
          [
            jsx("FieldLabel", { htmlFor: "email" }, "Email"),
            jsx("Input", {
              id: "email",
              type: "email",
              placeholder: "you@example.com",
              "aria-invalid": p.invalid,
              disabled: p.disabled,
            }),
            p.invalid
              ? jsx("FieldError", {}, "Enter a valid email address.")
              : p.description
                ? jsx("FieldDescription", {}, p.description)
                : null,
          ]
        ),
    }),
  ],
  a11y: {
    keyboard: [{ key: "Tab", action: "Moves focus to the control. Clicking the label also focuses it." }],
    aria: [
      "Field renders `role=\"group\"`.",
      "FieldLabel is a native `<label>`; `htmlFor` gives the control its accessible name.",
      "FieldError has `role=\"alert\"`, so the message is announced when it appears.",
      "FieldDescription is not linked automatically. Add `aria-describedby` on the control pointing to the description's `id` so it's read with the field.",
    ],
    notes: [
      "WCAG 3.3.2 Labels or Instructions: every control needs a visible FieldLabel. Placeholders aren't labels.",
      "WCAG 3.3.1 Error Identification: show the error as text in FieldError, not just a red border, and set `aria-invalid` on the control.",
      "WCAG 1.3.1 Info and Relationships: use FieldSet and FieldLegend for radio and checkbox groups so the question is announced with each option.",
      "WCAG 1.4.1 Use of Color: the invalid state turns the label red; the FieldError text makes sure it isn't conveyed by color alone.",
    ],
  },
})
