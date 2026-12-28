import { useId, useState } from "react"

import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
import {
  AiPrefill,
  AiPrefillField,
  type AiConfidence,
  type AiPrefillState,
} from "@ctrl-k/lapis-react/components/ai-prefill-field"
import { Field, FieldLabel } from "@ctrl-k/lapis-react/components/field"
import { useForm } from "@ctrl-k/lapis-react/components/form"
import { Input } from "@ctrl-k/lapis-react/components/input"

import { control, defineComponent, defineScenario, indent, jsx } from "../define"

const CONFIDENCE_OPTIONS = ["none", "high", "medium", "low"] as const
type ConfidenceOption = (typeof CONFIDENCE_OPTIONS)[number]

const confidenceOf = (c: ConfidenceOption): AiConfidence | undefined => (c === "none" ? undefined : c)

const EXPLAINER = "Filled in from the invoice you uploaded. Check it before you continue."

/** Success message after a demo submit, in a polite live region. */
function Submitted({ message }: { message: string | null }) {
  return (
    <div aria-live="polite" className="empty:sr-only">
      {message && (
        <Alert>
          <AlertTitle>Saved</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* default: bound to a TanStack form                                   */
/* ------------------------------------------------------------------ */

interface FormDemoProps {
  confidence: ConfidenceOption
  guidance: string
}

function FormDemo({ confidence, guidance }: FormDemoProps) {
  const [result, setResult] = useState<string | null>(null)
  const form = useForm({
    defaultValues: { company: "Acme Ltd", vat: "GB123456789" },
    onSubmit: ({ value }) => setResult(`${value.company}, VAT ${value.vat}.`),
  })
  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <form.AppForm>
        <form.Form aria-label="Supplier details">
          <form.AppField
            name="company"
            children={(field) => (
              <AiPrefillField
                label="Company name"
                aiValue="Acme Ltd"
                confidence={confidenceOf(confidence)}
                guidance={guidance || undefined}
                explainer={EXPLAINER}
              >
                <field.TextField label="Company name" autoComplete="organization" />
              </AiPrefillField>
            )}
          />
          <form.AppField
            name="vat"
            children={(field) => (
              <AiPrefillField label="VAT number" aiValue="GB123456789" confidence="high" explainer={EXPLAINER}>
                <field.TextField label="VAT number" />
              </AiPrefillField>
            )}
          />
          <Field orientation="horizontal">
            <form.SubmitButton>Save supplier</form.SubmitButton>
          </Field>
        </form.Form>
      </form.AppForm>
      <Submitted message={result} />
    </div>
  )
}

function formCode({ confidence, guidance }: FormDemoProps) {
  const company = jsx(
    "AiPrefillField",
    {
      label: "Company name",
      aiValue: "Acme Ltd",
      confidence: confidenceOf(confidence),
      guidance: guidance || undefined,
      explainer: EXPLAINER,
    },
    `<field.TextField label="Company name" autoComplete="organization" />`
  )
  return `import { AiPrefillField, Field, useForm } from "@ctrl-k/lapis"

export function SupplierForm({ extracted }: { extracted: { company: string; vat: string } }) {
  const form = useForm({
    // Start from the AI values; each field is "edited" once it differs from its aiValue.
    defaultValues: { company: extracted.company, vat: extracted.vat },
    onSubmit: ({ value }) => saveSupplier(value),
  })

  return (
    <form.AppForm>
      <form.Form aria-label="Supplier details">
        <form.AppField
          name="company"
          children={(field) => (
${indent(company.replace('aiValue="Acme Ltd"', "aiValue={extracted.company}"), 6)}
          )}
        />
        <form.AppField
          name="vat"
          children={(field) => (
            <AiPrefillField label="VAT number" aiValue={extracted.vat} confidence="high" explainer="${EXPLAINER}">
              <field.TextField label="VAT number" />
            </AiPrefillField>
          )}
        />
        <Field orientation="horizontal">
          <form.SubmitButton>Save supplier</form.SubmitButton>
        </Field>
      </form.Form>
    </form.AppForm>
  )
}`
}

/* ------------------------------------------------------------------ */
/* presentational                                                      */
/* ------------------------------------------------------------------ */

const AI_DATE = "2026-03-14"

interface PresentationalProps {
  state: AiPrefillState
  confidence: ConfidenceOption
  guidance: string
  explainer: boolean
}

function PresentationalDemo({ state: initialState, confidence, guidance, explainer }: PresentationalProps) {
  const id = useId()
  const [state, setState] = useState<AiPrefillState>(initialState)
  const [value, setValue] = useState(initialState === "edited" ? "2026-03-15" : AI_DATE)
  return (
    <div className="flex w-full max-w-md flex-col">
      <AiPrefill
        label="Invoice date"
        state={state}
        confidence={confidenceOf(confidence)}
        guidance={guidance || undefined}
        explainer={explainer ? EXPLAINER : undefined}
        onVerify={() => setState("verified")}
        onRevert={() => {
          setValue(AI_DATE)
          setState("suggested")
        }}
      >
        <Field>
          <FieldLabel htmlFor={id}>Invoice date</FieldLabel>
          <Input
            id={id}
            type="date"
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              setState(event.target.value === AI_DATE ? "suggested" : "edited")
            }}
          />
        </Field>
      </AiPrefill>
    </div>
  )
}

function presentationalCode({ state, confidence, guidance, explainer }: PresentationalProps) {
  return `const [state, setState] = useState<AiPrefillState>(${JSON.stringify(state)})
const [value, setValue] = useState(aiDate)

return (
${indent(
  jsx(
    "AiPrefill",
    {
      label: "Invoice date",
      state: { __expr: "state" },
      confidence: confidenceOf(confidence),
      guidance: guidance || undefined,
      explainer: explainer ? EXPLAINER : undefined,
      onVerify: { __expr: `() => setState("verified")` },
      onRevert: { __expr: `() => {\n  setValue(aiDate)\n  setState("suggested")\n}` },
    },
    `<Field>
  <FieldLabel htmlFor="invoice-date">Invoice date</FieldLabel>
  <Input
    id="invoice-date"
    type="date"
    value={value}
    onChange={(event) => {
      setValue(event.target.value)
      setState(event.target.value === aiDate ? "suggested" : "edited")
    }}
  />
</Field>`
  )
)}
)`
}

/* ------------------------------------------------------------------ */
/* verified-select                                                     */
/* ------------------------------------------------------------------ */

const CATEGORIES = [
  { value: "software", label: "Software" },
  { value: "travel", label: "Travel" },
  { value: "equipment", label: "Equipment" },
  { value: "services", label: "Professional services" },
] as const

interface SelectDemoProps {
  defaultVerified: boolean
  confidence: ConfidenceOption
}

function SelectDemo({ defaultVerified, confidence }: SelectDemoProps) {
  const [verified, setVerified] = useState(defaultVerified)
  const form = useForm({ defaultValues: { category: "software" } })
  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <form.AppForm>
        <form.Form aria-label="Expense category">
          <form.AppField
            name="category"
            children={(field) => (
              <AiPrefillField
                label="Category"
                aiValue="software"
                verified={verified}
                onVerifiedChange={setVerified}
                confidence={confidenceOf(confidence)}
                guidance="Chosen from the line items. Change it if this was a one-off purchase."
                explainer={EXPLAINER}
              >
                <field.SelectField label="Category" options={CATEGORIES} />
              </AiPrefillField>
            )}
          />
        </form.Form>
      </form.AppForm>
      <p className="text-sm text-muted-foreground">
        Review status: {verified ? "checked by you" : "not yet checked"}
      </p>
    </div>
  )
}

function selectCode({ defaultVerified, confidence }: SelectDemoProps) {
  const field = jsx(
    "AiPrefillField",
    {
      label: "Category",
      aiValue: "software",
      verified: { __expr: "verified" },
      onVerifiedChange: { __expr: "setVerified" },
      confidence: confidenceOf(confidence),
      guidance: "Chosen from the line items. Change it if this was a one-off purchase.",
      explainer: EXPLAINER,
    },
    `<field.SelectField label="Category" options={CATEGORIES} />`
  )
  return `// Keep "verified" with the form so the review step can flag unchecked AI values.
const [verified, setVerified] = useState(${defaultVerified})
const form = useForm({ defaultValues: { category: "software" } })

return (
  <form.AppForm>
    <form.Form aria-label="Expense category">
      <form.AppField
        name="category"
        children={(field) => (
${indent(field, 5)}
        )}
      />
    </form.Form>
  </form.AppForm>
)`
}

/* ------------------------------------------------------------------ */
/* Doc                                                                 */
/* ------------------------------------------------------------------ */

const confidenceControl = (defaultValue: ConfidenceOption) =>
  control.select("confidence", "Confidence", CONFIDENCE_OPTIONS, defaultValue, {
    description: "Categorical confidence shown as text plus an icon. `none` omits it.",
    propType: `"high" | "medium" | "low"`,
  })

export const aiPrefillFieldDoc = defineComponent({
  slug: "ai-prefill-field",
  name: "AI prefill field",
  description: "Marks a form value the AI filled in, asks the user to check it, and lets them revert an edit.",
  category: "AI",
  tags: ["ai", "prefill", "form", "suggestion", "verify", "revert", "confidence", "tanstack", "extraction"],
  importPath: "@ctrl-k/lapis",
  subpath: "ai-prefill-field",
  imports: ["AiPrefill", "AiPrefillField"],
  usage: [
    "Wrap any Lapis field whose value came from AI (extraction, autofill, classification). It adds the AI label, a 2px gradient edge and `data-ai-generated`.",
    "In a TanStack form use `AiPrefillField` inside `form.AppField`, around the bound field component. Pass the suggestion as `aiValue`; the state is derived: `edited` whenever the field value differs, otherwise `verified` or `suggested`.",
    "Start the form with the AI values as `defaultValues`, so each field begins as `suggested`. Pass `isEqual` for non-primitive values.",
    "Keep `verified` in your own state (`verified` / `onVerifiedChange`) when a review step needs to flag AI values nobody has checked. `defaultVerified` is the uncontrolled version.",
    "Use `AiPrefill` directly for other state libraries: you supply `state`, `onVerify` and `onRevert`.",
    "Give a `confidence` only when it changes what people should do, and pair low confidence with `guidance` that says what to check (\"Check the spelling against the invoice\"). Never show percentages.",
    "`label` must match the field's visible label: it names the Confirm and Revert buttons.",
    "Revert sets the field back to `aiValue` and clears `verified`. Users can always override the AI and always get its value back.",
  ],
  anatomy: [
    { name: "AiPrefill", description: "Wrapper with `data-state`, `data-ai-generated` and a 2px start edge (gradient while AI-valued, plain border once edited)." },
    { name: "Field (children)", description: "Any Lapis field: TextField, SelectField, an `Input` in a `Field`…" },
    { name: "Meta row", description: "`AiLabel` (\"Suggested by AI\" / \"Suggested by AI, checked\"), the confidence text and icon, and Confirm. When edited: \"Edited by you\" and Revert." },
    { name: "Guidance", description: "What to check. Shown only while `suggested`." },
    { name: "AiPrefillField", description: "`AiPrefill` bound to the TanStack field in context; derives `state` from `aiValue`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "In a form",
      description: "Two AI-filled fields in a TanStack form. Edit the company name to see \"Edited by you\" and Revert; Confirm marks it checked.",
      controls: [
        confidenceControl("medium"),
        control.text("guidance", "Guidance", "Taken from the uploaded invoice. Check the spelling.", {
          description: "What to check, shown while the value is `suggested`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => <FormDemo {...p} />,
      code: (p) => formCode(p),
    }),
    defineScenario({
      id: "presentational",
      name: "Presentational",
      description: "`AiPrefill` with state you own, around a date `Input`. The controls set the starting state.",
      controls: [
        control.select("state", "State", ["suggested", "verified", "edited"] as const, "suggested", {
          description: "`suggested`: AI value, unchecked. `verified`: AI value, confirmed. `edited`: changed by the user.",
          propType: `"suggested" | "verified" | "edited"`,
        }),
        confidenceControl("low"),
        control.text("guidance", "Guidance", "The scan was blurry here. Compare it with the invoice.", {
          description: "What to check, shown while `suggested`.",
          propType: "ReactNode",
        }),
        control.boolean("explainer", "Explainer", true, {
          description: "Makes the AI label a button that opens an explanation popover.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => <PresentationalDemo key={p.state} {...p} />,
      code: (p) => presentationalCode(p),
    }),
    defineScenario({
      id: "verified-select",
      name: "Verified select",
      description: "A SelectField with a controlled `verified` flag, as a review step would keep it.",
      controls: [
        control.boolean("defaultVerified", "Verified", false, {
          description: "Starting value of the controlled `verified` flag.",
        }),
        confidenceControl("high"),
      ],
      render: (p) => <SelectDemo key={String(p.defaultVerified)} {...p} />,
      code: (p) => selectCode(p),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves from the field to the AI label (when it has an explainer), then to Confirm or Revert." },
      { key: "Enter / Space", action: "On the AI label: opens the explainer popover. On Confirm: marks the value checked. On Revert: restores the AI value." },
      { key: "Escape", action: "Closes the explainer popover and returns focus to the AI label." },
    ],
    aria: [
      "Revert is named \"Revert <label> to AI suggestion\" and Confirm \"Confirm <label>\", so each is unique and says which field it acts on.",
      "The AI origin is text (\"Suggested by AI\", \"Suggested by AI, checked\", \"Edited by you\"), not just the gradient edge.",
      "Confidence is text plus an icon (\"Low confidence\" with an alert icon); the icon is `aria-hidden`. Colour is never the only signal.",
      "With `explainer`, the AI label is a button named \"<label>, show explanation\" that opens a Popover on click or Enter, not on hover.",
      "The wrapper sets `data-ai-generated` while the value came from AI, for styling, analytics and review steps.",
      "State changes are announced in a `role=\"status\"` region (\"Suggested by AI, checked\", \"Edited by you\"). The starting state is not.",
      "Buttons are `type=\"button\"`, so they never submit the surrounding form.",
    ],
    notes: [
      "WCAG 1.4.1 Use of Color: state and confidence are written out; the gradient edge only supports them.",
      "WCAG 2.4.6 Headings and Labels / 4.1.2 Name, Role, Value: the field name is part of every button's accessible name.",
      "WCAG 3.3.4 Error Prevention: AI values are marked for review, and the original suggestion can always be restored.",
      "Windows High Contrast / forced colors: the 2px gradient edge falls back to `CanvasText`.",
      "WCAG 2.4.3 Focus Order: Confirm and Revert disappear when pressed, so focus moves to the meta row they were in; the next Tab continues from there. Typing in the field never moves focus.",
      "WCAG 4.1.3 Status Messages: confirming, editing and reverting are announced.",
    ],
  },
})
