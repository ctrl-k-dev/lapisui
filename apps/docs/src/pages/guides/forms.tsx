import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Code } from "@ctrl-k/lapis-react/components/code"
import { ButtonLink } from "@/components/button-link"
import { BulletList, DocPage, DocSection, InlineCode, Prose } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"

const INSTALL = `# @tanstack/react-form comes with @ctrl-k/lapis. Add zod (or any Standard Schema library) for schemas.
pnpm add zod`

const BASIC = `import { z } from "zod"
import { Field, useForm } from "@ctrl-k/lapis"

const schema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
})

export function SignInForm() {
  const form = useForm({
    defaultValues: { email: "", password: "" },
    validators: { onBlur: schema },
    onSubmit: async ({ value }) => {
      await signIn(value) // value is typed { email: string; password: string }
    },
  })

  return (
    <form.AppForm>
      <form.Form aria-label="Sign in">
        <form.FormErrors />
        <form.AppField
          name="email"
          children={(field) => <field.TextField label="Email" type="email" autoComplete="email" />}
        />
        <form.AppField
          name="password"
          children={(field) => <field.TextField label="Password" type="password" autoComplete="current-password" />}
        />
        <Field orientation="horizontal">
          <form.SubmitButton pendingLabel="Signing in…">Sign in</form.SubmitButton>
        </Field>
      </form.Form>
    </form.AppForm>
  )
}`

const FIELD_LEVEL = `<form.AppField
  name="username"
  validators={{
    onChange: z.string().min(3, "Use at least 3 characters."),
    onChangeAsyncDebounceMs: 300,
    onChangeAsync: async ({ value }) =>
      (await isUsernameTaken(value)) ? "That username is taken." : undefined,
  }}
  children={(field) => (
    <field.TextField
      label="Username"
      autoComplete="username"
      validatingMessage="Checking availability…"
    />
  )}
/>`

const ARRAYS = `<form.AppField
  name="emails"
  mode="array"
  children={(field) => (
    <FieldSet>
      <FieldLegend variant="label">Invite teammates</FieldLegend>
      {field.state.value.map((_, index) => (
        <form.AppField
          key={index}
          name={\`emails[\${index}].address\`}
          children={(item) => <item.TextField label={\`Email \${index + 1}\`} type="email" />}
        />
      ))}
      <Button type="button" variant="outline" onClick={() => field.pushValue({ address: "" })}>
        Add email
      </Button>
    </FieldSet>
  )}
/>`

const SERVER = `const form = useForm({
  defaultValues: { email: "", password: "" },
  validators: {
    onSubmitAsync: async ({ value }) => {
      const error = await createAccount(value)
      if (!error) return undefined
      // form → form.FormErrors, fields → each field's FieldError
      return { form: error.message, fields: { email: error.emailError } }
    },
  },
})`

const CUSTOM = `import { Field, FieldError, FieldLabel, normalizeErrors } from "@ctrl-k/lapis"

// A one-off control: use form.Field and compose the Field parts yourself.
<form.Field
  name="color"
  children={(field) => {
    const errors = normalizeErrors(field.state.meta.errors)
    const invalid = field.state.meta.isTouched && errors.length > 0
    return (
      <Field data-invalid={invalid || undefined}>
        <FieldLabel htmlFor="color">Brand color</FieldLabel>
        <ColorPicker
          id="color"
          value={field.state.value}
          onChange={field.handleChange}
          onBlur={field.handleBlur}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? "color-error" : undefined}
        />
        {invalid && <FieldError id="color-error" errors={errors} />}
      </Field>
    )
  }}
/>`

export function FormsPage() {
  const meta = pageMeta("/guides/forms")
  useDocumentTitle("Forms", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Getting started</Badge>}
        title="Forms"
        description="Lapis uses TanStack Form for state and validation. The form component binds it to Field, labels and errors, so a typed, accessible form takes a few lines."
      />

      <DocSection id="why" title="Why TanStack Form">
        <BulletList>
          <li>
            <strong>Type-safe names and values.</strong> <InlineCode>name</InlineCode> is checked
            against <InlineCode>defaultValues</InlineCode>, including nested paths such as{" "}
            <InlineCode>emails[0].address</InlineCode>, and <InlineCode>onSubmit</InlineCode>{" "}
            receives typed values.
          </li>
          <li>
            <strong>Validation where you need it.</strong> Validators can run on change, blur or
            submit, at the form or field level, sync or async with debounce. zod, Valibot and
            ArkType schemas work directly through Standard Schema.
          </li>
          <li>
            <strong>Fine-grained updates.</strong> Each field subscribes to its own slice of state,
            so typing in one field doesn't re-render the whole form.
          </li>
          <li>
            <strong>Headless.</strong> It renders nothing itself, so Lapis supplies the markup and
            the accessibility wiring.
          </li>
        </BulletList>
      </DocSection>

      <DocSection id="setup" title="Setup">
        <Prose>
          <p>
            The form module (<InlineCode>@ctrl-k/lapis/form</InlineCode>, also exported from{" "}
            <InlineCode>@ctrl-k/lapis</InlineCode>) calls TanStack's{" "}
            <InlineCode>createFormHook</InlineCode> with the Lapis components and exports the result
            as <InlineCode>useForm</InlineCode> and <InlineCode>withForm</InlineCode>. You don't need
            to create your own contexts.
          </p>
        </Prose>
        <Code code={INSTALL} language="bash" label="Install zod" />
      </DocSection>

      <DocSection
        id="pattern"
        title="useForm and AppField"
        description="Create the form, wrap it in form.AppForm, and render each value with form.AppField."
      >
        <Code code={BASIC} language="tsx" label="Sign-in form" />
        <BulletList>
          <li>
            <InlineCode>form.Form</InlineCode> renders <InlineCode>{"<form noValidate>"}</InlineCode>{" "}
            with a <InlineCode>FieldGroup</InlineCode> inside, calls{" "}
            <InlineCode>form.handleSubmit()</InlineCode> and focuses the first invalid control if
            validation fails.
          </li>
          <li>
            Field components: <InlineCode>TextField</InlineCode>,{" "}
            <InlineCode>TextareaField</InlineCode>, <InlineCode>SelectField</InlineCode>,{" "}
            <InlineCode>RadioGroupField</InlineCode>, <InlineCode>CheckboxField</InlineCode>,{" "}
            <InlineCode>SwitchField</InlineCode> and <InlineCode>SliderField</InlineCode>. Each takes{" "}
            <InlineCode>label</InlineCode>, an optional <InlineCode>description</InlineCode>, and the
            props of the underlying control.
          </li>
          <li>
            Form components inside <InlineCode>form.AppForm</InlineCode>:{" "}
            <InlineCode>form.Form</InlineCode>, <InlineCode>form.SubmitButton</InlineCode> and{" "}
            <InlineCode>form.FormErrors</InlineCode>.
          </li>
          <li>
            Split large forms with <InlineCode>withForm</InlineCode>; the child gets a fully typed{" "}
            <InlineCode>form</InlineCode> prop.
          </li>
        </BulletList>
      </DocSection>

      <DocSection
        id="validation"
        title="Validation with zod"
        description="Put a schema on the form, or validators on a single field."
      >
        <BulletList>
          <li>
            <InlineCode>{"validators: { onSubmit: schema }"}</InlineCode> validates when the form is
            submitted. <InlineCode>onBlur</InlineCode> checks a field when it loses
            focus; <InlineCode>onChange</InlineCode> checks while typing.
          </li>
          <li>
            Errors are shown once a field is touched. Submitting touches every field, so all errors
            appear together.
          </li>
          <li>
            After a submit attempt, the field components re-check the{" "}
            <InlineCode>onSubmit</InlineCode> schema on change. An error stays until the
            value is valid, and comes back if it becomes invalid again. You don&apos;t need an extra{" "}
            <InlineCode>onBlur</InlineCode> schema for that.
          </li>
          <li>
            Write messages that say how to fix the value: "Use at least 8 characters.", not
            "Invalid".
          </li>
        </BulletList>
      </DocSection>

      <DocSection
        id="async"
        title="Async validation"
        description="Debounced server checks, such as username availability."
      >
        <Code code={FIELD_LEVEL} language="tsx" label="Async field validator" />
        <Prose>
          <p>
            Sync validators run first; the async one runs only once they pass.{" "}
            <InlineCode>validatingMessage</InlineCode> is shown with a spinner in a{" "}
            <InlineCode>role="status"</InlineCode> region while the check is pending.
          </p>
        </Prose>
      </DocSection>

      <DocSection id="arrays" title="Arrays" description="Repeatable rows with mode=&quot;array&quot;.">
        <Code code={ARRAYS} language="tsx" label="Array field" />
        <Prose>
          <p>
            Array fields add <InlineCode>pushValue</InlineCode>, <InlineCode>removeValue</InlineCode>,{" "}
            <InlineCode>insertValue</InlineCode>, <InlineCode>moveValue</InlineCode> and{" "}
            <InlineCode>swapValues</InlineCode>. Give each remove button a name that says which row
            it removes, e.g. <InlineCode>aria-label="Remove email 2"</InlineCode>.
          </p>
        </Prose>
      </DocSection>

      <DocSection id="server-errors" title="Server errors">
        <Code code={SERVER} language="tsx" label="Server errors from onSubmitAsync" />
        <Prose>
          <p>
            Return <InlineCode>{"{ form, fields }"}</InlineCode> from{" "}
            <InlineCode>onSubmitAsync</InlineCode>. Include <InlineCode>fields</InlineCode> even when
            it's empty, or TanStack stores the whole object as the form error. These errors stay
            when focus moves, and clear when a value changes or the form is submitted again.
          </p>
        </Prose>
      </DocSection>

      <DocSection id="custom" title="Custom controls">
        <Code code={CUSTOM} language="tsx" label="Custom control with form.Field" />
        <Prose>
          <p>
            A reusable control rendered inside <InlineCode>form.AppField</InlineCode> can call{" "}
            <InlineCode>useFieldHandlers()</InlineCode> for <InlineCode>handleChange</InlineCode> and{" "}
            <InlineCode>handleBlur</InlineCode>. They keep submit errors in place on blur, as
            the built-in fields do.
          </p>
        </Prose>
      </DocSection>

      <DocSection id="accessibility" title="Accessibility checklist">
        <BulletList>
          <li>
            <strong>Label every control.</strong> Each field component requires a visible{" "}
            <InlineCode>label</InlineCode>. Placeholders aren't labels.
          </li>
          <li>
            <strong>Link errors to controls.</strong> Field components set{" "}
            <InlineCode>aria-invalid</InlineCode> and put the error's id in{" "}
            <InlineCode>aria-describedby</InlineCode>. In custom controls, do the same.
          </li>
          <li>
            <strong>Don't disable submit without saying why.</strong> A disabled button can't be
            focused and gives no feedback. Let people submit and show the errors;{" "}
            <InlineCode>disableWhenInvalid</InlineCode> is off by default and shows a hint when on.
          </li>
          <li>
            <strong>Announce form-level errors.</strong> Render{" "}
            <InlineCode>form.FormErrors</InlineCode>: it is an always-present{" "}
            <InlineCode>aria-live</InlineCode> region, so errors are read out when they appear.
          </li>
          <li>
            <strong>Focus the first invalid field on submit.</strong>{" "}
            <InlineCode>form.Form</InlineCode> does this by default (
            <InlineCode>focusOnInvalid</InlineCode>). For custom forms, call{" "}
            <InlineCode>focusFirstInvalid(formElement)</InlineCode> after{" "}
            <InlineCode>handleSubmit</InlineCode>.
          </li>
        </BulletList>
        <div>
          <ButtonLink to="/components/form" variant="outline">
            See the Form component
          </ButtonLink>
        </div>
      </DocSection>
    </DocPage>
  )
}
