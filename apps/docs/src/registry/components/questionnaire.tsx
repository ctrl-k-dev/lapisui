import { useState } from "react"

import { AiLabel } from "@ctrl-k/lapis-react/components/ai-label"
import { AiNotice } from "@ctrl-k/lapis-react/components/ai-notice"
import { AiPrefillField } from "@ctrl-k/lapis-react/components/ai-prefill-field"
import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
import { useForm } from "@ctrl-k/lapis-react/components/form"
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@ctrl-k/lapis-react/components/questionnaire"
import { QuestionnaireForm, type QuestionnaireStep } from "@ctrl-k/lapis-react/components/questionnaire-form"

import { control, defineComponent, defineScenario } from "../define"

/* ------------------------------------------------------------------ */
/* QuestionnaireForm demo: support request intake                      */
/* ------------------------------------------------------------------ */

interface Intake {
  topic: string
  invoice: string
  product: string
  summary: string
  contact: string
  phone: string
}

const EMPTY: Intake = { topic: "", invoice: "", product: "", summary: "", contact: "", phone: "" }

/** What the AI extracted from the customer's email (static demo data). */
const AI: Pick<Intake, "invoice" | "summary"> = {
  invoice: "INV-2041",
  summary: "Charged twice for the Team plan upgrade on 2 October. Wants the duplicate refunded.",
}

const TOPICS = [
  { value: "billing", label: "Billing or payments" },
  { value: "technical", label: "Something isn't working" },
  { value: "account", label: "Account access" },
]
const PRODUCTS = [
  { value: "web", label: "Web app" },
  { value: "ios", label: "iOS app" },
  { value: "android", label: "Android app" },
]
const CONTACT = [
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone call" },
]

const required = (message: string) => ({
  onChange: ({ value }: { value: string }) => (value.trim() ? undefined : message),
})

const labelOf = (options: { value: string; label: string }[]) => (value: unknown) =>
  options.find((o) => o.value === value)?.label ?? String(value)

interface IntakeDemoProps {
  oneAtATime: boolean
  showProgress: boolean
  prefill: boolean
  start: "first" | "review"
}

function IntakeDemo({ oneAtATime, showProgress, prefill, start }: IntakeDemoProps) {
  const [saved, setSaved] = useState<string | null>(null)
  const [verified, setVerified] = useState<Record<string, boolean>>({})
  const startOnReview = start === "review"
  const form = useForm({
    defaultValues: {
      ...EMPTY,
      ...(prefill ? AI : {}),
      ...(startOnReview ? { topic: "billing", contact: "email" } : {}),
    } as Intake,
    onSubmit: async () => {},
  })

  const aiNote = (name: keyof typeof AI) => (values: Intake) =>
    prefill && values[name] === AI[name] && !verified[name] ? (
      <span className="text-xs">
        <AiLabel variant="inline">Suggested by AI, not checked</AiLabel>
      </span>
    ) : null

  const prefillProps = (name: keyof typeof AI, label: string) => ({
    label,
    aiValue: AI[name],
    verified: !!verified[name],
    onVerifiedChange: (v: boolean) => setVerified((prev) => ({ ...prev, [name]: v })),
    explainer: "Read from the customer's email of 3 October. Check it against the original message.",
  })

  const steps: QuestionnaireStep<Intake>[] = [
    {
      id: "topic",
      title: "What do you need help with?",
      fields: ["topic"],
      render: () => (
        <form.AppField
          name="topic"
          validators={required("Choose what you need help with.")}
          children={(field) => <field.RadioGroupField label="Topic" options={TOPICS} />}
        />
      ),
      review: [{ name: "topic", label: "Topic", format: labelOf(TOPICS) }],
    },
    {
      id: "invoice",
      title: "Which invoice is it about?",
      description: "You'll find the number at the top of the invoice email.",
      fields: ["invoice"],
      when: (v) => v.topic === "billing",
      render: () => (
        <form.AppField
          name="invoice"
          validators={required("Enter the invoice number.")}
          children={(field) =>
            prefill ? (
              <AiPrefillField {...prefillProps("invoice", "Invoice number")} confidence="high">
                <field.TextField label="Invoice number" />
              </AiPrefillField>
            ) : (
              <field.TextField label="Invoice number" />
            )
          }
        />
      ),
      review: [{ name: "invoice", label: "Invoice number", note: aiNote("invoice") }],
    },
    {
      id: "product",
      title: "Where is the problem?",
      fields: ["product"],
      when: (v) => v.topic === "technical",
      render: () => (
        <form.AppField
          name="product"
          validators={required("Choose where the problem is.")}
          children={(field) => <field.SelectField label="Product" options={PRODUCTS} placeholder="Choose a product" />}
        />
      ),
      review: [{ name: "product", label: "Product", format: labelOf(PRODUCTS) }],
    },
    {
      id: "summary",
      title: "Describe the problem",
      fields: ["summary"],
      render: () => (
        <form.AppField
          name="summary"
          validators={required("Describe the problem.")}
          children={(field) =>
            prefill ? (
              <AiPrefillField
                {...prefillProps("summary", "Description")}
                confidence="medium"
                guidance="Summarized from the email. Check amounts and dates."
              >
                <field.TextareaField label="Description" />
              </AiPrefillField>
            ) : (
              <field.TextareaField label="Description" />
            )
          }
        />
      ),
      review: [{ name: "summary", label: "Description", note: aiNote("summary") }],
    },
    {
      id: "contact",
      title: "How should we contact you?",
      fields: ["contact"],
      render: () => (
        <form.AppField
          name="contact"
          validators={required("Choose how we should contact you.")}
          children={(field) => <field.RadioGroupField label="Contact method" options={CONTACT} />}
        />
      ),
      review: [{ name: "contact", label: "Contact method", format: labelOf(CONTACT) }],
    },
    {
      id: "phone",
      title: "What number should we call?",
      fields: ["phone"],
      when: (v) => v.contact === "phone",
      render: () => (
        <form.AppField
          name="phone"
          validators={required("Enter a phone number.")}
          children={(field) => <field.TextField label="Phone number" type="tel" autoComplete="tel" />}
        />
      ),
      review: [{ name: "phone", label: "Phone number" }],
    },
  ]

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      {prefill && (
        <AiNotice title="Pre-filled from the customer's email">
          Some answers were suggested by AI. Check each one before you submit.
        </AiNotice>
      )}
      <QuestionnaireForm
        form={form}
        steps={steps}
        title="Support request"
        oneAtATime={oneAtATime}
        showProgress={showProgress}
        defaultStep={startOnReview ? "review" : undefined}
        submitLabel="Send request"
        onAutosave={(_, stepId) => setSaved(stepId)}
        success={
          <Alert>
            <AlertTitle>Request sent</AlertTitle>
            <AlertDescription>We'll reply within one working day.</AlertDescription>
          </Alert>
        }
      />
      <p role="status" className="text-xs text-muted-foreground">
        {saved ? "Progress saved." : ""}
      </p>
    </div>
  )
}

function intakeCode(p: IntakeDemoProps) {
  const prefillInvoice = p.prefill
    ? `(field) => (
            <AiPrefillField label="Invoice number" aiValue={ai.invoice} confidence="high">
              <field.TextField label="Invoice number" />
            </AiPrefillField>
          )`
    : `(field) => <field.TextField label="Invoice number" />`
  return `import { AiPrefillField, QuestionnaireForm, useForm, type QuestionnaireStep } from "@ctrl-k/lapis"

const required = (message: string) => ({
  onChange: ({ value }: { value: string }) => (value.trim() ? undefined : message),
})

export function SupportIntake({ ai, onSave }: Props) {
  const form = useForm({
    defaultValues: { topic: "", invoice: ${p.prefill ? "ai.invoice" : '""'}, summary: ${p.prefill ? "ai.summary" : '""'}, contact: "", phone: "" },
    onSubmit: async ({ value }) => createTicket(value),
  })

  const steps: QuestionnaireStep<typeof form.state.values>[] = [
    {
      id: "topic",
      title: "What do you need help with?",
      fields: ["topic"],
      render: () => (
        <form.AppField name="topic" validators={required("Choose what you need help with.")}
          children={(field) => <field.RadioGroupField label="Topic" options={topics} />} />
      ),
      review: [{ name: "topic", label: "Topic", format: (v) => topicLabel(v) }],
    },
    {
      id: "invoice",
      title: "Which invoice is it about?",
      fields: ["invoice"],
      when: (values) => values.topic === "billing", // branching
      render: () => (
        <form.AppField name="invoice" validators={required("Enter the invoice number.")}
          children={${prefillInvoice}} />
      ),
      review: [{ name: "invoice", label: "Invoice number" }],
    },
    // … summary, contact, phone (when contact === "phone")
  ]

  return (
    <QuestionnaireForm
      form={form}
      steps={steps}
      title="Support request"${p.oneAtATime ? "" : "\n      oneAtATime={false}"}${p.showProgress ? "" : "\n      showProgress={false}"}
      submitLabel="Send request"
      onAutosave={(values, stepId) => onSave(values, stepId)}
    />
  )
}`
}

/* ------------------------------------------------------------------ */
/* shadcn Questionnaire primitive                                      */
/* ------------------------------------------------------------------ */

const PRIMITIVE_ITEMS = [
  { name: "goal", required: true, choices: [{ value: "summarize" }, { value: "draft" }, { value: "triage" }] },
  { name: "tone", choices: [{ value: "neutral" }, { value: "friendly" }, { value: "formal" }] },
] as const

function PrimitiveDemo({ shortcuts, showProgress }: { shortcuts: "none" | "letters" | "numbers"; showProgress: boolean }) {
  const [done, setDone] = useState(false)
  if (done) {
    return (
      <Alert className="max-w-lg">
        <AlertTitle>Preferences saved</AlertTitle>
        <AlertDescription>The assistant will use them in new conversations.</AlertDescription>
      </Alert>
    )
  }
  return (
    <Questionnaire
      className="w-full max-w-lg"
      defaultItem="goal"
      items={PRIMITIVE_ITEMS}
      shortcuts={shortcuts === "none" ? undefined : shortcuts}
      onSubmit={(event) => {
        event.preventDefault()
        setDone(true)
      }}
    >
      {showProgress && <QuestionnaireProgress />}
      <QuestionnaireItem name="goal" required>
        <QuestionnaireTitle>What should the assistant help with first?</QuestionnaireTitle>
        <QuestionnaireDescription>You can change this later in settings.</QuestionnaireDescription>
        <QuestionnaireChoices>
          <QuestionnaireChoice value="summarize">
            <span className="font-medium">Summarize threads</span>
            <QuestionnaireChoiceDescription>Long tickets in three bullet points</QuestionnaireChoiceDescription>
          </QuestionnaireChoice>
          <QuestionnaireChoice value="draft">
            <span className="font-medium">Draft replies</span>
            <QuestionnaireChoiceDescription>You review every draft before it is sent</QuestionnaireChoiceDescription>
          </QuestionnaireChoice>
          <QuestionnaireChoice value="triage">
            <span className="font-medium">Triage new tickets</span>
            <QuestionnaireChoiceDescription>Suggest a tag and priority</QuestionnaireChoiceDescription>
          </QuestionnaireChoice>
        </QuestionnaireChoices>
        <QuestionnaireError />
      </QuestionnaireItem>
      <QuestionnaireItem name="tone">
        <QuestionnaireTitle>Which tone should drafts use?</QuestionnaireTitle>
        <QuestionnaireChoices>
          <QuestionnaireChoice value="neutral">Neutral</QuestionnaireChoice>
          <QuestionnaireChoice value="friendly">Friendly</QuestionnaireChoice>
          <QuestionnaireChoice value="formal">Formal</QuestionnaireChoice>
        </QuestionnaireChoices>
        <QuestionnaireError />
      </QuestionnaireItem>
      <QuestionnaireActions>
        <QuestionnairePrevious />
        <QuestionnaireSkip />
        <QuestionnaireNext />
        <QuestionnaireSubmit>Save preferences</QuestionnaireSubmit>
      </QuestionnaireActions>
    </Questionnaire>
  )
}

/* ------------------------------------------------------------------ */
/* Doc                                                                 */
/* ------------------------------------------------------------------ */

const oneAtATime = control.boolean("oneAtATime", "One at a time", true, {
  description: "One step per page with Back / Continue. Off: every visible step on one page, then review.",
})
const showProgress = control.boolean("showProgress", "Progress", true, {
  description: "\"Step 2 of 4\" text plus a progress bar. GOV.UK suggests testing without one first.",
})
const prefill = control.boolean("prefill", "AI prefill", true, {
  description: "Demo only: pre-fill answers from an \"AI extraction\" with `AiPrefillField`.",
  propType: "—",
})

export const questionnaireDoc = defineComponent({
  slug: "questionnaire",
  name: "Questionnaire",
  description:
    "Multi-step intake on Lapis Form: one question per page, branching, check-your-answers review, autosave and AI prefill.",
  category: "Forms",
  tags: ["wizard", "multi-step", "intake", "survey", "steps", "branching", "review", "prefill", "form"],
  importPath: "@ctrl-k/lapis",
  subpath: "questionnaire-form",
  imports: ["QuestionnaireForm", "useForm", "AiPrefillField"],
  usage: [
    "`QuestionnaireForm` drives a TanStack form from Lapis `useForm`: each step renders its own `form.AppField`s; `fields` lists the names validated on Continue.",
    "Start from one question per page (`oneAtATime`, the default). Phrase the step title as the question; it becomes the heading that receives focus on navigation.",
    "Branch with `when(values)`: hidden steps are skipped, drop out of the progress count and the review, and their fields unmount so their validators don't block submit.",
    "Keep the review step (`review`, default on): Change links carry the question in visually hidden text, return to the review after the edit, and empty answers read \"Not provided\".",
    "Persist with `onAutosave(values, stepId)` after each completed step; resume with `defaultStep` and saved `defaultValues`. Nothing is discarded on a validation error.",
    "AI prefill: wrap pre-filled fields in `AiPrefillField`, add a specific `AiNotice`, and flag still-unchecked AI answers on the review page through the row's `note`.",
    "Use a specific submit label (\"Send request\"). For a lightweight choice-only intake (e.g. in a chat), the adopted shadcn `Questionnaire` primitive is available too (last scenario).",
  ],
  anatomy: [
    { name: "QuestionnaireForm", description: "Title, progress, the current step(s) in a `<form noValidate>`, Back and Continue/Submit." },
    { name: "Step", description: "`section` with an `h3` (focus target), optional description and a `FieldGroup` of bound fields." },
    { name: "Review", description: "`dl` of question/answer rows with Change buttons, then `FormErrors` and the submit button." },
    { name: "AiPrefillField (optional)", description: "Marks AI-suggested answers with Confirm and Revert." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Branching with review and AI prefill",
      description:
        "A support intake. The invoice step only appears for billing, the phone step only for phone contact. AI pre-filled answers stay marked until confirmed, and the review flags unchecked ones.",
      controls: [
        oneAtATime,
        showProgress,
        prefill,
        control.select("start", "Start on", ["first", "review"] as const, "first", {
          description: "Demo only: open on the first step or on the review page (via `defaultStep`).",
          propType: "—",
        }),
      ],
      render: (p) => <IntakeDemo key={`${p.prefill}-${p.start}-${p.oneAtATime}`} {...p} />,
      code: (p) => intakeCode(p),
    }),
    defineScenario({
      id: "review",
      name: "Check your answers",
      description: "The review page with AI-suggested answers still flagged. Change returns here after the edit.",
      controls: [prefill, showProgress],
      render: (p) => <IntakeDemo key={String(p.prefill)} oneAtATime showProgress={p.showProgress} prefill={p.prefill} start="review" />,
      code: (p) => intakeCode({ oneAtATime: true, showProgress: p.showProgress, prefill: p.prefill, start: "review" }).replace(
        'submitLabel="Send request"',
        'submitLabel="Send request"\n      defaultStep="review"'
      ),
    }),
    defineScenario({
      id: "single-page",
      name: "All on one page",
      description: "`oneAtATime={false}`: every visible step stacked on one page, then the review. Branches still apply.",
      controls: [showProgress, prefill],
      render: (p) => <IntakeDemo key={String(p.prefill)} oneAtATime={false} showProgress={p.showProgress} prefill={p.prefill} start="first" />,
      code: (p) => intakeCode({ oneAtATime: false, showProgress: p.showProgress, prefill: p.prefill, start: "first" }),
    }),
    defineScenario({
      id: "primitive",
      name: "Choice intake (shadcn primitive)",
      description:
        "The adopted shadcn `Questionnaire`: one choice question at a time with keyboard shortcuts. Uncontrolled and not bound to TanStack Form.",
      controls: [
        control.select("shortcuts", "Shortcuts", ["letters", "numbers", "none"] as const, "letters", {
          description: "Root `shortcuts`: type a letter or number to pick a choice (`aria-keyshortcuts`).",
          propType: `"letters" | "numbers"`,
        }),
        control.boolean("showProgress", "Progress", true, {
          description: "Render `QuestionnaireProgress`.",
          propType: "—",
        }),
      ],
      render: (p) => <PrimitiveDemo key={p.shortcuts} shortcuts={p.shortcuts} showProgress={p.showProgress} />,
      code: (p) => `import {
  Questionnaire, QuestionnaireActions, QuestionnaireChoice, QuestionnaireChoices, QuestionnaireError,
  QuestionnaireItem, QuestionnaireNext, QuestionnairePrevious, QuestionnaireProgress,
  QuestionnaireSkip, QuestionnaireSubmit, QuestionnaireTitle,
} from "@ctrl-k/lapis"

<Questionnaire defaultItem="goal" items={items}${p.shortcuts === "none" ? "" : ` shortcuts="${p.shortcuts}"`} onSubmit={save}>${p.showProgress ? "\n  <QuestionnaireProgress />" : ""}
  <QuestionnaireItem name="goal" required>
    <QuestionnaireTitle>What should the assistant help with first?</QuestionnaireTitle>
    <QuestionnaireChoices>
      <QuestionnaireChoice value="summarize">Summarize threads</QuestionnaireChoice>
      <QuestionnaireChoice value="draft">Draft replies</QuestionnaireChoice>
      <QuestionnaireChoice value="triage">Triage new tickets</QuestionnaireChoice>
    </QuestionnaireChoices>
    <QuestionnaireError />
  </QuestionnaireItem>
  {/* … */}
  <QuestionnaireActions>
    <QuestionnairePrevious />
    <QuestionnaireSkip />
    <QuestionnaireNext />
    <QuestionnaireSubmit>Save preferences</QuestionnaireSubmit>
  </QuestionnaireActions>
</Questionnaire>`,
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves through the step's fields, Back and Continue (or the review's Change buttons and Submit)." },
      { key: "Enter", action: "In a text field: continues to the next step (the step is a real form submit)." },
      { key: "Arrow keys", action: "Move between radio options in a choice question." },
      { key: "A–Z / 1–9", action: "Primitive only, with `shortcuts`: pick the matching choice." },
    ],
    aria: [
      "Each step is a `section` with an `h3`; on Back, Continue and Change, focus moves to that heading (`tabIndex=-1`) so screen readers announce the new question. Focus doesn't move on first load.",
      "While submitting, the submit button is `aria-disabled` and keeps focus, and `pendingLabel` is announced in a `role=\"status\"` region. After a successful submit, focus moves to the container of the `success` content.",
      "The form is labelled by the current heading. Progress is a `progressbar` named \"Questionnaire progress\" with `aria-valuetext` \"Step 2 of 4\".",
      "Continue validates the step's fields and moves focus to the first invalid control; errors are linked with `aria-describedby` by the Lapis field components.",
      "Change buttons read \"Change Invoice number\" (visually hidden question text), following GOV.UK's check-answers pattern.",
      "AI-suggested answers carry the AI label in text and named Confirm / Revert buttons (\"Revert Description to AI suggestion\").",
    ],
    notes: [
      "WCAG 3.3.1 Error Identification / 3.3.3 Error Suggestion: per-step validation with specific messages (\"Enter the invoice number.\").",
      "WCAG 3.3.4 Error Prevention: the review step lets people check and change answers before submitting.",
      "WCAG 2.4.3 Focus Order and 2.4.6 Headings: focus goes to the new step's heading, which states the question.",
      "WCAG 3.3.7 Redundant Entry: autosave and Back keep answers; hidden branches keep their values if the user returns.",
      "Don't silently overwrite user input with AI prefill; values stay marked until the user confirms or edits them.",
    ],
  },
})
