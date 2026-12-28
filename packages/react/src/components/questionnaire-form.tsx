"use client"

import * as React from "react"
import { useStore, type AnyFormApi } from "@tanstack/react-form"
import { cn } from "cn"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { FieldDescription, FieldGroup } from "@ctrl-k/lapis-react/components/field"
import { FormErrors, focusFirstInvalid } from "@ctrl-k/lapis-react/components/form"
import { Progress } from "@ctrl-k/lapis-react/components/progress"
import { Spinner } from "@ctrl-k/lapis-react/components/spinner"

/** A form from Lapis `useForm` (TanStack `useAppForm`). */
type QuestionnaireFormApi = AnyFormApi & {
  AppForm: React.ComponentType<{ children?: React.ReactNode }>
}

interface QuestionnaireReviewItem<TValues> {
  /** Field name, used to read the answer. */
  name: string
  /** Question as shown on the review page; also used in "Change <label>". */
  label: string
  /** Formats the answer. Empty answers show `emptyText` instead. */
  format?: (value: unknown, values: TValues) => React.ReactNode
  /** Extra marker next to the answer, e.g. an unverified AI suggestion. */
  note?: (values: TValues) => React.ReactNode
}

interface QuestionnaireStep<TValues> {
  /** Stable id. `"review"` is reserved. */
  id: string
  /** Heading of the step. With one question per step, phrase it as the question. */
  title: React.ReactNode
  description?: React.ReactNode
  /** Field names on this step. Validated on Continue; the step won't advance while any is invalid. */
  fields?: readonly string[]
  /** Branching: the step is shown only while this returns `true` for the current values. */
  when?: (values: TValues) => boolean
  /** Renders the step's `form.AppField`s. */
  render: () => React.ReactNode
  /** Rows on the review page. Defaults to one row per field, labelled with the field name. */
  review?: readonly QuestionnaireReviewItem<TValues>[]
}

type QuestionnaireFormProps<TValues> = Omit<React.ComponentProps<"div">, "title"> & {
  form: QuestionnaireFormApi
  steps: readonly QuestionnaireStep<TValues>[]
  /** Title of the whole questionnaire (rendered as the page's `h2`). */
  title?: React.ReactNode
  /**
   * `true` (default): one step per page with Back / Continue.
   * `false`: every visible step on one page, then review.
   */
  oneAtATime?: boolean
  /** Add a "Check your answers" page before submitting. Default `true`. */
  review?: boolean
  reviewTitle?: React.ReactNode
  reviewDescription?: React.ReactNode
  /** Text for unanswered questions on the review page. Default "Not provided". */
  emptyText?: React.ReactNode
  /** Show "Step 2 of 4" and a progress bar. Default `true`. */
  showProgress?: boolean
  continueLabel?: React.ReactNode
  backLabel?: React.ReactNode
  /** Use a specific label: "Send application", not "Submit". */
  submitLabel?: React.ReactNode
  pendingLabel?: React.ReactNode
  /** Persist progress. Called with the values each time a step is completed. */
  onAutosave?: (values: TValues, stepId: string) => void
  /** Controlled current step id (`"review"` for the review page). */
  step?: string
  /** Initial step id, e.g. when resuming a saved session. */
  defaultStep?: string
  onStepChange?: (stepId: string) => void
  /** Shown instead of the form after a successful submit. Its container receives focus. */
  success?: React.ReactNode
}

const REVIEW = "review"
const ALL = "__all"

function isEmpty(value: unknown) {
  return value == null || value === "" || (Array.isArray(value) && value.length === 0)
}

function defaultFormat(value: unknown): React.ReactNode {
  if (typeof value === "boolean") return value ? "Yes" : "No"
  if (Array.isArray(value)) return value.join(", ")
  return String(value)
}

function getValue(values: unknown, name: string): unknown {
  return name.split(".").reduce<unknown>((acc, key) => (acc as Record<string, unknown> | undefined)?.[key], values)
}

/**
 * Multi-step questionnaire on Lapis `Form` (TanStack Form): one question per
 * page by default, branching through each step's `when`, a "Check your
 * answers" review with Change links, autosave on every completed step and a
 * progress indicator. Focus moves to the step heading on navigation.
 */
function QuestionnaireForm<TValues = Record<string, unknown>>({
  form,
  steps,
  title,
  oneAtATime = true,
  review = true,
  reviewTitle = "Check your answers",
  reviewDescription,
  emptyText = "Not provided",
  showProgress = true,
  continueLabel = "Continue",
  backLabel = "Back",
  submitLabel = "Submit",
  pendingLabel = "Submitting…",
  onAutosave,
  step: stepProp,
  defaultStep,
  onStepChange,
  success,
  className,
  ...props
}: QuestionnaireFormProps<TValues>) {
  const values = useStore(form.store, (s) => s.values) as TValues
  const isSubmitting = useStore(form.store, (s) => s.isSubmitting)
  const isSubmitSuccessful = useStore(form.store, (s) => s.isSubmitSuccessful)

  const visible = steps.filter((s) => !s.when || s.when(values))
  const pages = [...(oneAtATime ? visible.map((s) => s.id) : [ALL]), ...(review ? [REVIEW] : [])]

  const [uncontrolled, setUncontrolled] = React.useState(defaultStep ?? pages[0]!)
  const requested = stepProp ?? uncontrolled
  // A branch can hide the current step; fall back to the first page.
  const current = pages.includes(requested) ? requested : pages[0]!
  const index = pages.indexOf(current)
  const [returnToReview, setReturnToReview] = React.useState(false)

  const rootRef = React.useRef<HTMLDivElement>(null)
  const headingRef = React.useRef<HTMLHeadingElement>(null)
  const navigated = React.useRef(false)
  const id = React.useId()

  const go = (next: string) => {
    navigated.current = true
    if (stepProp === undefined) setUncontrolled(next)
    onStepChange?.(next)
  }

  React.useEffect(() => {
    if (navigated.current) headingRef.current?.focus()
  }, [current])

  // The success content replaces the focused submit button, so take focus along
  // unless the user has already moved on to something outside the form.
  const succeeded = isSubmitSuccessful && success != null
  const wasSucceeded = React.useRef(succeeded)
  React.useEffect(() => {
    const root = rootRef.current
    if (succeeded && !wasSucceeded.current && root) {
      const active = root.ownerDocument.activeElement
      if (!active || active === root.ownerDocument.body || root.contains(active)) root.focus()
    }
    wasSucceeded.current = succeeded
  }, [succeeded])

  const pageSteps = current === ALL ? visible : visible.filter((s) => s.id === current)

  const validatePage = async () => {
    const names = pageSteps.flatMap((s) => s.fields ?? [])
    await Promise.all(names.map((name) => form.validateField(name, "submit")))
    return names.every((name) => !(form.getFieldMeta(name)?.errors ?? []).some(Boolean))
  }

  // Validation can be async, so check again right before submitting.
  const submit = async () => {
    if (!form.state.isSubmitting) await form.handleSubmit()
  }

  const handleContinue = async () => {
    if (!(await validatePage())) {
      setTimeout(() => rootRef.current && focusFirstInvalid(rootRef.current), 0)
      return
    }
    onAutosave?.(form.state.values as TValues, current)
    if (returnToReview && review) {
      setReturnToReview(false)
      go(REVIEW)
      return
    }
    const next = pages[index + 1]
    if (next) go(next)
    else await submit()
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (form.state.isSubmitting) return
    if (current !== REVIEW) {
      await handleContinue()
      return
    }
    await submit()
  }

  if (succeeded) {
    return (
      <div
        ref={rootRef}
        data-slot="questionnaire-form"
        data-state="success"
        tabIndex={-1}
        className={cn("outline-none", className)}
        {...props}
      >
        {success}
      </div>
    )
  }

  const progressLabel = current === REVIEW ? "Review" : current === ALL ? null : `Step ${index + 1} of ${pages.length - (review ? 1 : 0)}`
  const progressValue = pages.length > 1 ? Math.round((index / (pages.length - 1)) * 100) : 100
  const headingId = `${id}-heading`

  const reviewRows = (s: QuestionnaireStep<TValues>) =>
    s.review ?? (s.fields ?? []).map((name) => ({ name, label: name }) as QuestionnaireReviewItem<TValues>)

  return (
    <div
      ref={rootRef}
      data-slot="questionnaire-form"
      data-step={current}
      className={cn("flex w-full max-w-xl flex-col gap-6", className)}
      {...props}
    >
      {(title != null || (showProgress && progressLabel)) && (
        <div className="flex flex-col gap-2">
          {title != null && <h2 className="text-lg font-semibold">{title}</h2>}
          {showProgress && progressLabel && (
            <Progress value={progressValue} aria-label="Questionnaire progress" getAriaValueText={() => progressLabel}>
              <span data-slot="questionnaire-form-progress" className="text-xs font-medium text-muted-foreground tabular-nums">
                {progressLabel}
              </span>
            </Progress>
          )}
        </div>
      )}
      <form.AppForm>
        <form noValidate onSubmit={handleSubmit} aria-labelledby={headingId} className="flex flex-col gap-6">
          {current === REVIEW ? (
            <section data-slot="questionnaire-review" className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h3 id={headingId} ref={headingRef} tabIndex={-1} className="text-base font-medium outline-none">
                  {reviewTitle}
                </h3>
                {reviewDescription != null && <FieldDescription>{reviewDescription}</FieldDescription>}
              </div>
              <dl className="flex flex-col divide-y rounded-lg border">
                {visible.flatMap((s) =>
                  reviewRows(s).map((row) => {
                    const value = getValue(values, row.name)
                    return (
                      <div key={`${s.id}-${row.name}`} className="grid gap-1 p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] sm:items-start sm:gap-4">
                        <dt className="text-sm font-medium">{row.label}</dt>
                        <dd className="flex flex-col items-start gap-1 text-sm">
                          <span className={cn(isEmpty(value) && "text-muted-foreground")}>
                            {isEmpty(value) ? emptyText : (row.format ?? defaultFormat)(value, values)}
                          </span>
                          {row.note?.(values)}
                        </dd>
                        <dd>
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            className="h-auto p-0"
                            onClick={() => {
                              setReturnToReview(true)
                              go(oneAtATime ? s.id : ALL)
                            }}
                          >
                            Change{" "}<span className="sr-only">{row.label}</span>
                          </Button>
                        </dd>
                      </div>
                    )
                  })
                )}
              </dl>
              <FormErrors />
            </section>
          ) : (
            pageSteps.map((s, i) => (
              <section key={s.id} data-slot="questionnaire-step" data-step-id={s.id} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <h3
                    id={i === 0 ? headingId : undefined}
                    ref={i === 0 ? headingRef : undefined}
                    tabIndex={-1}
                    className="text-base font-medium outline-none"
                  >
                    {s.title}
                  </h3>
                  {s.description != null && <FieldDescription>{s.description}</FieldDescription>}
                </div>
                <FieldGroup>{s.render()}</FieldGroup>
              </section>
            ))
          )}
          <div data-slot="questionnaire-form-actions" className="flex flex-wrap items-center gap-2">
            {index > 0 && (
              <Button type="button" variant="outline" onClick={() => go(pages[index - 1]!)}>
                {backLabel}
              </Button>
            )}
            <span role="status" className="sr-only">
              {isSubmitting && pendingLabel}
            </span>
            <Button
              type="submit"
              className="ms-auto aria-disabled:opacity-60"
              aria-disabled={isSubmitting || undefined}
              onClick={(event) => {
                if (form.state.isSubmitting) event.preventDefault()
              }}
            >
              {isSubmitting && <Spinner data-icon="inline-start" aria-hidden="true" role="presentation" aria-label={undefined} />}
              {current === REVIEW || pages[index + 1] === undefined
                ? isSubmitting
                  ? pendingLabel
                  : submitLabel
                : returnToReview
                  ? "Save and return to review"
                  : continueLabel}
            </Button>
          </div>
        </form>
      </form.AppForm>
    </div>
  )
}

export { QuestionnaireForm }
export type { QuestionnaireFormApi, QuestionnaireFormProps, QuestionnaireReviewItem, QuestionnaireStep }
