import { useRef, useState } from "react"
import { XIcon } from "lucide-react"
import { z } from "zod"

import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSet,
} from "@ctrl-k/lapis-react/components/field"
import { useForm } from "@ctrl-k/lapis-react/components/form"

import { control, defineComponent, defineScenario } from "../define"

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Success message shown after a demo submit; a live region so it is announced. */
function Submitted({ message }: { message: string | null }) {
  return (
    <div aria-live="polite" className="empty:sr-only">
      {message && (
        <Alert>
          <AlertTitle>Submitted</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* default: sign-up                                                    */
/* ------------------------------------------------------------------ */

type ValidateOn = "onChange" | "onBlur" | "onSubmit"

const signUpSchema = z.object({
  name: z.string().min(1, "Enter your name."),
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
  terms: z.boolean().refine((accepted) => accepted, "Accept the terms to continue."),
})

function validatorsFor(validateOn: ValidateOn) {
  return {
    onChange: validateOn === "onChange" ? signUpSchema : undefined,
    onBlur: validateOn === "onBlur" ? signUpSchema : undefined,
    onSubmit: validateOn === "onSubmit" ? signUpSchema : undefined,
  }
}

function SignUpDemo({ validateOn, showDescriptions }: { validateOn: ValidateOn; showDescriptions: boolean }) {
  const [result, setResult] = useState<string | null>(null)
  const form = useForm({
    defaultValues: { name: "", email: "", password: "", terms: false },
    validators: validatorsFor(validateOn),
    onSubmit: async ({ value }) => {
      await sleep(600)
      setResult(`Account created for ${value.email}.`)
    },
  })
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <form.AppForm>
        <form.Form aria-label="Sign up">
          <form.AppField
            name="name"
            children={(field) => <field.TextField label="Name" autoComplete="name" />}
          />
          <form.AppField
            name="email"
            children={(field) => (
              <field.TextField
                label="Email"
                type="email"
                autoComplete="email"
                description={showDescriptions ? "We'll send a confirmation link." : undefined}
              />
            )}
          />
          <form.AppField
            name="password"
            children={(field) => (
              <field.TextField
                label="Password"
                type="password"
                autoComplete="new-password"
                description={showDescriptions ? "At least 8 characters." : undefined}
              />
            )}
          />
          <form.AppField
            name="terms"
            children={(field) => <field.CheckboxField label="I accept the terms of service" />}
          />
          <Field orientation="horizontal">
            <form.SubmitButton pendingLabel="Creating account…">Create account</form.SubmitButton>
          </Field>
        </form.Form>
      </form.AppForm>
      <Submitted message={result} />
    </div>
  )
}

function signUpCode(validateOn: ValidateOn, showDescriptions: boolean) {
  const emailDescription = showDescriptions ? `\n                description="We'll send a confirmation link."` : ""
  const passwordDescription = showDescriptions ? `\n                description="At least 8 characters."` : ""
  return `import { z } from "zod"
import { Field, useForm } from "@ctrl-k/lapis"

const signUpSchema = z.object({
  name: z.string().min(1, "Enter your name."),
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
  terms: z.boolean().refine((accepted) => accepted, "Accept the terms to continue."),
})

export function SignUpForm() {
  const form = useForm({
    defaultValues: { name: "", email: "", password: "", terms: false },
    validators: { ${validateOn}: signUpSchema },
    onSubmit: async ({ value }) => {
      await createAccount(value)
    },
  })

  return (
    <form.AppForm>
      <form.Form aria-label="Sign up">
        <form.AppField
          name="name"
          children={(field) => <field.TextField label="Name" autoComplete="name" />}
        />
        <form.AppField
          name="email"
          children={(field) => (
            <field.TextField
              label="Email"
              type="email"
              autoComplete="email"${emailDescription.replace(/^\n {16}/, "\n              ")}
            />
          )}
        />
        <form.AppField
          name="password"
          children={(field) => (
            <field.TextField
              label="Password"
              type="password"
              autoComplete="new-password"${passwordDescription.replace(/^\n {16}/, "\n              ")}
            />
          )}
        />
        <form.AppField
          name="terms"
          children={(field) => <field.CheckboxField label="I accept the terms of service" />}
        />
        <Field orientation="horizontal">
          <form.SubmitButton pendingLabel="Creating account…">Create account</form.SubmitButton>
        </Field>
      </form.Form>
    </form.AppForm>
  )
}`
}

/* ------------------------------------------------------------------ */
/* async-validation                                                    */
/* ------------------------------------------------------------------ */

const TAKEN = new Set(["ada", "grace", "admin"])

async function isUsernameTaken(username: string) {
  await sleep(600)
  return TAKEN.has(username.toLowerCase())
}

function AsyncValidationDemo() {
  const [result, setResult] = useState<string | null>(null)
  const form = useForm({
    defaultValues: { username: "" },
    onSubmit: ({ value }) => setResult(`@${value.username} is yours.`),
  })
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <form.AppForm>
        <form.Form aria-label="Choose a username">
          <form.AppField
            name="username"
            validators={{
              onChange: z
                .string()
                .min(3, "Use at least 3 characters.")
                .regex(/^[a-z0-9_]+$/i, "Use letters, numbers and underscores only."),
              onChangeAsyncDebounceMs: 300,
              onChangeAsync: async ({ value }) =>
                (await isUsernameTaken(value)) ? "That username is taken." : undefined,
            }}
            children={(field) => (
              <field.TextField
                label="Username"
                autoComplete="username"
                description="“ada”, “grace” and “admin” are taken."
                validatingMessage="Checking availability…"
              />
            )}
          />
          <Field orientation="horizontal">
            <form.SubmitButton>Claim username</form.SubmitButton>
          </Field>
        </form.Form>
      </form.AppForm>
      <Submitted message={result} />
    </div>
  )
}

const ASYNC_CODE = `import { z } from "zod"
import { Field, useForm } from "@ctrl-k/lapis"

export function UsernameForm() {
  const form = useForm({
    defaultValues: { username: "" },
    onSubmit: ({ value }) => claimUsername(value.username),
  })

  return (
    <form.AppForm>
      <form.Form aria-label="Choose a username">
        <form.AppField
          name="username"
          validators={{
            // Sync rules run first; the async check only runs once they pass.
            onChange: z
              .string()
              .min(3, "Use at least 3 characters.")
              .regex(/^[a-z0-9_]+$/i, "Use letters, numbers and underscores only."),
            onChangeAsyncDebounceMs: 300,
            onChangeAsync: async ({ value }) =>
              (await isUsernameTaken(value)) ? "That username is taken." : undefined,
          }}
          children={(field) => (
            <field.TextField
              label="Username"
              autoComplete="username"
              description="“ada”, “grace” and “admin” are taken."
              // Announced in a polite live region while the check is pending.
              validatingMessage="Checking availability…"
            />
          )}
        />
        <Field orientation="horizontal">
          <form.SubmitButton>Claim username</form.SubmitButton>
        </Field>
      </form.Form>
    </form.AppForm>
  )
}`

/* ------------------------------------------------------------------ */
/* dynamic-array                                                       */
/* ------------------------------------------------------------------ */

const inviteSchema = z.object({
  emails: z
    .array(z.object({ address: z.email("Enter a valid email address.") }))
    .min(1, "Add at least one email."),
})

function DynamicArrayDemo() {
  const [result, setResult] = useState<string | null>(null)
  const inputs = useRef<(HTMLInputElement | null)[]>([])
  const [added, setAdded] = useState(false)
  const form = useForm({
    defaultValues: { emails: [{ address: "ada@example.com" }, { address: "" }] },
    validators: { onSubmit: inviteSchema },
    onSubmit: ({ value }) => setResult(`Invited ${value.emails.map((e) => e.address).join(", ")}.`),
  })
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <form.AppForm>
        <form.Form aria-label="Invite teammates">
          <form.AppField
            name="emails"
            mode="array"
            children={(field) => (
              <FieldSet>
                <FieldLegend variant="label">Invite teammates</FieldLegend>
                <FieldDescription>Up to 5 people. They'll get an email invite.</FieldDescription>
                <FieldGroup className="gap-3">
                  {field.state.value.map((_, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <form.AppField
                        name={`emails[${index}].address`}
                        children={(item) => (
                          <item.TextField
                            ref={(input) => {
                              inputs.current[index] = input
                            }}
                            autoFocus={added}
                            label={`Email ${index + 1}`}
                            type="email"
                            fieldClassName="flex-1"
                          />
                        )}
                      />
                      {field.state.value.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove email ${index + 1}`}
                          className="mt-[calc(var(--text-sm)*var(--leading-snug)+--spacing(2))]"
                          onClick={() => {
                            // The last row's button unmounts, so focus the email that takes its place.
                            inputs.current[Math.min(index, field.state.value.length - 2)]?.focus()
                            field.removeValue(index)
                          }}
                        >
                          <XIcon />
                        </Button>
                      )}
                    </div>
                  ))}
                </FieldGroup>
                {field.state.value.length < 5 && (
                  <Field orientation="horizontal">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setAdded(true)
                        field.pushValue({ address: "" })
                      }}
                    >
                      Add email
                    </Button>
                  </Field>
                )}
              </FieldSet>
            )}
          />
          <Field orientation="horizontal">
            <form.SubmitButton>Send invites</form.SubmitButton>
          </Field>
        </form.Form>
      </form.AppForm>
      <Submitted message={result} />
    </div>
  )
}

const ARRAY_CODE = `import { useRef, useState } from "react"
import { XIcon } from "lucide-react"
import { z } from "zod"
import { Button, Field, FieldDescription, FieldGroup, FieldLegend, FieldSet, useForm } from "@ctrl-k/lapis"

const inviteSchema = z.object({
  emails: z
    .array(z.object({ address: z.email("Enter a valid email address.") }))
    .min(1, "Add at least one email."),
})

export function InviteForm() {
  const inputs = useRef<(HTMLInputElement | null)[]>([])
  // Rows mounted after "Add email" take focus.
  const [added, setAdded] = useState(false)
  const form = useForm({
    defaultValues: { emails: [{ address: "ada@example.com" }, { address: "" }] },
    validators: { onSubmit: inviteSchema },
    onSubmit: ({ value }) => sendInvites(value.emails),
  })

  return (
    <form.AppForm>
      <form.Form aria-label="Invite teammates">
        <form.AppField
          name="emails"
          mode="array"
          children={(field) => (
            <FieldSet>
              <FieldLegend variant="label">Invite teammates</FieldLegend>
              <FieldDescription>Up to 5 people. They'll get an email invite.</FieldDescription>
              <FieldGroup className="gap-3">
                {field.state.value.map((_, index) => (
                  <div key={index} className="flex items-start gap-2">
                    <form.AppField
                      name={\`emails[\${index}].address\`}
                      children={(item) => (
                        <item.TextField
                          ref={(input) => {
                            inputs.current[index] = input
                          }}
                          autoFocus={added}
                          label={\`Email \${index + 1}\`}
                          type="email"
                          fieldClassName="flex-1"
                        />
                      )}
                    />
                    {field.state.value.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={\`Remove email \${index + 1}\`}
                        className="mt-[calc(var(--text-sm)*var(--leading-snug)+--spacing(2))]"
                        onClick={() => {
                          // The last row's button unmounts, so focus the email that takes its place.
                          inputs.current[Math.min(index, field.state.value.length - 2)]?.focus()
                          field.removeValue(index)
                        }}
                      >
                        <XIcon />
                      </Button>
                    )}
                  </div>
                ))}
              </FieldGroup>
              {field.state.value.length < 5 && (
                <Field orientation="horizontal">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setAdded(true)
                      field.pushValue({ address: "" })
                    }}
                  >
                    Add email
                  </Button>
                </Field>
              )}
            </FieldSet>
          )}
        />
        <Field orientation="horizontal">
          <form.SubmitButton>Send invites</form.SubmitButton>
        </Field>
      </form.Form>
    </form.AppForm>
  )
}`

/* ------------------------------------------------------------------ */
/* all-field-types                                                     */
/* ------------------------------------------------------------------ */

const ROLES = [
  { value: "engineer", label: "Engineer" },
  { value: "designer", label: "Designer" },
  { value: "manager", label: "Manager" },
] as const

const PLANS = [
  { value: "free", label: "Free" },
  { value: "pro", label: "Pro" },
  { value: "team", label: "Team" },
] as const

const profileSchema = z.object({
  name: z.string().min(1, "Enter your name."),
  bio: z.string().max(160, "Keep it under 160 characters."),
  role: z.string().min(1, "Choose a role."),
  plan: z.string().min(1, "Choose a plan."),
  seats: z.number().min(1).max(50),
  newsletter: z.boolean(),
  terms: z.boolean().refine((accepted) => accepted, "Accept the terms to continue."),
})

function AllFieldTypesDemo() {
  const [result, setResult] = useState<string | null>(null)
  const form = useForm({
    defaultValues: { name: "", bio: "", role: "", plan: "pro", seats: 5, newsletter: true, terms: false },
    validators: { onSubmit: profileSchema },
    onSubmit: ({ value }) => setResult(JSON.stringify(value)),
  })
  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <form.AppForm>
        <form.Form aria-label="Workspace profile">
          <form.FormErrors />
          <form.AppField name="name" children={(f) => <f.TextField label="Name" autoComplete="name" />} />
          <form.AppField
            name="bio"
            children={(f) => <f.TextareaField label="Bio" description="Optional. Up to 160 characters." />}
          />
          <form.AppField
            name="role"
            children={(f) => <f.SelectField label="Role" placeholder="Select a role" options={ROLES} />}
          />
          <form.AppField name="plan" children={(f) => <f.RadioGroupField label="Plan" options={PLANS} />} />
          <form.AppField
            name="seats"
            children={(f) => <f.SliderField label="Seats" min={1} max={50} description="Billed per seat." />}
          />
          <form.AppField
            name="newsletter"
            children={(f) => <f.SwitchField label="Product updates" description="One email a month." />}
          />
          <form.AppField name="terms" children={(f) => <f.CheckboxField label="I accept the terms of service" />} />
          <Field orientation="horizontal">
            <form.SubmitButton>Save profile</form.SubmitButton>
          </Field>
        </form.Form>
      </form.AppForm>
      <Submitted message={result} />
    </div>
  )
}

const ALL_FIELDS_CODE = `import { z } from "zod"
import { Field, useForm } from "@ctrl-k/lapis"

const ROLES = [
  { value: "engineer", label: "Engineer" },
  { value: "designer", label: "Designer" },
  { value: "manager", label: "Manager" },
]

const PLANS = [
  { value: "free", label: "Free" },
  { value: "pro", label: "Pro" },
  { value: "team", label: "Team" },
]

const profileSchema = z.object({
  name: z.string().min(1, "Enter your name."),
  bio: z.string().max(160, "Keep it under 160 characters."),
  role: z.string().min(1, "Choose a role."),
  plan: z.string().min(1, "Choose a plan."),
  seats: z.number().min(1).max(50),
  newsletter: z.boolean(),
  terms: z.boolean().refine((accepted) => accepted, "Accept the terms to continue."),
})

export function ProfileForm() {
  const form = useForm({
    defaultValues: { name: "", bio: "", role: "", plan: "pro", seats: 5, newsletter: true, terms: false },
    validators: { onSubmit: profileSchema },
    onSubmit: ({ value }) => saveProfile(value),
  })

  return (
    <form.AppForm>
      <form.Form aria-label="Workspace profile">
        <form.FormErrors />
        <form.AppField name="name" children={(f) => <f.TextField label="Name" autoComplete="name" />} />
        <form.AppField
          name="bio"
          children={(f) => <f.TextareaField label="Bio" description="Optional. Up to 160 characters." />}
        />
        <form.AppField
          name="role"
          children={(f) => <f.SelectField label="Role" placeholder="Select a role" options={ROLES} />}
        />
        <form.AppField name="plan" children={(f) => <f.RadioGroupField label="Plan" options={PLANS} />} />
        <form.AppField
          name="seats"
          children={(f) => <f.SliderField label="Seats" min={1} max={50} description="Billed per seat." />}
        />
        <form.AppField
          name="newsletter"
          children={(f) => <f.SwitchField label="Product updates" description="One email a month." />}
        />
        <form.AppField name="terms" children={(f) => <f.CheckboxField label="I accept the terms of service" />} />
        <Field orientation="horizontal">
          <form.SubmitButton>Save profile</form.SubmitButton>
        </Field>
      </form.Form>
    </form.AppForm>
  )
}`

/* ------------------------------------------------------------------ */
/* server-errors                                                       */
/* ------------------------------------------------------------------ */

/** Simulated API: rejects a known email, and fails outright for everything else. */
async function signIn(value: { email: string; password: string }) {
  await sleep(600)
  if (value.email.toLowerCase() === "taken@example.com") {
    return { fields: { email: "An account with this email already exists." } }
  }
  return { form: "We couldn't reach the server. Try again in a moment." }
}

function ServerErrorsDemo() {
  const form = useForm({
    defaultValues: { email: "taken@example.com", password: "correct horse" },
    validators: {
      onSubmitAsync: async ({ value }) => {
        const error = await signIn(value)
        // `form` becomes a form-level error, `fields` are routed to each field.
        return { form: error.form, fields: error.fields ?? {} }
      },
    },
  })
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <form.AppForm>
        <form.Form aria-label="Create account">
          <form.FormErrors title="Couldn't create your account" />
          <form.AppField
            name="email"
            children={(f) => (
              <f.TextField
                label="Email"
                type="email"
                autoComplete="email"
                description="Submit as is for a field error; change it for a form error."
              />
            )}
          />
          <form.AppField
            name="password"
            children={(f) => <f.TextField label="Password" type="password" autoComplete="new-password" />}
          />
          <Field orientation="horizontal">
            <form.SubmitButton pendingLabel="Creating account…">Create account</form.SubmitButton>
          </Field>
        </form.Form>
      </form.AppForm>
    </div>
  )
}

const SERVER_CODE = `import { Field, useForm } from "@ctrl-k/lapis"

export function CreateAccountForm() {
  const form = useForm({
    defaultValues: { email: "", password: "" },
    validators: {
      // Runs after the sync validators pass, as part of handleSubmit.
      onSubmitAsync: async ({ value }) => {
        const error = await createAccount(value) // { form?: string, fields?: { email?: string } }
        if (!error) return undefined
        // \`form\` becomes a form-level error, \`fields\` are routed to each field.
        return { form: error.form, fields: error.fields ?? {} }
      },
    },
  })

  return (
    <form.AppForm>
      <form.Form aria-label="Create account">
        {/* Live region: form-level errors are announced, and focused after a failed submit. */}
        <form.FormErrors title="Couldn't create your account" />
        <form.AppField
          name="email"
          children={(f) => <f.TextField label="Email" type="email" autoComplete="email" />}
        />
        <form.AppField
          name="password"
          children={(f) => <f.TextField label="Password" type="password" autoComplete="new-password" />}
        />
        <Field orientation="horizontal">
          <form.SubmitButton pendingLabel="Creating account…">Create account</form.SubmitButton>
        </Field>
      </form.Form>
    </form.AppForm>
  )
}`

/* ------------------------------------------------------------------ */
/* Doc                                                                 */
/* ------------------------------------------------------------------ */

export const formDoc = defineComponent({
  slug: "form",
  name: "Form (TanStack)",
  description: "Type-safe forms built on TanStack Form, with fields pre-wired to Lapis Field, labels and errors.",
  category: "Forms",
  tags: ["form", "tanstack", "validation", "zod", "submit", "field", "async", "array"],
  importPath: "@ctrl-k/lapis",
  subpath: "form",
  imports: ["useForm"],
  usage: [
    "Create a form with `useForm({ defaultValues, validators, onSubmit })`. It is TanStack Form's `useAppForm` with the Lapis field and form components attached.",
    "Render fields with `<form.AppField name=\"email\" children={(field) => <field.TextField label=\"Email\" />} />`. The name is type-checked against `defaultValues`.",
    "Wrap the form in `form.AppForm` and use `form.Form`: it renders a `noValidate` form in a `FieldGroup`, calls `handleSubmit`, and focuses the first invalid control when validation fails.",
    "Pass a zod (or any Standard Schema) object to `validators.onChange`, `onBlur` or `onSubmit`. Errors show once a field is touched; submitting touches every field.",
    "Field components: `TextField`, `TextareaField`, `SelectField`, `RadioGroupField`, `CheckboxField`, `SwitchField`, `SliderField`. Each takes `label`, `description` and the props of its control.",
    "`form.SubmitButton` shows a Spinner while submitting, ignores further submits and announces `pendingLabel` (default \"Submitting…\"). It stays enabled while the form is invalid unless you set `disableWhenInvalid`, which also shows a visible hint.",
    "Return `{ form, fields }` from `onSubmitAsync` for server errors, and render `form.FormErrors` to show form-level errors in a live region. They stay until a value changes or the form is submitted again.",
    "Use `withForm` to split large forms into typed sub-components. For a one-off control, use `form.Field` and compose `Field` parts yourself.",
  ],
  anatomy: [
    { name: "useForm", description: "Creates the form. Returns the TanStack form API plus `AppField`, `AppForm` and the form components." },
    { name: "form.AppForm", description: "Provides the form to `form.Form`, `form.SubmitButton` and `form.FormErrors`." },
    { name: "form.Form", description: "`<form noValidate>` + `FieldGroup`. Submits via `handleSubmit` and focuses the first invalid control (`focusOnInvalid`)." },
    { name: "form.AppField", description: "Binds one value by `name`. `mode=\"array\"` adds `pushValue` / `removeValue`." },
    { name: "field.TextField …", description: "Lapis Field + label + control + description + FieldError, with `id`, `aria-describedby`, `aria-invalid` and `data-invalid` wired up." },
    { name: "form.SubmitButton", description: "Submit Button with a Spinner while submitting. `pendingLabel`, `disableWhenInvalid`, `invalidHint`." },
    { name: "form.FormErrors", description: "Form-level errors in a destructive Alert inside an `aria-live` region." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Sign-up form",
      description: "Name, email, password and terms validated by one zod schema. Submit it empty to see errors and focus moving to the first invalid field.",
      controls: [
        control.select("validateOn", "Validate on", ["onChange", "onBlur", "onSubmit"] as const, "onSubmit", {
          description: "Which `validators` key holds the schema: on every change, when a field loses focus, or on submit.",
          propType: `"onChange" | "onBlur" | "onSubmit"`,
        }),
        control.boolean("showDescriptions", "Descriptions", true, {
          description: "Demo only: passes `description` to the email and password fields.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => <SignUpDemo key={p.validateOn} validateOn={p.validateOn} showDescriptions={p.showDescriptions} />,
      code: (p) => signUpCode(p.validateOn, p.showDescriptions),
    }),
    defineScenario({
      id: "async-validation",
      name: "Async validation",
      description: "A username availability check that runs 300 ms after typing stops and takes 600 ms. The pending state is announced.",
      controls: [],
      render: () => <AsyncValidationDemo />,
      code: () => ASYNC_CODE,
    }),
    defineScenario({
      id: "dynamic-array",
      name: "Dynamic array",
      description: "A list of emails with add and remove, using `mode=\"array\"`. Focus moves to the new email, or to the one that takes a removed email's place.",
      controls: [],
      render: () => <DynamicArrayDemo />,
      code: () => ARRAY_CODE,
    }),
    defineScenario({
      id: "all-field-types",
      name: "All field types",
      description: "Every bound field component in one form.",
      controls: [],
      render: () => <AllFieldTypesDemo />,
      code: () => ALL_FIELDS_CODE,
    }),
    defineScenario({
      id: "server-errors",
      name: "Server errors",
      description: "A simulated failed submit: `onSubmitAsync` returns a field error or a form-level error.",
      controls: [],
      render: () => <ServerErrorsDemo />,
      code: () => SERVER_CODE,
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves between fields and the submit button." },
      { key: "Enter", action: "Submits the form from a text field. Focus moves to the first invalid control if validation fails." },
    ],
    aria: [
      "Every field component renders a visible `<label>` linked to the control with `htmlFor` / `id` (RadioGroupField uses a `<legend>`, SliderField uses `aria-labelledby`).",
      "`aria-describedby` on the control lists the description and, when shown, the error message.",
      "Invalid fields get `aria-invalid=\"true\"` on the control and `data-invalid` on `Field`. Errors appear once a field is touched or the form is submitted.",
      "`FieldError` has `role=\"alert\"`, so new field errors are announced.",
      "`form.FormErrors` is an `aria-live=\"assertive\"` region that is always in the DOM, so form-level errors are announced when they appear.",
      "While submitting, `form.SubmitButton` has `aria-disabled=\"true\"` instead of `disabled`, so it keeps focus. `pendingLabel` is announced in a `role=\"status\"` region that is always in the DOM.",
      "TextField's `validatingMessage` renders in a `role=\"status\"` region while async validators run.",
      "The form has `noValidate`, so the browser's own validation bubbles don't compete with the inline errors.",
    ],
    notes: [
      "WCAG 3.3.1 Error Identification: errors are text, tied to their control with `aria-describedby`, not just a red border.",
      "WCAG 3.3.3 Error Suggestion: write messages that say how to fix the value (\"Use at least 8 characters.\"), not just \"Invalid\".",
      "WCAG 2.4.3 Focus Order: after a failed submit focus moves to the first invalid control, or to the form error summary. When a row is added or removed, move focus to a neighbouring control, as the dynamic array example does.",
      "WCAG 4.1.3 Status Messages: pending checks, pending submits and form-level errors are announced without moving focus.",
      "Don't disable the submit button without saying why. `disableWhenInvalid` is off by default; when on, it shows `invalidHint`.",
    ],
  },
})
