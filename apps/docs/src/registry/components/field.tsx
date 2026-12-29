import { useId } from "react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Checkbox } from "@ctrl-k/lapis-react/components/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@ctrl-k/lapis-react/components/field"
import { Input } from "@ctrl-k/lapis-react/components/input"
import { Switch } from "@ctrl-k/lapis-react/components/switch"
import { Textarea } from "@ctrl-k/lapis-react/components/textarea"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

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
        autoComplete="email"
        placeholder="you@example.com"
        aria-invalid={p.invalid || undefined}
        aria-describedby={p.invalid ? `${id}-error` : p.description ? `${id}-description` : undefined}
        disabled={p.disabled}
      />
      {p.invalid ? (
        <FieldError id={`${id}-error`}>Enter a valid email address.</FieldError>
      ) : (
        p.description && <FieldDescription id={`${id}-description`}>{p.description}</FieldDescription>
      )}
    </Field>
  )
}

const PASSWORD_ERRORS = [
  { message: "Use at least 12 characters." },
  { message: "Include a number or a symbol." },
]

function ValidationDemo(p: { invalid: boolean; errorCount: "1" | "2"; description: string }) {
  const id = useId()
  const errors = PASSWORD_ERRORS.slice(0, Number(p.errorCount))
  return (
    <Field data-invalid={p.invalid || undefined} className="max-w-sm">
      <FieldLabel htmlFor={id}>Password</FieldLabel>
      <Input
        id={id}
        type="password"
        autoComplete="new-password"
        defaultValue="hunter2"
        aria-invalid={p.invalid || undefined}
        aria-describedby={[`${id}-description`, p.invalid ? `${id}-error` : null].filter(Boolean).join(" ")}
      />
      <FieldDescription id={`${id}-description`}>{p.description}</FieldDescription>
      {p.invalid && <FieldError id={`${id}-error`} errors={errors} />}
    </Field>
  )
}

function HorizontalDemo(p: {
  orientation: "horizontal" | "responsive"
  label: string
  description: string
  defaultChecked: boolean
  disabled: boolean
}) {
  const id = useId()
  return (
    <FieldGroup className="max-w-md">
      <Field orientation={p.orientation} data-disabled={p.disabled || undefined}>
        <FieldContent>
          <FieldLabel htmlFor={id}>{p.label}</FieldLabel>
          <FieldDescription id={`${id}-description`}>{p.description}</FieldDescription>
        </FieldContent>
        <Switch
          key={String(p.defaultChecked)}
          id={id}
          defaultChecked={p.defaultChecked}
          disabled={p.disabled}
          aria-describedby={`${id}-description`}
        />
      </Field>
    </FieldGroup>
  )
}

const NOTIFICATIONS = [
  { value: "mentions", label: "Mentions", checked: true },
  { value: "replies", label: "Replies to my comments", checked: true },
  { value: "digest", label: "Weekly digest", checked: false },
] as const

function FieldSetDemo(p: { legend: string; legendVariant: "legend" | "label"; description: string; disabled: boolean }) {
  const id = useId()
  return (
    <FieldSet disabled={p.disabled} className="w-full max-w-sm">
      <FieldLegend variant={p.legendVariant}>{p.legend}</FieldLegend>
      {p.description && <FieldDescription>{p.description}</FieldDescription>}
      <FieldGroup data-slot="checkbox-group">
        {NOTIFICATIONS.map((n) => (
          <Field key={n.value} orientation="horizontal" data-disabled={p.disabled || undefined}>
            <Checkbox
              id={`${id}-${n.value}`}
              name="notifications"
              value={n.value}
              defaultChecked={n.checked}
            />
            <FieldLabel htmlFor={`${id}-${n.value}`} className="font-normal">
              {n.label}
            </FieldLabel>
          </Field>
        ))}
      </FieldGroup>
    </FieldSet>
  )
}

function FormDemo(p: { orientation: "vertical" | "responsive"; separator: boolean }) {
  const id = useId()
  return (
    <form className="w-full max-w-lg" onSubmit={(e) => e.preventDefault()}>
      <FieldGroup>
        <Field orientation={p.orientation}>
          <FieldLabel htmlFor={`${id}-name`}>Full name</FieldLabel>
          <Input id={`${id}-name`} name="name" autoComplete="name" required />
        </Field>
        <Field orientation={p.orientation}>
          <FieldLabel htmlFor={`${id}-email`}>Email</FieldLabel>
          <Input id={`${id}-email`} name="email" type="email" autoComplete="email" required />
        </Field>
        <Field orientation={p.orientation}>
          <FieldContent>
            <FieldLabel htmlFor={`${id}-message`}>Message</FieldLabel>
            <FieldDescription id={`${id}-message-description`}>Optional. Up to 500 characters.</FieldDescription>
          </FieldContent>
          <Textarea id={`${id}-message`} name="message" aria-describedby={`${id}-message-description`} />
        </Field>
        {p.separator && <FieldSeparator />}
        <Field orientation="horizontal">
          <Checkbox id={`${id}-updates`} name="updates" />
          <FieldLabel htmlFor={`${id}-updates`} className="font-normal">
            Send me product updates
          </FieldLabel>
        </Field>
        <Field orientation="horizontal">
          <Button type="submit">Send message</Button>
          <Button type="reset" variant="outline">
            Reset
          </Button>
        </Field>
      </FieldGroup>
    </form>
  )
}

export const fieldDoc = defineComponent({
  slug: "field",
  name: "Field",
  description: "Lays out a form control with its label, description and error message.",
  category: "Forms",
  tags: ["form", "label", "description", "error", "validation", "fieldset", "layout"],
  importPath: "@ctrl-k/lapis",
  subpath: "field",
  imports: [
    "Field",
    "FieldContent",
    "FieldDescription",
    "FieldError",
    "FieldGroup",
    "FieldLabel",
    "FieldLegend",
    "FieldSeparator",
    "FieldSet",
  ],
  usage: [
    "Wrap every form control in a `Field`, and stack several Fields in a `FieldGroup`.",
    "Connect `FieldLabel` to the control with `htmlFor` and `id`. On a `Slider` the `id` lands on the thumb's input, so this works there too.",
    "For errors, set `data-invalid` on Field and `aria-invalid` on the control, then render `FieldError`.",
    "Use `orientation=\"horizontal\"` for switches and checkboxes, and `responsive` to switch to horizontal at wider container widths.",
    "Use `FieldSet` with `FieldLegend` to group related checkboxes or radios. `variant=\"label\"` sizes the legend like a FieldLabel.",
    "To disable a whole section, set `disabled` on its `FieldSet`. The controls inside need no `disabled` of their own, and keep their values for when it is enabled again. `data-disabled` on a Field only dims its label.",
    "In horizontal layouts, wrap the label and description in `FieldContent` so they stack beside the control.",
    "`FieldError` takes children or an `errors` array (e.g. from a form library); duplicates are dropped and several messages render as a list.",
    "FieldDescription and FieldError are not linked automatically. Give them an `id` and reference it from the control's `aria-describedby`.",
    "For real forms with validation and submit handling, use the Form (TanStack) component (`useForm` from `@ctrl-k/lapis`): its fields render these parts with labels, descriptions and errors already wired.",
  ],
  anatomy: [
    { name: "FieldGroup", description: "Stacks several Fields with consistent spacing." },
    { name: "Field", description: "`role=\"group\"` wrapper. `orientation`: `vertical` | `horizontal` | `responsive`." },
    { name: "FieldLabel", description: "Label for the control (wraps Label)." },
    { name: "FieldContent", description: "Groups the label and description beside a control in horizontal layouts." },
    { name: "FieldDescription", description: "Helper text." },
    { name: "FieldError", description: "Error message with `role=\"alert\"`. Accepts children or an `errors` array." },
    { name: "FieldSet / FieldLegend", description: "Native fieldset and legend for groups of controls. FieldLegend `variant`: `legend` | `label`." },
    { name: "FieldTitle", description: "Label-styled text for controls that can't take a `<label>`, such as a ToggleGroup (reference it with `aria-labelledby`)." },
    { name: "FieldSeparator", description: "Divider between sections of a FieldGroup, with optional centred text." },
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
              autoComplete: "email",
              placeholder: "you@example.com",
              "aria-invalid": p.invalid,
              "aria-describedby": p.invalid ? "email-error" : p.description ? "email-description" : undefined,
              disabled: p.disabled,
            }),
            p.invalid
              ? jsx("FieldError", { id: "email-error" }, "Enter a valid email address.")
              : p.description
                ? jsx("FieldDescription", { id: "email-description" }, p.description)
                : null,
          ]
        ),
    }),
    defineScenario({
      id: "validation",
      name: "Validation",
      description: "A password field listing several errors with the `errors` prop.",
      controls: [
        control.boolean("invalid", "Invalid", true, {
          description: "Sets `data-invalid` on Field and `aria-invalid` on the input, and shows FieldError.",
          propType: "boolean (data-invalid)",
        }),
        control.select("errorCount", "Errors", ["1", "2"] as const, "2", {
          description: "Demo only: how many items are passed to `FieldError errors`. One renders as text, several as a list.",
          propType: "—",
        }),
        control.text("description", "Description", "Your password must be hard to guess.", {
          description: "Content of `FieldDescription`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => <ValidationDemo {...p} />,
      code: (p) => {
        const errors = PASSWORD_ERRORS.slice(0, Number(p.errorCount))
          .map((e) => `{ message: ${JSON.stringify(e.message)} }`)
          .join(", ")
        return jsx("Field", { "data-invalid": p.invalid }, [
          jsx("FieldLabel", { htmlFor: "password" }, "Password"),
          jsx("Input", {
            id: "password",
            type: "password",
            autoComplete: "new-password",
            "aria-invalid": p.invalid,
            "aria-describedby": p.invalid ? "password-description password-error" : "password-description",
          }),
          jsx("FieldDescription", { id: "password-description" }, p.description),
          p.invalid ? jsx("FieldError", { id: "password-error", errors: expr(`[${errors}]`) }) : null,
        ])
      },
    }),
    defineScenario({
      id: "horizontal",
      name: "Horizontal",
      description: "A settings row: label and description beside a Switch.",
      controls: [
        control.select("orientation", "Orientation", ["horizontal", "responsive"] as const, "horizontal", {
          description: "`responsive` stacks vertically until the FieldGroup container is `@md` wide.",
          propType: `"vertical" | "horizontal" | "responsive"`,
        }),
        control.text("label", "Label", "Marketing emails", {
          description: "Content of `FieldLabel`.",
          propType: "ReactNode",
        }),
        control.text("description", "Description", "Receive emails about new products and features.", {
          description: "Content of `FieldDescription` inside `FieldContent`.",
          propType: "ReactNode",
        }),
        control.boolean("defaultChecked", "Checked", true, {
          description: "Demo only: initial state of the Switch.",
          propType: "—",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Sets `data-disabled` on Field and `disabled` on the Switch.",
          propType: "boolean (data-disabled)",
        }),
      ],
      render: (p) => <HorizontalDemo {...p} />,
      code: (p) =>
        jsx("FieldGroup", {}, [
          jsx("Field", { orientation: p.orientation, "data-disabled": p.disabled }, [
            jsx("FieldContent", {}, [
              jsx("FieldLabel", { htmlFor: "marketing" }, p.label),
              jsx("FieldDescription", { id: "marketing-description" }, p.description),
            ]),
            jsx("Switch", {
              id: "marketing",
              defaultChecked: p.defaultChecked,
              disabled: p.disabled,
              "aria-describedby": "marketing-description",
            }),
          ]),
        ]),
    }),
    defineScenario({
      id: "fieldset",
      name: "Fieldset",
      description: "Related checkboxes grouped under a legend.",
      controls: [
        control.text("legend", "Legend", "Notify me about", {
          description: "Content of `FieldLegend`, the accessible name of the group.",
          propType: "ReactNode",
        }),
        control.select("legendVariant", "Legend variant", ["label", "legend"] as const, "label", {
          description: "FieldLegend `variant`. `label` matches FieldLabel; `legend` is larger, for section headings.",
          propType: `"legend" | "label"`,
        }),
        control.text("description", "Description", "Choose which activity sends you an email.", {
          description: "Content of `FieldDescription`. Empty hides it.",
          propType: "ReactNode",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "`disabled` on FieldSet disables every control inside it. `data-disabled` on each Field dims its label.",
        }),
      ],
      render: (p) => <FieldSetDemo {...p} />,
      code: (p) =>
        jsx("FieldSet", { disabled: p.disabled }, [
          jsx("FieldLegend", { variant: nd(p.legendVariant, "legend") }, p.legend),
          p.description ? jsx("FieldDescription", {}, p.description) : null,
          jsx(
            "FieldGroup",
            { "data-slot": "checkbox-group" },
            NOTIFICATIONS.map((n) =>
              jsx("Field", { orientation: "horizontal", "data-disabled": p.disabled }, [
                jsx("Checkbox", {
                  id: n.value,
                  name: "notifications",
                  value: n.value,
                  defaultChecked: n.checked,
                }),
                jsx("FieldLabel", { htmlFor: n.value, className: "font-normal" }, n.label),
              ])
            )
          ),
        ]),
    }),
    defineScenario({
      id: "form",
      name: "Form",
      description: "A complete contact form built from a FieldGroup of Fields.",
      controls: [
        control.select("orientation", "Orientation", ["vertical", "responsive"] as const, "vertical", {
          description: "Orientation of the text fields. `responsive` puts labels beside inputs in wide containers.",
          propType: `"vertical" | "horizontal" | "responsive"`,
        }),
        control.boolean("separator", "Separator", true, {
          description: "Demo only: shows a FieldSeparator before the checkbox.",
          propType: "—",
        }),
      ],
      render: (p) => <FormDemo {...p} />,
      code: (p) => {
        const o = nd<string>(p.orientation, "vertical")
        return jsx("form", {}, [
          jsx("FieldGroup", {}, [
            jsx("Field", { orientation: o }, [
              jsx("FieldLabel", { htmlFor: "name" }, "Full name"),
              jsx("Input", { id: "name", name: "name", autoComplete: "name", required: true }),
            ]),
            jsx("Field", { orientation: o }, [
              jsx("FieldLabel", { htmlFor: "email" }, "Email"),
              jsx("Input", { id: "email", name: "email", type: "email", autoComplete: "email", required: true }),
            ]),
            jsx("Field", { orientation: o }, [
              jsx("FieldContent", {}, [
                jsx("FieldLabel", { htmlFor: "message" }, "Message"),
                jsx("FieldDescription", { id: "message-description" }, "Optional. Up to 500 characters."),
              ]),
              jsx("Textarea", { id: "message", name: "message", "aria-describedby": "message-description" }),
            ]),
            p.separator ? "<FieldSeparator />" : null,
            jsx("Field", { orientation: "horizontal" }, [
              jsx("Checkbox", { id: "updates", name: "updates" }),
              jsx("FieldLabel", { htmlFor: "updates", className: "font-normal" }, "Send me product updates"),
            ]),
            jsx("Field", { orientation: "horizontal" }, [
              jsx("Button", { type: "submit" }, "Send message"),
              jsx("Button", { type: "reset", variant: "outline" }, "Reset"),
            ]),
          ]),
        ])
      },
    }),
  ],
  a11y: {
    keyboard: [{ key: "Tab", action: "Moves focus to the control. Clicking the label also focuses it." }],
    aria: [
      "Field renders `role=\"group\"`.",
      "FieldLabel is a native `<label>`; `htmlFor` gives the control its accessible name.",
      "FieldError has `role=\"alert\"`, so the message is announced when it appears.",
      "FieldSet renders a native `<fieldset>` and FieldLegend a `<legend>`, so the group name is announced on entering it.",
      "`disabled` on FieldSet disables every control inside, as if each had its own `disabled`: they leave the tab order, are announced as unavailable and aren't submitted. `disabled={false}` on a control or a nested FieldSet doesn't undo it.",
      "As in HTML, a disabled FieldSet spares the controls in its FieldLegend, plain links, and what opens in a popup, such as a Dialog. A native button is out of reach even with `focusableWhenDisabled`. A popup trigger that is neither a `<button>` nor a Button needs its own `disabled`.",
      "FieldTitle is a styled `<div>`, not a label: reference it with `aria-labelledby` from controls such as ToggleGroup or Slider.",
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
