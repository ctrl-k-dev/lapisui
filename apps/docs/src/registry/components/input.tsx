import { useId } from "react"

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@ctrl-k/lapis-react/components/field"
import { Input } from "@ctrl-k/lapis-react/components/input"

import { control, defineComponent, defineScenario, jsx, nd } from "../define"

const TYPES = ["text", "email", "password", "number", "search", "tel", "url"] as const

/** WCAG 1.3.5: the input purpose for the types that hold the user's own details. */
const AUTOCOMPLETE: Partial<Record<(typeof TYPES)[number], string>> = {
  email: "email",
  tel: "tel",
  password: "current-password",
}

const disabled = control.boolean("disabled", "Disabled", false, {
  description: "Prevents editing and removes the input from the tab order.",
})

function LabelledInput(p: {
  label: string
  description: string
  placeholder: string
  disabled: boolean
  required: boolean
}) {
  const id = useId()
  return (
    <Field data-disabled={p.disabled || undefined} className="w-full max-w-sm">
      <FieldLabel htmlFor={id}>{p.label}</FieldLabel>
      <Input
        id={id}
        autoComplete="username"
        placeholder={p.placeholder}
        disabled={p.disabled}
        required={p.required}
        aria-describedby={p.description ? `${id}-description` : undefined}
      />
      {p.description && <FieldDescription id={`${id}-description`}>{p.description}</FieldDescription>}
    </Field>
  )
}

function InvalidInput(p: { invalid: boolean; value: string; error: string }) {
  const id = useId()
  return (
    <Field data-invalid={p.invalid || undefined} className="w-full max-w-sm">
      <FieldLabel htmlFor={id}>Email</FieldLabel>
      <Input
        key={p.value}
        id={id}
        type="email"
        autoComplete="email"
        defaultValue={p.value}
        aria-invalid={p.invalid || undefined}
        aria-describedby={p.invalid ? `${id}-error` : undefined}
      />
      {p.invalid && <FieldError id={`${id}-error`}>{p.error}</FieldError>}
    </Field>
  )
}

function FileInput(p: { multiple: boolean; accept: string; disabled: boolean }) {
  const id = useId()
  return (
    <Field data-disabled={p.disabled || undefined} className="w-full max-w-sm">
      <FieldLabel htmlFor={id}>Attachment</FieldLabel>
      <Input id={id} type="file" multiple={p.multiple} accept={p.accept || undefined} disabled={p.disabled} />
      <FieldDescription>PNG or JPG, up to 5 MB.</FieldDescription>
    </Field>
  )
}

export const inputDoc = defineComponent({
  slug: "input",
  name: "Input",
  description: "A single-line text field for short free-form values such as names, emails or numbers.",
  category: "Forms",
  tags: ["text field", "textbox", "form", "email", "password", "file upload", "search"],
  importPath: "@ctrl-k/lapis",
  subpath: "input",
  imports: ["Input"],
  usage: [
    "Always give the input a visible label with `Field` + `FieldLabel`. Placeholders are hints, not labels; they disappear once the user types.",
    "Pick the most specific `type` (`email`, `tel`, `url`, `number`) so mobile keyboards and autofill work. Add `autoComplete` for personal data.",
    "Show errors with `data-invalid` on the `Field` and `aria-invalid` on the input, plus a `FieldError` that explains how to fix it.",
    "Disable with `data-disabled` on the `Field` and `disabled` on the input so the label dims too.",
    "For icons, prefixes or inline buttons, use `InputGroup` with `InputGroupInput` rather than positioning things over an `Input`.",
    "Use `Textarea` for multi-line text and `Select` or `Combobox` when the value comes from a known list.",
  ],
  anatomy: [
    { name: "Input", description: "Native `<input>` (via Base UI Input) with border, focus ring and invalid styles." },
    { name: "Field (composition)", description: "Wrapper that stacks label, input, description and error and propagates invalid/disabled styling." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Input",
      description: "A bare input. Without a visible label it needs an `aria-label`.",
      controls: [
        control.select("type", "Type", TYPES, "email", {
          description: "Native input type. Affects validation, keyboard and autofill.",
          propType: "HTMLInputTypeAttribute",
        }),
        control.text("placeholder", "Placeholder", "Email", {
          description: "Hint shown while the input is empty. Not a substitute for a label.",
          propType: "string",
        }),
        control.text("ariaLabel", "aria-label", "Email", {
          description: "Accessible name, required when there is no visible label.",
          propType: "string",
        }),
        disabled,
      ],
      render: (p) => (
        <Input
          type={p.type}
          autoComplete={AUTOCOMPLETE[p.type]}
          placeholder={p.placeholder}
          aria-label={p.ariaLabel}
          disabled={p.disabled}
          className="w-full max-w-sm"
        />
      ),
      code: (p) =>
        jsx("Input", {
          type: nd(p.type, "text"),
          autoComplete: AUTOCOMPLETE[p.type],
          placeholder: p.placeholder || undefined,
          "aria-label": p.ariaLabel || undefined,
          disabled: p.disabled,
        }),
    }),
    defineScenario({
      id: "with-label-and-description",
      name: "With label and description",
      description: "Composed with `Field`, `FieldLabel` and `FieldDescription`.",
      controls: [
        control.text("label", "Label", "Username", {
          description: "Content of `FieldLabel`.",
          propType: "ReactNode",
        }),
        control.text("description", "Description", "This is your public display name.", {
          description: "Content of `FieldDescription`. Empty hides it.",
          propType: "ReactNode",
        }),
        control.text("placeholder", "Placeholder", "shadcn", {
          description: "Hint shown while the input is empty.",
          propType: "string",
        }),
        control.boolean("required", "Required", false, {
          description: "Marks the input as required for native form validation.",
        }),
        disabled,
      ],
      render: (p) => <LabelledInput {...p} />,
      code: (p) =>
        jsx("Field", { "data-disabled": p.disabled }, [
          jsx("FieldLabel", { htmlFor: "username" }, p.label),
          jsx("Input", {
            id: "username",
            autoComplete: "username",
            placeholder: p.placeholder || undefined,
            required: p.required,
            disabled: p.disabled,
            "aria-describedby": p.description ? "username-description" : undefined,
          }),
          p.description ? jsx("FieldDescription", { id: "username-description" }, p.description) : null,
        ]),
    }),
    defineScenario({
      id: "invalid",
      name: "Invalid",
      description: "`data-invalid` on the Field styles the label; `aria-invalid` on the input styles the border and is announced.",
      controls: [
        control.boolean("invalid", "Invalid", true, {
          description: "Sets `data-invalid` on Field and `aria-invalid` on Input.",
          propType: "boolean",
        }),
        control.text("value", "Value", "kevin@", {
          description: "Initial value (`defaultValue`).",
          propType: "string",
        }),
        control.text("error", "Error", "Enter a valid email address, like name@example.com.", {
          description: "Content of `FieldError`, rendered with `role=\"alert\"`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => <InvalidInput {...p} />,
      code: (p) =>
        jsx("Field", { "data-invalid": p.invalid }, [
          `<FieldLabel htmlFor="email">Email</FieldLabel>`,
          jsx("Input", {
            id: "email",
            type: "email",
            autoComplete: "email",
            defaultValue: p.value,
            "aria-invalid": p.invalid,
            "aria-describedby": p.invalid ? "email-error" : undefined,
          }),
          p.invalid ? jsx("FieldError", { id: "email-error" }, p.error) : null,
        ]),
    }),
    defineScenario({
      id: "file",
      name: "File",
      description: "`type=\"file\"` with the native file button restyled to match.",
      controls: [
        control.boolean("multiple", "Multiple", false, {
          description: "Allows selecting more than one file.",
        }),
        control.text("accept", "Accept", "image/png,image/jpeg", {
          description: "Comma-separated MIME types or extensions the picker offers.",
          propType: "string",
        }),
        disabled,
      ],
      render: (p) => <FileInput {...p} />,
      code: (p) =>
        jsx("Field", { "data-disabled": p.disabled }, [
          `<FieldLabel htmlFor="attachment">Attachment</FieldLabel>`,
          jsx("Input", {
            id: "attachment",
            type: "file",
            multiple: p.multiple,
            accept: p.accept || undefined,
            disabled: p.disabled,
          }),
          "<FieldDescription>PNG or JPG, up to 5 MB.</FieldDescription>",
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus into and out of the input." },
      { key: "Arrow Up / Arrow Down", action: "Steps the value for `type=\"number\"`." },
      { key: "Enter", action: "Submits the enclosing form (native behaviour)." },
      { key: "Space / Enter", action: "Opens the file picker for `type=\"file\"`." },
    ],
    aria: [
      "Renders a native `<input>`, so the `textbox` (or `spinbutton`, `searchbox`) role comes from the `type`.",
      "`FieldLabel` is a `<label htmlFor>`; clicking it focuses the input and provides the accessible name.",
      "`aria-invalid=\"true\"` marks the value as invalid. Point `aria-describedby` at the `FieldError` and `FieldDescription` so they are read with the input.",
      "`FieldError` renders with `role=\"alert\"`, so the message is announced when it appears.",
      "`Field` renders `role=\"group\"`, grouping the label, control and help text.",
    ],
    notes: [
      "WCAG 3.3.2 Labels or Instructions: every input needs a visible label; use `aria-label` only where the purpose is obvious from context (e.g. a search field next to a search button).",
      "WCAG 3.3.1 Error Identification: describe the error in text next to the field. The red border alone isn't enough.",
      "WCAG 1.4.11 Non-text Contrast: the `--input` border and the focus ring must reach 3:1 against the background. Check this when theming.",
      "WCAG 1.3.5 Identify Input Purpose: set `autoComplete` (`email`, `name`, `tel`, `current-password`…) on fields that collect user data.",
      "WCAG 1.4.3 Contrast: placeholder text uses `muted-foreground`. Don't put essential instructions in the placeholder.",
      "Text is 16px on mobile (`text-base`) to stop iOS zooming on focus, and 14px from `md` up.",
    ],
  },
})
