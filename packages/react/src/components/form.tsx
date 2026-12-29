"use client"

import { useId, type ComponentProps, type FormEvent, type ReactNode } from "react"
import {
  createFormHook,
  createFormHookContexts,
  useStore,
} from "@tanstack/react-form"
import { cn } from "cn"

import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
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
  FieldSet,
} from "@ctrl-k/lapis-react/components/field"
import { Input } from "@ctrl-k/lapis-react/components/input"
import { RadioGroup, RadioGroupItem } from "@ctrl-k/lapis-react/components/radio-group"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ctrl-k/lapis-react/components/select"
import { Slider } from "@ctrl-k/lapis-react/components/slider"
import { Spinner } from "@ctrl-k/lapis-react/components/spinner"
import { Switch } from "@ctrl-k/lapis-react/components/switch"
import { Textarea } from "@ctrl-k/lapis-react/components/textarea"
import { useFieldSetDisabled } from "@ctrl-k/lapis-react/lib/fieldset-disabled"

/* ------------------------------------------------------------------ */
/* Contexts                                                            */
/* ------------------------------------------------------------------ */

const { fieldContext, formContext, useFieldContext, useFormContext } =
  createFormHookContexts()

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

type FormErrorMessage = { message: string }

/**
 * Turns TanStack Form errors (strings, Standard Schema issues, `{ message }`
 * objects) into the `{ message }[]` shape `FieldError` expects. Anything else
 * (e.g. the per-path issue map a form-level schema stores) is dropped.
 */
function normalizeErrors(errors: readonly unknown[] | undefined): FormErrorMessage[] {
  const out: FormErrorMessage[] = []
  for (const error of errors ?? []) {
    if (typeof error === "string" && error) out.push({ message: error })
    else if (Array.isArray(error)) out.push(...normalizeErrors(error))
    else if (
      error &&
      typeof error === "object" &&
      "message" in error &&
      typeof error.message === "string"
    ) {
      out.push({ message: error.message })
    } else if (
      error &&
      typeof error === "object" &&
      "form" in error &&
      typeof error.form === "string"
    ) {
      // `{ form }` returned without `fields` is stored as-is by TanStack.
      out.push({ message: error.form })
    }
  }
  return [...new Map(out.map((e) => [e.message, e])).values()]
}

const FOCUSABLE =
  'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'

function isFocusable(el: Element): el is HTMLElement {
  return el instanceof HTMLElement && el.matches(FOCUSABLE) && !el.matches(":disabled") && !el.closest("[inert]")
}

/**
 * Moves focus to the first control marked `aria-invalid="true"` inside `root`
 * (or its first focusable descendant, for groups such as RadioGroup). Falls
 * back to the form-level error summary (`[data-slot=form-errors]`).
 * Returns the focused element, if any.
 */
function focusFirstInvalid(root: ParentNode): HTMLElement | null {
  for (const el of root.querySelectorAll('[aria-invalid="true"]')) {
    if (el.closest('[aria-hidden="true"]')) continue
    const target = isFocusable(el)
      ? el
      : Array.from(el.querySelectorAll(FOCUSABLE)).find(isFocusable)
    if (target) {
      target.focus()
      return target
    }
  }
  const summary = root.querySelector<HTMLElement>('[data-slot="form-errors"] [role="alert"]')
  if (summary) {
    summary.focus()
    return summary
  }
  return null
}

function useFieldIds(name: string) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const id = `${name.replace(/[^a-zA-Z0-9_-]+/g, "-")}-${reactId}`
  return {
    id,
    labelId: `${id}-label`,
    descriptionId: `${id}-description`,
    errorId: `${id}-error`,
  }
}

type AnyFieldApi = ReturnType<typeof useFieldContext<unknown>>

/**
 * TanStack Form drops a field's submit errors on the next change whenever no
 * change validator fails, so with only an `onSubmit` schema an error vanished
 * while the value was still invalid. After the first submit attempt, re-run the
 * synchronous submit validators instead, so a submit error stays until the
 * value is valid ("revalidate after submit"). Async submit validators (server
 * checks) are not re-run, so their errors clear on change.
 */
function revalidateAfterSubmit(field: AnyFieldApi) {
  const form = field.form
  if (form.state.submissionAttempts === 0) return
  if (!form.options.validators?.onSubmit && !field.options.validators?.onSubmit) return
  const { fieldsErrorMap } = form.validateSync("submit")
  const fromForm = (fieldsErrorMap as Record<string, Parameters<AnyFieldApi["validateSync"]>[1]>)[field.name]
  field.validateSync("submit", fromForm ?? {})
}

/**
 * Runs the field's blur handling but keeps its and the form's submit errors.
 * TanStack Form clears those on blur too, although no value changed: a server
 * error vanished as soon as focus moved from the input to the error summary.
 */
function blurKeepingSubmitErrors(field: AnyFieldApi) {
  const { form } = field
  const formError = form.state.errorMap.onSubmit
  // `field.state` is the last render's snapshot, so read the store.
  const { errorMap, errorSourceMap } = field.store.state.meta
  field.handleBlur()
  if (formError && !form.state.errorMap.onSubmit) {
    form.baseStore.setState((prev) => ({ ...prev, errorMap: { ...prev.errorMap, onSubmit: formError } }))
  }
  if (errorMap.onSubmit && !field.store.state.meta.errorMap.onSubmit) {
    field.setMeta((prev) => ({
      ...prev,
      errorMap: { ...prev.errorMap, onSubmit: errorMap.onSubmit },
      errorSourceMap: { ...prev.errorSourceMap, onSubmit: errorSourceMap.onSubmit },
    }))
  }
}

/**
 * `handleChange`/`handleBlur` for the field in context that keep submit errors:
 * sync ones until the value is valid (see `revalidateAfterSubmit`), async ones
 * until the next change or submit. Use them instead of
 * `field.handleChange`/`field.handleBlur` in custom bound fields.
 */
function useFieldHandlers<TValue>() {
  const field = useFieldContext<TValue>()
  return {
    handleChange: (value: TValue) => {
      field.handleChange(value)
      revalidateAfterSubmit(field as AnyFieldApi)
    },
    handleBlur: () => blurKeepingSubmitErrors(field as AnyFieldApi),
  }
}

/** Shared state for every bound field: ids, invalid flag, normalized errors, aria wiring. */
function useFieldState<TValue>(description: ReactNode | undefined) {
  const field = useFieldContext<TValue>()
  const ids = useFieldIds(field.name)
  const errors = normalizeErrors(field.state.meta.errors)
  const isInvalid = field.state.meta.isTouched && errors.length > 0
  const describedBy =
    [description ? ids.descriptionId : null, isInvalid ? ids.errorId : null]
      .filter(Boolean)
      .join(" ") || undefined
  // A FieldSet disables the control by itself; this dims the label with it.
  const fieldSetDisabled = useFieldSetDisabled()
  return { field, ...ids, errors, isInvalid, describedBy, fieldSetDisabled, ...useFieldHandlers<TValue>() }
}

/** Common props of every bound field component. */
interface BoundFieldProps {
  /** Visible label. Required: every control needs one. */
  label: ReactNode
  /** Helper text, linked with `aria-describedby`. */
  description?: ReactNode
  /** Layout of the wrapping `Field`. */
  orientation?: ComponentProps<typeof Field>["orientation"]
  /** Class for the wrapping `Field`. */
  fieldClassName?: string
}

type ControlledOmit = "id" | "name" | "value" | "defaultValue" | "onChange" | "onBlur"

/* ------------------------------------------------------------------ */
/* Field components (bound with `form.AppField`)                       */
/* ------------------------------------------------------------------ */

type TextFieldProps = BoundFieldProps &
  Omit<ComponentProps<typeof Input>, ControlledOmit> & {
    /** Shown in a polite live region while async validators run. */
    validatingMessage?: ReactNode
  }

/** `Input` bound to a `string` field. */
function TextField({
  label,
  description,
  orientation,
  fieldClassName,
  validatingMessage,
  ...props
}: TextFieldProps) {
  const { field, handleChange, handleBlur, id, descriptionId, errorId, errors, isInvalid, describedBy, fieldSetDisabled } =
    useFieldState<string>(description)
  const isValidating = field.state.meta.isValidating
  return (
    <Field
      orientation={orientation}
      data-invalid={isInvalid || undefined}
      data-disabled={fieldSetDisabled || props.disabled || undefined}
      className={fieldClassName}
    >
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        name={field.name}
        value={field.state.value ?? ""}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
        aria-invalid={isInvalid || undefined}
        aria-describedby={describedBy}
        {...props}
      />
      {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
      {validatingMessage !== undefined && (
        <FieldDescription
          role="status"
          data-slot="field-validating"
          className={cn("flex items-center gap-1.5", !isValidating && "sr-only")}
        >
          {isValidating && (
            <>
              <Spinner aria-hidden="true" role="presentation" aria-label={undefined} />
              {validatingMessage}
            </>
          )}
        </FieldDescription>
      )}
      {isInvalid && <FieldError id={errorId} errors={errors} />}
    </Field>
  )
}

type TextareaFieldProps = BoundFieldProps & Omit<ComponentProps<typeof Textarea>, ControlledOmit>

/** `Textarea` bound to a `string` field. */
function TextareaField({
  label,
  description,
  orientation,
  fieldClassName,
  ...props
}: TextareaFieldProps) {
  const { field, handleChange, handleBlur, id, descriptionId, errorId, errors, isInvalid, describedBy, fieldSetDisabled } =
    useFieldState<string>(description)
  return (
    <Field
      orientation={orientation}
      data-invalid={isInvalid || undefined}
      data-disabled={fieldSetDisabled || props.disabled || undefined}
      className={fieldClassName}
    >
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        name={field.name}
        value={field.state.value ?? ""}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
        aria-invalid={isInvalid || undefined}
        aria-describedby={describedBy}
        {...props}
      />
      {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
      {isInvalid && <FieldError id={errorId} errors={errors} />}
    </Field>
  )
}

type CheckboxFieldProps = Omit<BoundFieldProps, "orientation"> &
  Omit<ComponentProps<typeof Checkbox>, ControlledOmit | "checked" | "defaultChecked" | "onCheckedChange">

/** `Checkbox` bound to a `boolean` field. Label and description sit beside it. */
function CheckboxField({ label, description, fieldClassName, ...props }: CheckboxFieldProps) {
  const { field, handleChange, handleBlur, id, descriptionId, errorId, errors, isInvalid, describedBy, fieldSetDisabled } =
    useFieldState<boolean>(description)
  return (
    <Field
      orientation="horizontal"
      data-invalid={isInvalid || undefined}
      data-disabled={fieldSetDisabled || props.disabled || undefined}
      className={fieldClassName}
    >
      <Checkbox
        id={id}
        name={field.name}
        checked={!!field.state.value}
        onCheckedChange={(checked) => handleChange(checked)}
        onBlur={handleBlur}
        aria-invalid={isInvalid || undefined}
        aria-describedby={describedBy}
        {...props}
      />
      <FieldContent>
        <FieldLabel htmlFor={id} className="font-normal">
          {label}
        </FieldLabel>
        {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
        {isInvalid && <FieldError id={errorId} errors={errors} />}
      </FieldContent>
    </Field>
  )
}

type SwitchFieldProps = Omit<BoundFieldProps, "orientation"> &
  Omit<ComponentProps<typeof Switch>, ControlledOmit | "checked" | "defaultChecked" | "onCheckedChange">

/** `Switch` bound to a `boolean` field, laid out as a settings row. */
function SwitchField({ label, description, fieldClassName, ...props }: SwitchFieldProps) {
  const { field, handleChange, handleBlur, id, descriptionId, errorId, errors, isInvalid, describedBy, fieldSetDisabled } =
    useFieldState<boolean>(description)
  return (
    <Field
      orientation="horizontal"
      data-invalid={isInvalid || undefined}
      data-disabled={fieldSetDisabled || props.disabled || undefined}
      className={fieldClassName}
    >
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
        {isInvalid && <FieldError id={errorId} errors={errors} />}
      </FieldContent>
      <Switch
        id={id}
        name={field.name}
        checked={!!field.state.value}
        onCheckedChange={(checked) => handleChange(checked)}
        onBlur={handleBlur}
        aria-invalid={isInvalid || undefined}
        aria-describedby={describedBy}
        {...props}
      />
    </Field>
  )
}

/** An option of `SelectField` / `RadioGroupField`. */
interface FieldOption {
  value: string
  label: ReactNode
  disabled?: boolean
}

type SelectFieldProps = BoundFieldProps &
  Omit<ComponentProps<typeof SelectTrigger>, ControlledOmit> & {
    options: readonly FieldOption[]
    /** Shown while nothing is selected (field value `""`). */
    placeholder?: string
    disabled?: boolean
  }

/** `Select` bound to a `string` field; `""` means nothing selected. */
function SelectField({
  label,
  description,
  orientation,
  fieldClassName,
  options,
  placeholder = "Select an option",
  disabled,
  className,
  ...props
}: SelectFieldProps) {
  const { field, handleChange, handleBlur, id, descriptionId, errorId, errors, isInvalid, describedBy, fieldSetDisabled } =
    useFieldState<string>(description)
  const items = [{ value: null, label: placeholder }, ...options]
  return (
    <Field
      orientation={orientation}
      data-invalid={isInvalid || undefined}
      data-disabled={fieldSetDisabled || disabled || undefined}
      className={fieldClassName}
    >
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        items={items}
        name={field.name}
        disabled={disabled}
        value={field.state.value || null}
        onValueChange={(value) => handleChange((value as string | null) ?? "")}
        onOpenChange={(open) => {
          if (!open) handleBlur()
        }}
      >
        <SelectTrigger
          id={id}
          aria-invalid={isInvalid || undefined}
          aria-describedby={describedBy}
          className={cn("w-full", className)}
          {...props}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
      {isInvalid && <FieldError id={errorId} errors={errors} />}
    </Field>
  )
}

type RadioGroupFieldProps = Omit<BoundFieldProps, "orientation"> &
  Omit<ComponentProps<typeof RadioGroup>, ControlledOmit | "onValueChange"> & {
    options: readonly FieldOption[]
  }

/** `RadioGroup` in a `FieldSet` (label → legend) bound to a `string` field. */
function RadioGroupField({
  label,
  description,
  fieldClassName,
  options,
  disabled,
  ...props
}: RadioGroupFieldProps) {
  const { field, handleChange, handleBlur, id, labelId, descriptionId, errorId, errors, isInvalid, describedBy, fieldSetDisabled } =
    useFieldState<string>(description)
  return (
    <FieldSet
      data-invalid={isInvalid || undefined}
      data-disabled={fieldSetDisabled || disabled || undefined}
      className={fieldClassName}
    >
      <FieldLegend
        id={labelId}
        variant="label"
        className={cn((fieldSetDisabled || disabled) && "opacity-60")}
      >
        {label}
      </FieldLegend>
      {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
      <RadioGroup
        name={field.name}
        value={field.state.value ?? ""}
        onValueChange={(value) => handleChange(value as string)}
        onBlur={handleBlur}
        disabled={disabled}
        aria-labelledby={labelId}
        aria-describedby={describedBy}
        {...props}
      >
        {options.map((option) => (
          <Field
            key={option.value}
            orientation="horizontal"
            data-invalid={isInvalid || undefined}
            data-disabled={fieldSetDisabled || disabled || option.disabled || undefined}
          >
            <RadioGroupItem
              id={`${id}-${option.value}`}
              value={option.value}
              disabled={option.disabled}
              aria-invalid={isInvalid || undefined}
            />
            <FieldLabel htmlFor={`${id}-${option.value}`} className="font-normal">
              {option.label}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
      {isInvalid && <FieldError id={errorId} errors={errors} />}
    </FieldSet>
  )
}

type SliderFieldProps = BoundFieldProps &
  Omit<ComponentProps<typeof Slider>, ControlledOmit | "onValueChange" | "onValueCommitted"> & {
    /** Formats the value shown next to the label. */
    formatValue?: (value: number) => ReactNode
  }

/** Single-thumb `Slider` bound to a `number` field. The label names the thumb via `aria-labelledby`. */
function SliderField({
  label,
  description,
  orientation,
  fieldClassName,
  formatValue = String,
  ...props
}: SliderFieldProps) {
  const { field, handleChange, handleBlur, labelId, descriptionId, errorId, errors, isInvalid, describedBy, fieldSetDisabled } =
    useFieldState<number>(description)
  return (
    <Field
      orientation={orientation}
      data-invalid={isInvalid || undefined}
      data-disabled={fieldSetDisabled || props.disabled || undefined}
      className={fieldClassName}
    >
      <div className="flex items-center justify-between gap-2">
        <FieldLabel id={labelId}>{label}</FieldLabel>
        <output aria-hidden="true" className="text-sm text-muted-foreground tabular-nums group-data-[disabled=true]/field:opacity-60">
          {formatValue(field.state.value)}
        </output>
      </div>
      <Slider
        name={field.name}
        value={field.state.value}
        onValueChange={(value) => handleChange(Array.isArray(value) ? value[0] : value)}
        onValueCommitted={() => handleBlur()}
        aria-labelledby={labelId}
        aria-describedby={describedBy}
        aria-invalid={isInvalid || undefined}
        {...props}
      />
      {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
      {isInvalid && <FieldError id={errorId} errors={errors} />}
    </Field>
  )
}

/* ------------------------------------------------------------------ */
/* Form components (rendered inside `form.AppForm`)                    */
/* ------------------------------------------------------------------ */

type FormProps = Omit<ComponentProps<"form">, "onSubmit"> & {
  /** Move focus to the first invalid control after a failed submit. Default `true`. */
  focusOnInvalid?: boolean
  /** Class for the inner `FieldGroup`. */
  groupClassName?: string
}

/**
 * `<form noValidate>` wired to the form in context (`form.AppForm`): submits
 * through `form.handleSubmit()` and, if validation fails, focuses the first
 * invalid control. Children are laid out in a `FieldGroup`.
 */
function Form({ children, focusOnInvalid = true, groupClassName, ...props }: FormProps) {
  const form = useFormContext()
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (form.state.isSubmitting) return
    const element = event.currentTarget
    await form.handleSubmit()
    if (focusOnInvalid && !form.state.isValid) {
      // Wait for React to commit the invalid state before looking for it.
      setTimeout(() => focusFirstInvalid(element), 0)
    }
  }
  return (
    <form data-slot="form" noValidate onSubmit={handleSubmit} {...props}>
      <FieldGroup className={groupClassName}>{children}</FieldGroup>
    </form>
  )
}

type SubmitButtonProps = Omit<ComponentProps<typeof Button>, "type"> & {
  /**
   * Label while `isSubmitting`, also announced in a `role="status"` region.
   * Without it the button keeps `children` and "Submitting…" is announced.
   */
  pendingLabel?: ReactNode
  /**
   * Disable while the form is invalid (`!canSubmit`). Off by default: a
   * disabled button gives no feedback, so pair it with `invalidHint`.
   */
  disableWhenInvalid?: boolean
  /** Visible explanation shown while disabled by `disableWhenInvalid`. */
  invalidHint?: ReactNode
}

/**
 * Submit button: shows a `Spinner` and blocks further submits while submitting.
 * It uses `aria-disabled` for that, since native `disabled` would drop focus.
 */
function SubmitButton({
  children,
  pendingLabel,
  disableWhenInvalid = false,
  invalidHint = "Complete the required fields to continue.",
  disabled,
  className,
  onClick,
  ...props
}: SubmitButtonProps) {
  const form = useFormContext()
  // A form-level submit error alone (e.g. "server unreachable") must not block a retry.
  const canSubmit = useStore(
    form.store,
    (s) => s.canSubmit || (s.isFieldsValid && s.errors.length === 1 && !!s.errorMap.onSubmit)
  )
  const isSubmitting = useStore(form.store, (s) => s.isSubmitting)
  const hintId = `${useId()}-hint`
  const blocked = disableWhenInvalid && !canSubmit && !isSubmitting
  return (
    <>
      <span role="status" data-slot="submit-status" className="sr-only">
        {isSubmitting && (pendingLabel ?? "Submitting…")}
      </span>
      <Button
        type="submit"
        data-slot="submit-button"
        disabled={disabled || blocked}
        aria-disabled={isSubmitting || undefined}
        aria-describedby={blocked ? hintId : undefined}
        className={className}
        onClick={(event) => {
          // Also covers Enter in a field, which clicks the submit button.
          if (form.state.isSubmitting) event.preventDefault()
          else onClick?.(event)
        }}
        {...props}
      >
        {isSubmitting && <Spinner data-icon="inline-start" aria-hidden="true" role="presentation" aria-label={undefined} />}
        {isSubmitting ? (pendingLabel ?? children) : children}
      </Button>
      {blocked && <FieldDescription id={hintId}>{invalidHint}</FieldDescription>}
    </>
  )
}

type FormErrorsProps = Omit<ComponentProps<"div">, "children"> & {
  /** Heading of the error summary. */
  title?: ReactNode
}

/**
 * Form-level errors (e.g. from `onSubmitAsync` returning `{ form: "..." }`)
 * in a destructive `Alert`. The wrapper is always rendered as a live region so
 * screen readers announce errors when they appear.
 */
function FormErrors({ title = "Couldn't submit the form", className, ...props }: FormErrorsProps) {
  const form = useFormContext()
  const rawErrors = useStore(form.store, (s) => s.errors)
  const errors = normalizeErrors(rawErrors)
  return (
    <div data-slot="form-errors" aria-live="assertive" aria-atomic="true" className={cn("empty:sr-only", className)} {...props}>
      {errors.length > 0 && (
        <Alert variant="destructive" tabIndex={-1} className="outline-none">
          <AlertTitle>{title}</AlertTitle>
          <AlertDescription>
            {errors.length === 1 ? (
              errors[0].message
            ) : (
              <ul className="ml-4 flex list-disc flex-col gap-1">
                {errors.map((e) => (
                  <li key={e.message}>{e.message}</li>
                ))}
              </ul>
            )}
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}

/** Alias of `FormErrors`. */
const FormMessage = FormErrors

/* ------------------------------------------------------------------ */
/* Hook                                                                */
/* ------------------------------------------------------------------ */

const fieldComponents = {
  TextField,
  TextareaField,
  CheckboxField,
  SwitchField,
  SelectField,
  RadioGroupField,
  SliderField,
}

const formComponents = {
  Form,
  SubmitButton,
  FormErrors,
}

/**
 * `useForm` is TanStack's `useAppForm` with Lapis components attached:
 * `form.AppField` children get `field.TextField`, `field.SelectField`, ...;
 * inside `form.AppForm` you get `form.Form`, `form.SubmitButton` and `form.FormErrors`.
 */
const {
  useAppForm: useForm,
  withForm,
  withFieldGroup,
  useTypedAppFormContext,
} = createFormHook({
  fieldContext,
  formContext,
  fieldComponents,
  formComponents,
})

export {
  useForm,
  withForm,
  withFieldGroup,
  useTypedAppFormContext,
  fieldContext,
  formContext,
  useFieldContext,
  useFieldHandlers,
  useFormContext,
  normalizeErrors,
  focusFirstInvalid,
  Form,
  FormErrors,
  FormMessage,
  SubmitButton,
  TextField,
  TextareaField,
  CheckboxField,
  SwitchField,
  SelectField,
  RadioGroupField,
  SliderField,
}
export type {
  BoundFieldProps,
  FieldOption,
  FormErrorMessage,
  FormProps,
  FormErrorsProps,
  SubmitButtonProps,
  TextFieldProps,
  TextareaFieldProps,
  CheckboxFieldProps,
  SwitchFieldProps,
  SelectFieldProps,
  RadioGroupFieldProps,
  SliderFieldProps,
}
