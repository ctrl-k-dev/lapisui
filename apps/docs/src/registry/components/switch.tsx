import { useId } from "react"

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
import { Switch } from "@ctrl-k/lapis-react/components/switch"

import { control, defineComponent, defineScenario, jsx, nd } from "../define"

const SIZES = ["default", "sm"] as const

const size = control.select("size", "Size", SIZES, "default", {
  description: "Track and thumb size.",
})
const defaultChecked = control.boolean("defaultChecked", "Checked", false, {
  description: "Initial on/off state (uncontrolled). Use `checked` + `onCheckedChange` to control it.",
})
const disabled = control.boolean("disabled", "Disabled", false, {
  description: "Prevents toggling. Pair with `data-disabled` on the Field to dim the label.",
})

function SwitchDemo(p: { label: string; size: "default" | "sm"; defaultChecked: boolean; disabled: boolean }) {
  const id = useId()
  return (
    <Field orientation="horizontal" data-disabled={p.disabled || undefined} className="w-fit">
      <Switch
        key={String(p.defaultChecked)}
        id={id}
        size={p.size}
        defaultChecked={p.defaultChecked}
        disabled={p.disabled}
      />
      <FieldLabel htmlFor={id}>{p.label}</FieldLabel>
    </Field>
  )
}

function SettingsRow(p: { label: string; description: string; size: "default" | "sm"; defaultChecked: boolean; disabled: boolean }) {
  const id = useId()
  return (
    <Field orientation="horizontal" data-disabled={p.disabled || undefined} className="w-full max-w-sm">
      <FieldContent>
        <FieldLabel htmlFor={id}>{p.label}</FieldLabel>
        <FieldDescription id={`${id}-description`}>{p.description}</FieldDescription>
      </FieldContent>
      <Switch
        key={String(p.defaultChecked)}
        id={id}
        size={p.size}
        defaultChecked={p.defaultChecked}
        disabled={p.disabled}
        aria-describedby={`${id}-description`}
      />
    </Field>
  )
}

const NOTIFICATIONS = [
  { value: "email", label: "Email", description: "Receive a daily digest by email.", checked: true },
  { value: "push", label: "Push", description: "Get notified on your devices.", checked: false },
  { value: "mentions", label: "Mentions only", description: "Ignore everything except @mentions.", checked: false },
] as const

function SettingsGroup(p: { legend: string; size: "default" | "sm" }) {
  const id = useId()
  return (
    <FieldSet className="w-full max-w-sm">
      <FieldLegend>{p.legend}</FieldLegend>
      <FieldDescription>Choose how you want to be notified.</FieldDescription>
      <FieldGroup>
        {NOTIFICATIONS.map((n) => (
          <Field key={n.value} orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor={`${id}-${n.value}`}>{n.label}</FieldLabel>
              <FieldDescription>{n.description}</FieldDescription>
            </FieldContent>
            <Switch id={`${id}-${n.value}`} name={n.value} size={p.size} defaultChecked={n.checked} />
          </Field>
        ))}
      </FieldGroup>
    </FieldSet>
  )
}

function InvalidSwitch(p: { invalid: boolean; error: string }) {
  const id = useId()
  return (
    <Field orientation="horizontal" data-invalid={p.invalid || undefined} className="w-full max-w-sm">
      <FieldContent>
        <FieldLabel htmlFor={id}>Share usage data</FieldLabel>
        {p.invalid ? (
          <FieldError id={`${id}-error`}>{p.error}</FieldError>
        ) : (
          <FieldDescription>Required for the beta programme.</FieldDescription>
        )}
      </FieldContent>
      <Switch
        id={id}
        required
        aria-invalid={p.invalid || undefined}
        aria-describedby={p.invalid ? `${id}-error` : undefined}
      />
    </Field>
  )
}

export const switchDoc = defineComponent({
  slug: "switch",
  name: "Switch",
  description: "Turns a single setting on or off, taking effect immediately.",
  category: "Forms",
  tags: ["toggle", "on off", "boolean", "setting", "preference", "form"],
  importPath: "@ctrl-k/lapis-react/components/switch",
  imports: ["Switch"],
  usage: [
    "Use a switch for settings that apply as soon as they're flipped. If the change only happens on submit, use a `Checkbox`.",
    "Label the setting, not the state: \"Airplane mode\", not \"Turn on airplane mode\". The switch position already shows on or off.",
    "For settings lists, use `Field orientation=\"horizontal\"` with the label and description in `FieldContent` and the switch at the end.",
    "Group related switches in a `FieldSet` with a `FieldLegend`.",
    "Use `size=\"sm\"` in dense UIs such as table rows or toolbars; keep `default` elsewhere.",
    "If flipping the switch triggers slow or failing work, give feedback (toast or inline message) and revert the state on error.",
  ],
  anatomy: [
    { name: "Switch", description: "Base UI Switch.Root: a `<span role=\"switch\">` track plus a hidden checkbox input. Accepts `size`." },
    { name: "Thumb", description: "Built in. Slides to the end of the track when checked." },
    { name: "FieldLabel / FieldContent", description: "Label and optional description for the setting." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Switch",
      description: "A switch with a label in a horizontal Field.",
      controls: [
        control.text("label", "Label", "Airplane mode", {
          description: "Content of `FieldLabel`.",
          propType: "ReactNode",
        }),
        size,
        defaultChecked,
        disabled,
      ],
      render: (p) => <SwitchDemo {...p} />,
      code: (p) =>
        jsx("Field", { orientation: "horizontal", "data-disabled": p.disabled }, [
          jsx("Switch", {
            id: "airplane-mode",
            size: nd(p.size, "default"),
            defaultChecked: p.defaultChecked,
            disabled: p.disabled,
          }),
          jsx("FieldLabel", { htmlFor: "airplane-mode" }, p.label),
        ]),
    }),
    defineScenario({
      id: "settings-row",
      name: "Settings row",
      description: "Label and description on the left, switch on the right.",
      controls: [
        control.text("label", "Label", "Marketing emails", {
          description: "Content of `FieldLabel`.",
          propType: "ReactNode",
        }),
        control.text("description", "Description", "Receive emails about new products and features.", {
          description: "Content of `FieldDescription`, linked with `aria-describedby`.",
          propType: "ReactNode",
        }),
        size,
        control.boolean("defaultChecked", "Checked", true, {
          description: "Initial on/off state (uncontrolled).",
        }),
        disabled,
      ],
      render: (p) => <SettingsRow {...p} />,
      code: (p) =>
        jsx("Field", { orientation: "horizontal", "data-disabled": p.disabled }, [
          jsx("FieldContent", {}, [
            jsx("FieldLabel", { htmlFor: "marketing" }, p.label),
            jsx("FieldDescription", { id: "marketing-description" }, p.description),
          ]),
          jsx("Switch", {
            id: "marketing",
            size: nd(p.size, "default"),
            defaultChecked: p.defaultChecked,
            disabled: p.disabled,
            "aria-describedby": "marketing-description",
          }),
        ]),
    }),
    defineScenario({
      id: "settings-group",
      name: "Settings group",
      description: "Several related switches in a FieldSet.",
      controls: [
        control.text("legend", "Legend", "Notifications", {
          description: "Content of `FieldLegend`, the name of the group.",
          propType: "ReactNode",
        }),
        size,
      ],
      render: (p) => <SettingsGroup {...p} />,
      code: (p) =>
        jsx("FieldSet", {}, [
          jsx("FieldLegend", {}, p.legend),
          "<FieldDescription>Choose how you want to be notified.</FieldDescription>",
          jsx(
            "FieldGroup",
            {},
            NOTIFICATIONS.map((n) =>
              jsx("Field", { orientation: "horizontal" }, [
                jsx("FieldContent", {}, [
                  jsx("FieldLabel", { htmlFor: n.value }, n.label),
                  jsx("FieldDescription", {}, n.description),
                ]),
                jsx("Switch", {
                  id: n.value,
                  name: n.value,
                  size: nd(p.size, "default"),
                  defaultChecked: n.checked,
                }),
              ])
            )
          ),
        ]),
    }),
    defineScenario({
      id: "invalid",
      name: "Invalid",
      description: "A required switch that must be on, with the error replacing the description.",
      controls: [
        control.boolean("invalid", "Invalid", true, {
          description: "Sets `data-invalid` on Field and `aria-invalid` on Switch.",
          propType: "boolean",
        }),
        control.text("error", "Error", "You must allow usage data to join the beta.", {
          description: "Content of `FieldError`, rendered with `role=\"alert\"`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => <InvalidSwitch {...p} />,
      code: (p) =>
        jsx("Field", { orientation: "horizontal", "data-invalid": p.invalid }, [
          jsx("FieldContent", {}, [
            `<FieldLabel htmlFor="usage-data">Share usage data</FieldLabel>`,
            p.invalid
              ? jsx("FieldError", { id: "usage-data-error" }, p.error)
              : "<FieldDescription>Required for the beta programme.</FieldDescription>",
          ]),
          jsx("Switch", {
            id: "usage-data",
            required: true,
            "aria-invalid": p.invalid,
            "aria-describedby": p.invalid ? "usage-data-error" : undefined,
          }),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Space", action: "Toggles the switch." },
      { key: "Enter", action: "Toggles the switch." },
      { key: "Tab", action: "Moves focus to the next control. Each switch is its own tab stop." },
    ],
    aria: [
      "Renders a `<span role=\"switch\">` with `aria-checked` and a visually hidden `<input type=\"checkbox\">` for form submission.",
      "The `id` goes to the hidden input, so `<FieldLabel htmlFor>` works and Base UI sets `aria-labelledby` on the switch automatically.",
      "`required` sets `aria-required`; `readOnly` sets `aria-readonly`. `disabled` adds `data-disabled` and removes it from the tab order.",
      "State is exposed as on/off through `aria-checked`. Don't add \"On\"/\"Off\" text to the label, which would be read alongside the state.",
      "Link descriptions and errors with `aria-describedby` so they are read when the switch is focused.",
    ],
    notes: [
      "WCAG 4.1.2 Name, Role, Value: every switch needs an accessible name from a `FieldLabel` or `aria-label`; the `switch` role and checked state come from Base UI.",
      "WCAG 1.4.1 Use of Color: on/off is shown by the thumb position as well as the track colour.",
      "WCAG 1.4.11 Non-text Contrast: the unchecked track (`--input`) and the thumb must reach 3:1 against their surroundings. Check custom themes, especially in dark mode.",
      "WCAG 2.5.8 Target Size (Minimum): the `sm` switch is 24×14px. An `::after` pseudo-element extends the hit area, but on touch layouts prefer `default` and a clickable label.",
      "WCAG 3.2.2 On Input: a switch may apply a setting immediately, but must not move focus, navigate or open a dialog when toggled.",
      "WCAG 4.1.3 Status Messages: if toggling saves to a server, announce success or failure with a toast or live region.",
    ],
  },
})
