"use client"

import * as React from "react"
import { ThumbsDownIcon, ThumbsUpIcon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ctrl-k/lapis-react/components/select"
import { Toggle } from "@ctrl-k/lapis-react/components/toggle"
import { Tooltip, TooltipContent, TooltipTrigger } from "@ctrl-k/lapis-react/components/tooltip"

type FeedbackValue = "up" | "down" | null

interface FeedbackReason {
  value: string
  label: string
}

const DEFAULT_REASONS: readonly FeedbackReason[] = [
  { value: "inaccurate", label: "Inaccurate or wrong" },
  { value: "incomplete", label: "Incomplete" },
  { value: "off-topic", label: "Didn't answer my question" },
  { value: "harmful", label: "Harmful or unsafe" },
  { value: "other", label: "Something else" },
]

type ResponseFeedbackProps = Omit<React.ComponentProps<"div">, "defaultValue" | "onChange"> & {
  value?: FeedbackValue
  defaultValue?: FeedbackValue
  /** Fires when a thumb is pressed or released (`null`). */
  onValueChange?: (value: FeedbackValue) => void
  /**
   * Categories offered after a thumbs down. Pass `[]` to skip the follow-up.
   * Defaults to inaccurate / incomplete / off-topic / harmful / other.
   */
  reasons?: readonly FeedbackReason[]
  /** Called when the follow-up is sent. */
  onReasonSubmit?: (detail: { value: "down"; reason: string }) => void
  /** Why feedback matters, shown above the reason select. */
  purposeText?: React.ReactNode
  /** Accessible name of the group. */
  label?: string
  upLabel?: string
  downLabel?: string
  /** Shown (and announced) after feedback is given. */
  thanksText?: string
}

/**
 * Thumbs up / down as a pair of toggle buttons (`aria-pressed`). A thumbs down
 * can open an optional reason select. Confirmation is announced via a status region.
 */
function ResponseFeedback({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  reasons = DEFAULT_REASONS,
  onReasonSubmit,
  purposeText = "Tell us what was wrong so we can improve answers like this.",
  label = "Rate this response",
  upLabel = "Good response",
  downLabel = "Bad response",
  thanksText = "Thanks for the feedback.",
  className,
  ...props
}: ResponseFeedbackProps) {
  const [uncontrolled, setUncontrolled] = React.useState<FeedbackValue>(defaultValue)
  const value = valueProp !== undefined ? valueProp : uncontrolled
  const [reason, setReason] = React.useState<string | null>(null)
  const [sent, setSent] = React.useState(false)
  const [announce, setAnnounce] = React.useState("")
  const id = React.useId()
  const downRef = React.useRef<HTMLButtonElement>(null)

  const setValue = (next: FeedbackValue) => {
    if (valueProp === undefined) setUncontrolled(next)
    onValueChange?.(next)
    setSent(false)
    setReason(null)
    setAnnounce(next === "up" ? thanksText : "")
  }

  const showReasons = value === "down" && reasons.length > 0 && !sent

  const thumb = (which: "up" | "down") => {
    const name = which === "up" ? upLabel : downLabel
    const Icon = which === "up" ? ThumbsUpIcon : ThumbsDownIcon
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Toggle
              ref={which === "down" ? downRef : undefined}
              data-slot="response-feedback-toggle"
              data-value={which}
              size="sm"
              aria-label={name}
              pressed={value === which}
              onPressedChange={(pressed) => setValue(pressed ? which : null)}
            />
          }
        >
          <Icon className={cn(value === which && "fill-current")} />
        </TooltipTrigger>
        <TooltipContent>{name}</TooltipContent>
      </Tooltip>
    )
  }

  return (
    <div data-slot="response-feedback" className={cn("flex flex-col gap-2", className)} {...props}>
      <div role="group" aria-label={label} className="flex w-fit items-center gap-0.5">
        {thumb("up")}
        {thumb("down")}
      </div>
      {showReasons && (
        <form
          data-slot="response-feedback-form"
          className="flex max-w-sm flex-col gap-2 rounded-lg border p-2.5"
          aria-labelledby={`${id}-purpose`}
          onSubmit={(event) => {
            event.preventDefault()
            if (!reason) return
            onReasonSubmit?.({ value: "down", reason })
            setSent(true)
            setAnnounce(thanksText)
            // The form is about to unmount, and focus with it.
            downRef.current?.focus()
          }}
        >
          <p id={`${id}-purpose`} className="text-sm text-muted-foreground">
            {purposeText}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              items={[{ value: null, label: "What was wrong?" }, ...reasons]}
              value={reason}
              onValueChange={(next) => setReason(next as string | null)}
            >
              <SelectTrigger size="sm" aria-label="What was wrong?" className="min-w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {reasons.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button type="submit" size="sm" variant="secondary" disabled={!reason}>
              Send feedback
            </Button>
          </div>
        </form>
      )}
      <p role="status" data-slot="response-feedback-status" className={cn("text-xs text-muted-foreground", !announce && "sr-only")}>
        {announce}
      </p>
    </div>
  )
}

export { ResponseFeedback }
export type { FeedbackReason, FeedbackValue, ResponseFeedbackProps }
