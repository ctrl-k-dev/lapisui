"use client"

import * as React from "react"
import { CheckIcon, CircleAlertIcon, CircleCheckIcon, CircleDotIcon, Undo2Icon } from "lucide-react"
import { cn } from "cn"

import { AiLabel } from "@ctrl-k/lapis-react/components/ai-label"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { useFieldContext } from "@ctrl-k/lapis-react/components/form"

type AiConfidence = "high" | "medium" | "low"
type AiPrefillState = "suggested" | "verified" | "edited"

const CONFIDENCE: Record<AiConfidence, { label: string; Icon: typeof CircleCheckIcon }> = {
  high: { label: "High confidence", Icon: CircleCheckIcon },
  medium: { label: "Medium confidence", Icon: CircleDotIcon },
  low: { label: "Low confidence", Icon: CircleAlertIcon },
}

const STATE_TEXT: Record<AiPrefillState, string> = {
  suggested: "Suggested by AI",
  verified: "Suggested by AI, checked",
  edited: "Edited by you",
}

type AiPrefillProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The field label, used in button names ("Revert Company name to AI suggestion"). */
  label: string
  /** The field control (any Lapis field). */
  children: React.ReactNode
  /** `suggested`: AI value, unchecked. `verified`: AI value, confirmed. `edited`: changed by the user. */
  state: AiPrefillState
  /** Called by the Revert button (only shown when `edited`). */
  onRevert: () => void
  /** Called by the Confirm button (only shown when `suggested`). */
  onVerify?: () => void
  /** Categorical confidence; says what to do, never a percentage. */
  confidence?: AiConfidence
  /** What to check, e.g. "Taken from the uploaded invoice. Check the spelling." */
  guidance?: React.ReactNode
  /** Explainer for the AI label popover. */
  explainer?: React.ReactNode
}

/**
 * Presentational "suggested by AI, verify" wrapper. Marks an AI-filled field
 * with the AI label, a 2px gradient edge and `data-ai-generated`; offers
 * Confirm while unchecked and Revert once the user has changed the value.
 * State changes are announced; Confirm and Revert unmount with their state, so
 * focus then moves to the row they sat in.
 * For TanStack Form fields use `AiPrefillField`, which derives `state` for you.
 */
function AiPrefill({
  label,
  children,
  state,
  onRevert,
  onVerify,
  confidence,
  guidance,
  explainer,
  className,
  ...props
}: AiPrefillProps) {
  const conf = confidence ? CONFIDENCE[confidence] : null

  // Announce changes only, not the state the field starts in.
  const [previous, setPrevious] = React.useState(state)
  const [changed, setChanged] = React.useState(false)
  if (state !== previous) {
    setPrevious(state)
    setChanged(true)
  }

  const metaRef = React.useRef<HTMLDivElement>(null)
  const pressed = React.useRef(false)
  React.useEffect(() => {
    const meta = metaRef.current
    if (!pressed.current || !meta) return
    pressed.current = false
    const active = meta.ownerDocument.activeElement
    if (!active || active === meta.ownerDocument.body) meta.focus()
  }, [state])
  return (
    <div
      data-slot="ai-prefill"
      data-state={state}
      data-ai-generated={state !== "edited" || undefined}
      className={cn(
        "relative flex flex-col gap-2 ps-3",
        "before:absolute before:inset-y-0 before:start-0 before:w-0.5 before:rounded-full before:bg-border",
        state !== "edited" && "before:bg-linear-to-b before:from-ai before:to-primary forced-colors:before:bg-[CanvasText]",
        className
      )}
      {...props}
    >
      {children}
      <span role="status" className="sr-only">
        {changed && STATE_TEXT[state]}
      </span>
      <div
        ref={metaRef}
        tabIndex={-1}
        data-slot="ai-prefill-meta"
        className="flex w-fit flex-wrap items-center gap-x-2 gap-y-1 rounded-md text-xs text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/75"
      >
        {state === "edited" ? (
          <>
            <span>{STATE_TEXT.edited}</span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                pressed.current = true
                onRevert()
              }}
              aria-label={`Revert ${label} to AI suggestion`}
            >
              <Undo2Icon data-icon="inline-start" />
              Revert
            </Button>
          </>
        ) : (
          <>
            <AiLabel variant="default" explainer={explainer}>
              {STATE_TEXT[state]}
            </AiLabel>
            {conf && (
              <span data-slot="ai-prefill-confidence" className="inline-flex items-center gap-1">
                <conf.Icon aria-hidden="true" className="size-3.5" />
                {conf.label}
              </span>
            )}
            {state === "suggested" && onVerify && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  pressed.current = true
                  onVerify()
                }}
                aria-label={`Confirm ${label}`}
              >
                <CheckIcon data-icon="inline-start" />
                Confirm
              </Button>
            )}
          </>
        )}
      </div>
      {guidance != null && state === "suggested" && (
        <p data-slot="ai-prefill-guidance" className="text-xs text-muted-foreground">
          {guidance}
        </p>
      )}
    </div>
  )
}

type AiPrefillFieldProps<TValue> = Omit<AiPrefillProps, "state" | "onRevert" | "onVerify"> & {
  /** The value the AI suggested. The field is "edited" whenever its value differs. */
  aiValue: TValue
  /** Controlled verified flag (e.g. kept in form state for the review step). */
  verified?: boolean
  defaultVerified?: boolean
  onVerifiedChange?: (verified: boolean) => void
  /** Compare values. Defaults to `Object.is`. */
  isEqual?: (a: TValue, b: TValue) => boolean
}

/**
 * `AiPrefill` bound to the TanStack field in context. Use it inside
 * `form.AppField` around a Lapis field component:
 *
 * ```tsx
 * <form.AppField name="company">
 *   {(field) => (
 *     <AiPrefillField label="Company name" aiValue="Acme Ltd">
 *       <field.TextField label="Company name" />
 *     </AiPrefillField>
 *   )}
 * </form.AppField>
 * ```
 */
function AiPrefillField<TValue = string>({
  aiValue,
  verified: verifiedProp,
  defaultVerified = false,
  onVerifiedChange,
  isEqual = Object.is,
  ...props
}: AiPrefillFieldProps<TValue>) {
  const field = useFieldContext<TValue>()
  const [uncontrolled, setUncontrolled] = React.useState(defaultVerified)
  const verified = verifiedProp ?? uncontrolled
  const setVerified = (next: boolean) => {
    if (verifiedProp === undefined) setUncontrolled(next)
    onVerifiedChange?.(next)
  }
  const edited = !isEqual(field.state.value, aiValue)
  const state: AiPrefillState = edited ? "edited" : verified ? "verified" : "suggested"
  return (
    <AiPrefill
      {...props}
      state={state}
      onVerify={() => setVerified(true)}
      onRevert={() => {
        field.handleChange(aiValue as never)
        setVerified(false)
      }}
    />
  )
}

export { AiPrefill, AiPrefillField }
export type { AiConfidence, AiPrefillFieldProps, AiPrefillProps, AiPrefillState }
