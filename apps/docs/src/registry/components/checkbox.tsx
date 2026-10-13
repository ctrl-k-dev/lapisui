import { useId } from "react"

import { Checkbox } from "@ctrl-k/lapis-react/components/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@ctrl-k/lapis-react/components/field"

import { control, defineComponent, defineScenario, jsx } from "../define"

const defaultChecked = control.boolean("defaultChecked", "Checked", false, {
  description: "Initial checked state (uncontrolled). Use `checked` + `onCheckedChange` to control it.",
})
const disabled = control.boolean("disabled", "Disabled", false, {
  description: "Prevents toggling. Pair with `data-disabled` on the Field to dim the label.",
})

function CheckboxDemo(p: {
  label: string
  defaultChecked: boolean
  indeterminate: boolean
  disabled: boolean
}) {
  const id = useId()
  return (
    <Field orientation="horizontal" data-disabled={p.disabled || undefined} className="w-fit">
      <Checkbox
        key={String(p.defaultChecked)}
        id={id}
        defaultChecked={p.defaultChecked}
        indeterminate={p.indeterminate}
        disabled={p.disabled}
      />
      <FieldLabel htmlFor={id}>{p.label}</FieldLabel>
    </Field>
  )
}

function CheckboxWithDescription(p: {
  label: string
  description: string
  defaultChecked: boolean
  disabled: boolean
}) {
  const id = useId()
  return (
    <Field orientation="horizontal" data-disabled={p.disabled || undefined} className="w-full max-w-sm">
      <Checkbox
        key={String(p.defaultChecked)}
        id={id}
        defaultChecked={p.defaultChecked}
        disabled={p.disabled}
        aria-describedby={`${id}-description`}
      />
      <FieldContent>
        <FieldLabel htmlFor={id}>{p.label}</FieldLabel>
        <FieldDescription id={`${id}-description`}>{p.description}</FieldDescription>
      </FieldContent>
    </Field>
  )
}

const TOPPINGS = [
  { value: "cheese", label: "Extra cheese", checked: true },
  { value: "mushrooms", label: "Mushrooms", checked: false },
  { value: "olives", label: "Olives", checked: true },
] as const

function CheckboxGroupDemo(p: { legend: string; description: string; disabled: boolean }) {
  const id = useId()
  return (
    <FieldSet disabled={p.disabled} className="w-full max-w-sm">
      <FieldLegend variant="label">{p.legend}</FieldLegend>
      {p.description && <FieldDescription>{p.description}</FieldDescription>}
      <FieldGroup data-slot="checkbox-group">
        {TOPPINGS.map((t) => (
          <Field key={t.value} orientation="horizontal" data-disabled={p.disabled || undefined}>
            <Checkbox
              id={`${id}-${t.value}`}
              name="toppings"
              value={t.value}
              defaultChecked={t.checked}
              disabled={p.disabled}
            />
            <FieldLabel htmlFor={`${id}-${t.value}`} className="font-normal">
              {t.label}
            </FieldLabel>
          </Field>
        ))}
      </FieldGroup>
    </FieldSet>
  )
}

function InvalidCheckbox(p: { invalid: boolean; error: string }) {
  const id = useId()
  return (
    <FieldGroup className="w-full max-w-sm">
      <Field orientation="horizontal" data-invalid={p.invalid || undefined}>
        <Checkbox
          id={id}
          required
          aria-invalid={p.invalid || undefined}
          aria-describedby={p.invalid ? `${id}-error` : undefined}
        />
        <FieldLabel htmlFor={id}>I accept the terms and conditions</FieldLabel>
      </Field>
      {p.invalid && <FieldError id={`${id}-error`}>{p.error}</FieldError>}
    </FieldGroup>
  )
}

export const checkboxDoc = defineComponent({
  slug: "checkbox",
  name: "Checkbox",
  description: "Lets the user turn a single option on or off, or pick several options from a list.",
  category: "Forms",
  tags: ["check", "tick", "boolean", "toggle", "multi select", "terms", "consent", "form"],
  importPath: "@ctrl-k/lapis-react/components/checkbox",
  imports: ["Checkbox"],
  usage: [
    "Use a checkbox for choices that take effect when the form is submitted. For settings that apply immediately, use `Switch`.",
    "Place it in `Field orientation=\"horizontal\"` with the checkbox first and a `FieldLabel` after it. The label is part of the click target.",
    "Group related checkboxes in a `FieldSet` with a `FieldLegend` so the group has a name. For one choice out of several, use `RadioGroup`.",
    "Phrase labels positively (\"Send me product updates\"), so checked means yes. Avoid double negatives like \"Don't email me\".",
    "For required consent, set `required` and show errors with `data-invalid` on the Field, `aria-invalid` on the checkbox and a `FieldError`.",
    "Use `defaultChecked` for uncontrolled use, or `checked` with `onCheckedChange(checked)` when the value lives in state.",
  ],
  anatomy: [
    { name: "Checkbox", description: "Base UI Checkbox.Root: a focusable `<span role=\"checkbox\">` plus a hidden native input for forms." },
    { name: "Indicator", description: "Built in. Shows a check icon while checked and a dash while `indeterminate`." },
    { name: "FieldLabel", description: "Visible label linked to the checkbox with `htmlFor`/`id`." },
    { name: "FieldSet / FieldLegend (group)", description: "Names a set of related checkboxes." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Checkbox",
      description: "A labelled checkbox in a horizontal Field.",
      controls: [
        control.text("label", "Label", "Accept terms and conditions", {
          description: "Content of `FieldLabel`.",
          propType: "ReactNode",
        }),
        defaultChecked,
        control.boolean("indeterminate", "Indeterminate", false, {
          description:
            "Mixed state, e.g. a \"select all\" checkbox when only some children are checked. Shows a dash and sets `aria-checked=\"mixed\"`; overrides `checked` visually.",
        }),
        disabled,
      ],
      render: (p) => <CheckboxDemo {...p} />,
      code: (p) =>
        jsx("Field", { orientation: "horizontal", "data-disabled": p.disabled }, [
          jsx("Checkbox", {
            id: "terms",
            defaultChecked: p.defaultChecked,
            indeterminate: p.indeterminate,
            disabled: p.disabled,
          }),
          jsx("FieldLabel", { htmlFor: "terms" }, p.label),
        ]),
    }),
    defineScenario({
      id: "with-description",
      name: "With description",
      description: "Label and description stacked in `FieldContent` next to the checkbox.",
      controls: [
        control.text("label", "Label", "Enable notifications", {
          description: "Content of `FieldLabel`.",
          propType: "ReactNode",
        }),
        control.text("description", "Description", "You can turn notifications off at any time in settings.", {
          description: "Content of `FieldDescription`, linked with `aria-describedby`.",
          propType: "ReactNode",
        }),
        control.boolean("defaultChecked", "Checked", true, {
          description: "Initial checked state (uncontrolled).",
        }),
        disabled,
      ],
      render: (p) => <CheckboxWithDescription {...p} />,
      code: (p) =>
        jsx("Field", { orientation: "horizontal", "data-disabled": p.disabled }, [
          jsx("Checkbox", {
            id: "notifications",
            defaultChecked: p.defaultChecked,
            disabled: p.disabled,
            "aria-describedby": "notifications-description",
          }),
          jsx("FieldContent", {}, [
            jsx("FieldLabel", { htmlFor: "notifications" }, p.label),
            jsx("FieldDescription", { id: "notifications-description" }, p.description),
          ]),
        ]),
    }),
    defineScenario({
      id: "group",
      name: "Group",
      description: "Several related checkboxes in a FieldSet with a legend.",
      controls: [
        control.text("legend", "Legend", "Toppings", {
          description: "Content of `FieldLegend`, the accessible name of the group.",
          propType: "ReactNode",
        }),
        control.text("description", "Description", "Select all that apply.", {
          description: "Content of `FieldDescription`. Empty hides it.",
          propType: "ReactNode",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables the whole fieldset and every checkbox in it.",
        }),
      ],
      render: (p) => <CheckboxGroupDemo {...p} />,
      code: (p) =>
        jsx("FieldSet", { disabled: p.disabled }, [
          jsx("FieldLegend", { variant: "label" }, p.legend),
          p.description ? jsx("FieldDescription", {}, p.description) : null,
          jsx(
            "FieldGroup",
            { "data-slot": "checkbox-group" },
            TOPPINGS.map((t) =>
              jsx("Field", { orientation: "horizontal", "data-disabled": p.disabled }, [
                jsx("Checkbox", {
                  id: t.value,
                  name: "toppings",
                  value: t.value,
                  defaultChecked: t.checked,
                  disabled: p.disabled,
                }),
                jsx("FieldLabel", { htmlFor: t.value, className: "font-normal" }, t.label),
              ])
            )
          ),
        ]),
    }),
    defineScenario({
      id: "invalid",
      name: "Invalid",
      description: "A required consent checkbox showing an error after a failed submit.",
      controls: [
        control.boolean("invalid", "Invalid", true, {
          description: "Sets `data-invalid` on Field and `aria-invalid` on Checkbox.",
          propType: "boolean",
        }),
        control.text("error", "Error", "You must accept the terms to continue.", {
          description: "Content of `FieldError`, rendered with `role=\"alert\"`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => <InvalidCheckbox {...p} />,
      code: (p) =>
        jsx("FieldGroup", {}, [
          jsx("Field", { orientation: "horizontal", "data-invalid": p.invalid }, [
            jsx("Checkbox", {
              id: "accept",
              required: true,
              "aria-invalid": p.invalid,
              "aria-describedby": p.invalid ? "accept-error" : undefined,
            }),
            `<FieldLabel htmlFor="accept">I accept the terms and conditions</FieldLabel>`,
          ]),
          p.invalid ? jsx("FieldError", { id: "accept-error" }, p.error) : null,
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Space", action: "Toggles the checkbox." },
      { key: "Tab", action: "Moves focus to the next checkbox or control. Each checkbox in a group is its own tab stop." },
      { key: "Enter", action: "Does not toggle the checkbox; Base UI suppresses it, matching native checkbox behaviour." },
    ],
    aria: [
      "Renders a `<span role=\"checkbox\">` with `aria-checked` (`true`, `false` or `mixed` when `indeterminate`), plus a visually hidden `<input type=\"checkbox\">` for form submission.",
      "The `id` goes to the hidden input, so `<FieldLabel htmlFor>` works and Base UI wires `aria-labelledby` on the visible checkbox automatically.",
      "`required` sets `aria-required`; `readOnly` sets `aria-readonly`; `disabled` sets `data-disabled` and removes it from the tab order.",
      "`FieldSet` renders a `<fieldset>` and `FieldLegend` a `<legend>`, so screen readers announce the group name when entering it.",
      "`aria-invalid` marks the checkbox as invalid; link the `FieldError` with `aria-describedby`.",
    ],
    notes: [
      "WCAG 2.5.8 Target Size (Minimum): the box is 16px, but an `::after` pseudo-element extends the hit area by 12px horizontally and 8px vertically, and the label is clickable too.",
      "WCAG 1.4.11 Non-text Contrast: the unchecked border (`--input`) and the checked fill must reach 3:1 against the background.",
      "WCAG 1.4.1 Use of Color: checked state is shown by the check icon and the indeterminate state by a dash, not only by the fill colour.",
      "Indeterminate is a display state only: Base UI sets `aria-checked=\"mixed\"`, but you must compute it from the child checkboxes and clear it when the user toggles the parent.",
      "WCAG 1.3.1 Info and Relationships: group related checkboxes in `FieldSet` + `FieldLegend`, not a `div` with a heading.",
      "WCAG 3.3.1 Error Identification: required consent errors must be shown as text next to the checkbox.",
      "WCAG 4.1.2 Name, Role, Value: every checkbox needs a label. Use `aria-label` only when it sits in a context like a table row selector.",
    ],
  },
})
