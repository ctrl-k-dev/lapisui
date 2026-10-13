import { useId, useState } from "react"
import { ArrowLeftIcon, EyeIcon, EyeOffIcon, GemIcon, MailCheckIcon } from "lucide-react"
import { z } from "zod"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@ctrl-k/lapis-react/components/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@ctrl-k/lapis-react/components/empty"
import { Field, FieldDescription, FieldError, FieldLabel, FieldSeparator } from "@ctrl-k/lapis-react/components/field"
import { normalizeErrors, useFieldContext, useForm } from "@ctrl-k/lapis-react/components/form"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@ctrl-k/lapis-react/components/input-group"
import { toast } from "@ctrl-k/lapis-react/components/toast"

type View = "sign-in" | "sign-up" | "forgot" | "sent"

const DEMO_PASSWORD = "correct-horse"
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const emailField = z.email("Enter a valid email address, like name@example.com.")
const signInSchema = z.object({ email: emailField, password: z.string().min(1, "Enter your password.") })
const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name."),
  email: emailField,
  password: z.string().min(8, "Use at least 8 characters."),
  terms: z.literal(true, "Accept the terms to create an account."),
})
const forgotSchema = z.object({ email: emailField })

/** Monochrome brand marks (lucide has no brand icons). */
function GitHubMark() {
  return (
    <svg data-icon="inline-start" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  )
}
function GoogleMark() {
  return (
    <svg data-icon="inline-start" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.85 3.19-1.79 4.13-1.15 1.15-2.93 2.4-6.05 2.4-4.83 0-8.6-3.89-8.6-8.72s3.77-8.72 8.6-8.72c2.6 0 4.51 1.03 5.91 2.35l2.31-2.31C18.75 1.44 16.13 0 12.48 0 5.87 0 .31 5.39.31 12s5.56 12 12.17 12c3.57 0 6.27-1.17 8.37-3.36 2.16-2.16 2.84-5.21 2.84-7.67 0-.76-.05-1.47-.17-2.05H12.48z" />
    </svg>
  )
}

/** Password input with a show/hide toggle, bound to the TanStack field in context. */
function PasswordField({ label, description, autoComplete }: { label: string; description?: string; autoComplete: string }) {
  const field = useFieldContext<string>()
  const [visible, setVisible] = useState(false)
  const id = useId()
  const errors = normalizeErrors(field.state.meta.errors)
  const invalid = field.state.meta.isTouched && errors.length > 0
  return (
    <Field data-invalid={invalid || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputGroup>
        <InputGroupInput
          id={id}
          name={field.name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={field.state.value}
          onChange={(event) => field.handleChange(event.target.value)}
          onBlur={field.handleBlur}
          aria-invalid={invalid || undefined}
          aria-describedby={[description && `${id}-description`, invalid && `${id}-error`].filter(Boolean).join(" ") || undefined}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible} onClick={() => setVisible((v) => !v)}>
            {visible ? <EyeOffIcon /> : <EyeIcon />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {description && <FieldDescription id={`${id}-description`}>{description}</FieldDescription>}
      {invalid && <FieldError id={`${id}-error`} errors={errors} />}
    </Field>
  )
}

function SocialButtons({ action }: { action: string }) {
  const social = (provider: string) => () => toast.add({ title: `${action} with ${provider}`, description: "This demo doesn't leave the page." })
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Button variant="outline" onClick={social("GitHub")}>
        <GitHubMark />
        GitHub
      </Button>
      <Button variant="outline" onClick={social("Google")}>
        <GoogleMark />
        Google
      </Button>
    </div>
  )
}

function SignIn({ go }: { go: (view: View) => void }) {
  const form = useForm({
    defaultValues: { email: "olivia@northwind.shop", password: "" },
    validators: {
      // onBlur too, so an error stays put (and keeps the layout still) once shown.
      onBlur: signInSchema,
      onSubmit: signInSchema,
      onSubmitAsync: async ({ value }) => {
        await wait(500)
        return value.password === DEMO_PASSWORD ? undefined : { form: "That email and password don't match. Check them, or reset your password.", fields: {} }
      },
    },
    onSubmit: () => toast.add({ title: "Signed in", description: "Welcome back, Olivia.", type: "success" }),
  })
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>
          <h1>Sign in to Northwind</h1>
        </CardTitle>
        <CardDescription>Use your work email or a connected account.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <SocialButtons action="Sign in" />
        <FieldSeparator>or</FieldSeparator>
        <form.AppForm>
          <form.Form aria-label="Sign in">
            <form.FormErrors title="Couldn't sign you in" />
            <form.AppField name="email">{(field) => <field.TextField label="Email" type="email" autoComplete="email" />}</form.AppField>
            <form.AppField name="password">{() => <PasswordField label="Password" autoComplete="current-password" description={`Demo: the password is “${DEMO_PASSWORD}”.`} />}</form.AppField>
            <Field>
              <form.SubmitButton pendingLabel="Signing in…">Sign in</form.SubmitButton>
              <Button type="button" variant="link" onClick={() => go("forgot")}>
                Forgot your password?
              </Button>
            </Field>
          </form.Form>
        </form.AppForm>
      </CardContent>
      <CardFooter className="justify-center">
        <p className="flex flex-wrap items-center justify-center gap-1 text-sm text-muted-foreground">
          New to Northwind?
          <Button variant="link" size="sm" onClick={() => go("sign-up")}>
            Create an account
          </Button>
        </p>
      </CardFooter>
    </Card>
  )
}

function SignUp({ go }: { go: (view: View) => void }) {
  const form = useForm({
    defaultValues: { name: "", email: "", password: "", terms: false },
    validators: {
      onBlur: signUpSchema,
      onSubmit: signUpSchema,
    },
    onSubmit: async () => {
      await wait(500)
      go("sent")
    },
  })
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>
          <h1>Create your account</h1>
        </CardTitle>
        <CardDescription>Free for 14 days. No card needed.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <SocialButtons action="Sign up" />
        <FieldSeparator>or</FieldSeparator>
        <form.AppForm>
          <form.Form aria-label="Create account">
            <form.AppField name="name">{(field) => <field.TextField label="Full name" autoComplete="name" />}</form.AppField>
            <form.AppField name="email">{(field) => <field.TextField label="Work email" type="email" autoComplete="email" />}</form.AppField>
            <form.AppField name="password">{() => <PasswordField label="Password" autoComplete="new-password" description="At least 8 characters." />}</form.AppField>
            <form.AppField name="terms">{(field) => <field.CheckboxField label="I agree to the terms of service and privacy policy" />}</form.AppField>
            <form.SubmitButton pendingLabel="Creating account…">Create account</form.SubmitButton>
          </form.Form>
        </form.AppForm>
      </CardContent>
      <CardFooter className="justify-center">
        <p className="flex flex-wrap items-center justify-center gap-1 text-sm text-muted-foreground">
          Already have an account?
          <Button variant="link" size="sm" onClick={() => go("sign-in")}>
            Sign in
          </Button>
        </p>
      </CardFooter>
    </Card>
  )
}

function Forgot({ go }: { go: (view: View) => void }) {
  const form = useForm({
    defaultValues: { email: "" },
    validators: { onBlur: forgotSchema, onSubmit: forgotSchema },
    onSubmit: async () => {
      await wait(500)
      go("sent")
    },
  })
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>
          <h1>Reset your password</h1>
        </CardTitle>
        <CardDescription>We'll email you a link to choose a new one.</CardDescription>
      </CardHeader>
      <CardContent>
        <form.AppForm>
          <form.Form aria-label="Reset password">
            <form.AppField name="email">{(field) => <field.TextField label="Email" type="email" autoComplete="email" />}</form.AppField>
            <form.SubmitButton pendingLabel="Sending…">Send reset link</form.SubmitButton>
          </form.Form>
        </form.AppForm>
      </CardContent>
      <CardFooter>
        <Button variant="ghost" onClick={() => go("sign-in")}>
          <ArrowLeftIcon data-icon="inline-start" />
          Back to sign in
        </Button>
      </CardFooter>
    </Card>
  )
}

function Sent({ go }: { go: (view: View) => void }) {
  return (
    <Card className="w-full max-w-sm">
      <CardContent>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MailCheckIcon />
            </EmptyMedia>
            <EmptyTitle role="heading" aria-level={1}>
              Check your email
            </EmptyTitle>
            <EmptyDescription>We sent you a link. It works for 30 minutes. Didn't get it? Check your spam folder.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => go("sign-in")}>
              Back to sign in
            </Button>
          </EmptyContent>
        </Empty>
      </CardContent>
    </Card>
  )
}

export default function AuthExample() {
  const [view, setView] = useState<View>("sign-in")
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-6 bg-muted p-4 sm:p-8">
      <div className="flex items-center gap-2">
        <GemIcon aria-hidden="true" className="size-5 text-primary" />
        <span className="font-heading font-semibold">Northwind</span>
      </div>
      {view === "sign-in" && <SignIn go={setView} />}
      {view === "sign-up" && <SignUp go={setView} />}
      {view === "forgot" && <Forgot go={setView} />}
      {view === "sent" && <Sent go={setView} />}
      <p className="max-w-sm text-center text-xs text-balance text-muted-foreground">
        By continuing you agree to Northwind's terms of service and privacy policy.
      </p>
    </div>
  )
}
