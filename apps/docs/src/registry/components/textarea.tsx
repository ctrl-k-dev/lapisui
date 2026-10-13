import { useId } from "react"

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@ctrl-k/lapis-react/components/field"
import { Textarea } from "@ctrl-k/lapis-react/components/textarea"

import { control, defineComponent, defineScenario, jsx } from "../define"

function FieldTextarea(p: {
  label: string
  description: string
  placeholder: string
  rows: number
  maxLength: number
}) {
  const id = useId()
  return (
    <Field className="w-full max-w-sm">
      <FieldLabel htmlFor={id}>{p.label}</FieldLabel>
      <Textarea
        id={id}
        placeholder={p.placeholder}
        rows={p.rows}
        maxLength={p.maxLength > 0 ? p.maxLength : undefined}
        aria-describedby={p.description ? `${id}-description` : undefined}
      />
      {p.description && <FieldDescription id={`${id}-description`}>{p.description}</FieldDescription>}
    </Field>
  )
}

function InvalidTextarea(p: { invalid: boolean; value: string; error: string }) {
  const id = useId()
  return (
    <Field data-invalid={p.invalid || undefined} className="w-full max-w-sm">
      <FieldLabel htmlFor={id}>Bio</FieldLabel>
      <Textarea
        key={p.value}
        id={id}
        defaultValue={p.value}
        aria-invalid={p.invalid || undefined}
        aria-describedby={p.invalid ? `${id}-error` : undefined}
      />
      {p.invalid && <FieldError id={`${id}-error`}>{p.error}</FieldError>}
    </Field>
  )
}

function DisabledTextarea(p: { disabled: boolean; readOnly: boolean }) {
  const id = useId()
  return (
    <Field data-disabled={p.disabled || undefined} className="w-full max-w-sm">
      <FieldLabel htmlFor={id}>Internal notes</FieldLabel>
      <Textarea
        id={id}
        defaultValue="Customer asked for an invoice copy. Sent on request."
        disabled={p.disabled}
        readOnly={p.readOnly}
      />
      <FieldDescription>Only admins can edit notes.</FieldDescription>
    </Field>
  )
}

export const textareaDoc = defineComponent({
  slug: "textarea",
  name: "Textarea",
  description: "A multi-line text field that grows with its content.",
  category: "Forms",
  tags: ["text area", "multiline", "comment", "message", "notes", "form"],
  importPath: "@ctrl-k/lapis-react/components/textarea",
  imports: ["Textarea"],
  usage: [
    "Use for free-form text that may span several lines: comments, descriptions, messages. Use `Input` for single-line values.",
    "The textarea auto-grows (`field-sizing: content`) from a 64px minimum. Set `rows` for a taller starting height, or `max-h-*` with `overflow-y-auto` to cap it.",
    "Label it with `Field` + `FieldLabel`, and put length limits or formatting hints in `FieldDescription` before the user types.",
    "Show errors with `data-invalid` on the `Field`, `aria-invalid` on the textarea and a `FieldError` with the fix.",
    "Prefer `readOnly` over `disabled` when users need to read or copy the content; disabled text is dimmed and not focusable.",
    "For send buttons or counters attached to the box, use `InputGroup` with `InputGroupTextarea`.",
  ],
  anatomy: [
    { name: "Textarea", description: "Native `<textarea>` with border, focus ring, invalid styles and content-based sizing." },
    { name: "Field (composition)", description: "Wrapper that stacks label, textarea, description and error." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Textarea",
      description: "A bare textarea. Without a visible label it needs an `aria-label`.",
      controls: [
        control.text("placeholder", "Placeholder", "Type your message here.", {
          description: "Hint shown while the textarea is empty.",
          propType: "string",
        }),
        control.text("ariaLabel", "aria-label", "Message", {
          description: "Accessible name, required when there is no visible label.",
          propType: "string",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Prevents editing and removes the textarea from the tab order.",
        }),
      ],
      render: (p) => (
        <Textarea
          placeholder={p.placeholder}
          aria-label={p.ariaLabel}
          disabled={p.disabled}
          className="w-full max-w-sm"
        />
      ),
      code: (p) =>
        jsx("Textarea", {
          placeholder: p.placeholder || undefined,
          "aria-label": p.ariaLabel || undefined,
          disabled: p.disabled,
        }),
    }),
    defineScenario({
      id: "with-field",
      name: "With field",
      description: "Labelled with `FieldLabel` and described with `FieldDescription`.",
      controls: [
        control.text("label", "Label", "Feedback", {
          description: "Content of `FieldLabel`.",
          propType: "ReactNode",
        }),
        control.text("description", "Description", "Max 500 characters. Don't include personal data.", {
          description: "Content of `FieldDescription`. Empty hides it.",
          propType: "ReactNode",
        }),
        control.text("placeholder", "Placeholder", "Tell us what you think…", {
          description: "Hint shown while the textarea is empty.",
          propType: "string",
        }),
        control.number("rows", "Rows", 3, {
          min: 1,
          max: 12,
          description: "Starting height in lines. The textarea still grows with content.",
        }),
        control.number("maxLength", "Max length", 500, {
          min: 0,
          description: "Maximum number of characters. `0` removes the limit in this demo.",
        }),
      ],
      render: (p) => <FieldTextarea {...p} />,
      code: (p) =>
        jsx("Field", {}, [
          jsx("FieldLabel", { htmlFor: "feedback" }, p.label),
          jsx("Textarea", {
            id: "feedback",
            placeholder: p.placeholder || undefined,
            rows: p.rows,
            maxLength: p.maxLength > 0 ? p.maxLength : undefined,
            "aria-describedby": p.description ? "feedback-description" : undefined,
          }),
          p.description ? jsx("FieldDescription", { id: "feedback-description" }, p.description) : null,
        ]),
    }),
    defineScenario({
      id: "invalid",
      name: "Invalid",
      description: "`data-invalid` on the Field and `aria-invalid` on the textarea, with a FieldError.",
      controls: [
        control.boolean("invalid", "Invalid", true, {
          description: "Sets `data-invalid` on Field and `aria-invalid` on Textarea.",
          propType: "boolean",
        }),
        control.text("value", "Value", "Hi", {
          description: "Initial value (`defaultValue`).",
          propType: "string",
        }),
        control.text("error", "Error", "Bio must be at least 10 characters.", {
          description: "Content of `FieldError`, rendered with `role=\"alert\"`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => <InvalidTextarea {...p} />,
      code: (p) =>
        jsx("Field", { "data-invalid": p.invalid }, [
          `<FieldLabel htmlFor="bio">Bio</FieldLabel>`,
          jsx("Textarea", {
            id: "bio",
            defaultValue: p.value,
            "aria-invalid": p.invalid,
            "aria-describedby": p.invalid ? "bio-error" : undefined,
          }),
          p.invalid ? jsx("FieldError", { id: "bio-error" }, p.error) : null,
        ]),
    }),
    defineScenario({
      id: "disabled",
      name: "Disabled and read-only",
      description: "`disabled` dims the field and blocks focus; `readOnly` keeps it focusable and copyable.",
      controls: [
        control.boolean("disabled", "Disabled", true, {
          description: "Sets `data-disabled` on Field and `disabled` on Textarea.",
        }),
        control.boolean("readOnly", "Read-only", false, {
          description: "Value can be focused and selected but not edited.",
        }),
      ],
      render: (p) => <DisabledTextarea {...p} />,
      code: (p) =>
        jsx("Field", { "data-disabled": p.disabled }, [
          `<FieldLabel htmlFor="notes">Internal notes</FieldLabel>`,
          jsx("Textarea", {
            id: "notes",
            defaultValue: "Customer asked for an invoice copy. Sent on request.",
            disabled: p.disabled,
            readOnly: p.readOnly,
          }),
          "<FieldDescription>Only admins can edit notes.</FieldDescription>",
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus into and out of the textarea. Tab does not insert a tab character." },
      { key: "Enter", action: "Inserts a new line. It does not submit the form." },
      { key: "Mod + Enter", action: "Not built in. If you add it as a submit shortcut, document it in the description." },
    ],
    aria: [
      "Renders a native `<textarea>` with the implicit `textbox` role and `aria-multiline=\"true\"`.",
      "`FieldLabel` is a `<label htmlFor>` and gives the textarea its accessible name.",
      "Link `FieldDescription` and `FieldError` with `aria-describedby` so hints and errors are read on focus.",
      "`aria-invalid` marks the value as invalid; `FieldError` uses `role=\"alert\"` to announce the message when it appears.",
    ],
    notes: [
      "WCAG 3.3.2 Labels or Instructions: state limits (length, format) in the description up front, not only after a failed submit.",
      "WCAG 3.3.1 Error Identification: errors need text, not just the red border from `aria-invalid`.",
      "WCAG 1.4.11 Non-text Contrast: the border and focus ring must stay at 3:1 against the surface in both themes.",
      "WCAG 1.4.4 Resize Text: auto-growing height keeps text visible at 200% zoom. Don't set a fixed height that hides content.",
      "WCAG 4.1.3 Status Messages: if you add a live character counter, announce it politely (`aria-live=\"polite\"`) and only near the limit, so it doesn't interrupt typing.",
    ],
  },
})
