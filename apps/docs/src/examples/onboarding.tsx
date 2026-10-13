import { useState } from "react"
import { CheckIcon, GemIcon } from "lucide-react"

import { AiLabel } from "@ctrl-k/lapis-react/components/ai-label"
import { AiNotice } from "@ctrl-k/lapis-react/components/ai-notice"
import { AiPrefillField } from "@ctrl-k/lapis-react/components/ai-prefill-field"
import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
import { Card, CardContent } from "@ctrl-k/lapis-react/components/card"
import { useForm } from "@ctrl-k/lapis-react/components/form"
import { QuestionnaireForm, type QuestionnaireStep } from "@ctrl-k/lapis-react/components/questionnaire-form"

interface Setup {
  storeName: string
  category: string
  otherCategory: string
  team: string
  invite: string
  tagline: string
}

/** What the assistant read from the store's website (static demo data). */
const AI = { storeName: "Northwind Home", tagline: "Handmade home goods from small European workshops." }

const CATEGORIES = [
  { value: "home", label: "Home and living" },
  { value: "fashion", label: "Fashion and accessories" },
  { value: "food", label: "Food and drink" },
  { value: "other", label: "Something else" },
]
const TEAM = [
  { value: "solo", label: "Just me" },
  { value: "small", label: "2 to 10 people" },
  { value: "large", label: "More than 10 people" },
]

const required = (message: string) => ({
  onChange: ({ value }: { value: string }) => (value.trim() ? undefined : message),
})
const email = {
  onChange: ({ value }: { value: string }) =>
    /^\S+@\S+\.\S+$/.test(value.trim()) ? undefined : "Enter an email address, like name@example.com.",
}
const labelOf = (options: { value: string; label: string }[]) => (value: unknown) =>
  options.find((o) => o.value === value)?.label ?? String(value)

const NEXT_STEPS = ["Import your products", "Connect a payment provider", "Invite your team", "Publish your store"]

export default function OnboardingExample() {
  const [verified, setVerified] = useState<Record<string, boolean>>({})
  const form = useForm({
    defaultValues: { storeName: AI.storeName, category: "", otherCategory: "", team: "", invite: "", tagline: AI.tagline } as Setup,
    onSubmit: async () => {
      await new Promise((resolve) => setTimeout(resolve, 500))
    },
  })

  const prefill = (name: keyof typeof AI, label: string) => ({
    label,
    aiValue: AI[name],
    verified: !!verified[name],
    onVerifiedChange: (value: boolean) => setVerified((prev) => ({ ...prev, [name]: value })),
    explainer: "Read from northwind.shop on June 30. Check it before you continue.",
  })
  const aiNote = (name: keyof typeof AI) => (values: Setup) =>
    values[name] === AI[name] && !verified[name] ? <AiLabel variant="inline">Suggested by AI, not checked</AiLabel> : null

  const steps: QuestionnaireStep<Setup>[] = [
    {
      id: "store",
      title: "What's your store called?",
      description: "Customers see this name in emails and at checkout.",
      fields: ["storeName"],
      render: () => (
        <form.AppField
          name="storeName"
          validators={required("Enter your store's name.")}>
          {(field) => (
            <AiPrefillField {...prefill("storeName", "Store name")} confidence="high">
              <field.TextField label="Store name" autoComplete="organization" />
            </AiPrefillField>
          )}
        </form.AppField>
      ),
      review: [{ name: "storeName", label: "Store name", note: aiNote("storeName") }],
    },
    {
      id: "category",
      title: "What do you sell?",
      fields: ["category"],
      render: () => (
        <form.AppField
          name="category"
          validators={required("Choose what you sell.")}>
          {(field) => <field.RadioGroupField label="Category" options={CATEGORIES} />}
        </form.AppField>
      ),
      review: [{ name: "category", label: "Category", format: labelOf(CATEGORIES) }],
    },
    {
      id: "other",
      title: "Tell us what you sell",
      description: "A few words are enough. We use it to suggest product templates.",
      fields: ["otherCategory"],
      when: (values) => values.category === "other",
      render: () => (
        <form.AppField
          name="otherCategory"
          validators={required("Describe what you sell.")}>
          {(field) => <field.TextField label="What you sell" />}
        </form.AppField>
      ),
      review: [{ name: "otherCategory", label: "What you sell" }],
    },
    {
      id: "team",
      title: "How big is your team?",
      fields: ["team"],
      render: () => (
        <form.AppField
          name="team"
          validators={required("Choose your team size.")}>
          {(field) => <field.RadioGroupField label="Team size" options={TEAM} />}
        </form.AppField>
      ),
      review: [{ name: "team", label: "Team size", format: labelOf(TEAM) }],
    },
    {
      id: "invite",
      title: "Who should we invite first?",
      description: "They'll get an email to join your workspace. You can invite more people later.",
      fields: ["invite"],
      when: (values) => values.team !== "" && values.team !== "solo",
      render: () => (
        <form.AppField
          name="invite"
          validators={email}>
          {(field) => <field.TextField label="Teammate's email" type="email" autoComplete="off" />}
        </form.AppField>
      ),
      review: [{ name: "invite", label: "First invite" }],
    },
    {
      id: "tagline",
      title: "How would you describe your store?",
      fields: ["tagline"],
      render: () => (
        <form.AppField
          name="tagline"
          validators={required("Add a short description.")}>
          {(field) => (
            <AiPrefillField {...prefill("tagline", "Tagline")} confidence="medium" guidance="Summarized from your About page. Make sure it sounds like you.">
              <field.TextareaField label="Tagline" rows={2} />
            </AiPrefillField>
          )}
        </form.AppField>
      ),
      review: [{ name: "tagline", label: "Tagline", note: aiNote("tagline") }],
    },
  ]

  return (
    <div className="grid min-h-full lg:grid-cols-5">
      <aside className="hidden flex-col gap-8 border-r bg-muted p-10 lg:col-span-2 lg:flex">
        <div className="flex items-center gap-2">
          <GemIcon aria-hidden="true" className="size-5 text-primary" />
          <span className="font-heading font-semibold">Northwind</span>
        </div>
        <div className="flex flex-col gap-3">
          <p className="font-heading text-2xl font-semibold tracking-tight text-balance">Your store, ready in a few minutes.</p>
          <p className="text-sm text-muted-foreground">Answer a few questions and we'll set up your workspace, payment defaults and product templates.</p>
        </div>
        <ul aria-label="After setup" className="flex flex-col gap-3 text-sm">
          {NEXT_STEPS.map((step) => (
            <li key={step} className="flex items-center gap-2">
              <CheckIcon aria-hidden="true" className="size-4 text-muted-foreground" />
              {step}
            </li>
          ))}
        </ul>
      </aside>

      <div className="flex flex-col items-center gap-6 p-4 sm:p-8 lg:col-span-3 lg:justify-center lg:p-12">
        <div className="flex w-full max-w-xl flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Set up your workspace</h1>
          <p className="text-sm text-muted-foreground">You can change every answer later in Settings.</p>
        </div>
        <AiNotice title="Some answers are pre-filled" className="w-full max-w-xl">
          We read your website to suggest a store name and tagline. Check each suggestion before you continue.
        </AiNotice>
        <Card className="w-full max-w-xl">
          <CardContent>
            <QuestionnaireForm
              form={form}
              steps={steps}
              title="Workspace details"
              submitLabel="Create workspace"
              pendingLabel="Creating workspace…"
              success={
                <Alert>
                  <CheckIcon />
                  <AlertTitle>Your workspace is ready</AlertTitle>
                  <AlertDescription>We've emailed you a link to import your first products.</AlertDescription>
                </Alert>
              }
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
