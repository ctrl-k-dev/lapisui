"use client"

import * as React from "react"
import { RefreshCwIcon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@ctrl-k/lapis-react/components/tooltip"
import { useCopyAttempts } from "@ctrl-k/lapis-react/hooks/use-copy"
import { CopyAnnouncement, CopyStatusIcon } from "@ctrl-k/lapis-react/lib/copy-feedback"

type MessageActionsProps = React.ComponentProps<"div"> & {
  /** Accessible name of the group. Default "Message actions". */
  label?: string
  /**
   * `always` (default): always visible. `hover`: faded until the message is
   * hovered, but still shown whenever anything inside has focus and on touch
   * devices, so keyboard and touch users always find them.
   */
  reveal?: "always" | "hover"
}

/** A labelled row of icon actions under a message: copy, regenerate, feedback. */
function MessageActions({
  label = "Message actions",
  reveal = "always",
  className,
  ...props
}: MessageActionsProps) {
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="message-actions"
      data-reveal={reveal}
      className={cn(
        "flex w-fit items-center gap-0.5 group-data-[align=end]/message:self-end",
        reveal === "hover" &&
          "transition-opacity pointer-fine:opacity-0 pointer-fine:group-hover/message:opacity-100 pointer-fine:focus-within:opacity-100",
        className
      )}
      {...props}
    />
  )
}

type MessageActionProps = Omit<React.ComponentProps<typeof Button>, "aria-label"> & {
  /** Accessible name, also shown as the tooltip. Required for icon-only actions. */
  label: string
  /** Show `label` in a tooltip on hover and focus. Default `true`. */
  tooltip?: boolean
}

/** `result` replaces the label in the tooltip, which then stays open on click to show it. */
function ActionButton({
  label,
  result,
  tooltip = true,
  variant = "ghost",
  size = "icon-sm",
  ...props
}: MessageActionProps & { result?: string }) {
  const button = (
    <Button
      data-slot="message-action"
      variant={variant}
      size={size}
      aria-label={label}
      // Without this, Button shows its own.
      {...(!tooltip && { "data-manual-tooltip": "" })}
      {...props}
    />
  )
  if (!tooltip) return button
  return (
    <Tooltip>
      <TooltipTrigger closeOnClick={result === undefined} render={button} />
      <TooltipContent>{result || label}</TooltipContent>
    </Tooltip>
  )
}

/** An icon button with a required name and a matching tooltip. */
function MessageAction(props: MessageActionProps) {
  return <ActionButton {...props} />
}

type MessageCopyActionProps = Omit<MessageActionProps, "label" | "onClick" | "children"> & {
  /** Text to copy. */
  text: string
  label?: string
  /** Announced (and shown as the tooltip) after copying. Default "Copied". */
  copiedLabel?: string
  /** Announced (and shown as the tooltip) when copying failed. Default "Couldn't copy". */
  errorLabel?: string
  /** Called after a successful copy; use it instead of the clipboard API when you need to. */
  onCopy?: (text: string) => void
}

/** Copies the message text and announces whether that worked through a status region. */
function MessageCopyAction({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  errorLabel = "Couldn't copy",
  onCopy,
  ...props
}: MessageCopyActionProps) {
  const { copy, status, attempt } = useCopyAttempts()
  const result = { idle: "", copied: copiedLabel, error: errorLabel }[status]
  return (
    <>
      <ActionButton
        data-slot="message-copy-action"
        data-copied={status === "copied" || undefined}
        label={label}
        result={result}
        onClick={async () => {
          if (await copy(text)) onCopy?.(text)
        }}
        {...props}
      >
        <CopyStatusIcon status={status} />
      </ActionButton>
      <CopyAnnouncement attempt={attempt}>{result}</CopyAnnouncement>
    </>
  )
}

type MessageRegenerateActionProps = Omit<MessageActionProps, "label" | "children"> & {
  label?: string
}

/** Asks for a new response. Announce the new response through `ChatStatus`. */
function MessageRegenerateAction({ label = "Regenerate response", ...props }: MessageRegenerateActionProps) {
  return (
    <MessageAction data-slot="message-regenerate-action" label={label} {...props}>
      <RefreshCwIcon />
    </MessageAction>
  )
}

export { MessageAction, MessageActions, MessageCopyAction, MessageRegenerateAction }
export type {
  MessageActionProps,
  MessageActionsProps,
  MessageCopyActionProps,
  MessageRegenerateActionProps,
}
