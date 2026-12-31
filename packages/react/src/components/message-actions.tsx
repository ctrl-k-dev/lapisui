"use client"

import * as React from "react"
import { CheckIcon, CopyIcon, RefreshCwIcon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@ctrl-k/lapis-react/components/tooltip"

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

/** An icon button with a required name and a matching tooltip. */
function MessageAction({
  label,
  tooltip = true,
  variant = "ghost",
  size = "icon-sm",
  children,
  ...props
}: MessageActionProps) {
  const button = (
    <Button
      data-slot="message-action"
      variant={variant}
      size={size}
      aria-label={label}
      // Without this, Button shows its own.
      {...(!tooltip && { "data-manual-tooltip": "" })}
      {...props}
    >
      {children}
    </Button>
  )
  if (!tooltip) return button
  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

type MessageCopyActionProps = Omit<MessageActionProps, "label" | "onClick" | "children"> & {
  /** Text to copy. */
  text: string
  label?: string
  /** Announced (and shown as the tooltip) after copying. Default "Copied". */
  copiedLabel?: string
  /** Called after a successful copy; use it instead of the clipboard API when you need to. */
  onCopy?: (text: string) => void
}

/** Copies the message text and announces "Copied" through a status region. */
function MessageCopyAction({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  onCopy,
  ...props
}: MessageCopyActionProps) {
  const [copied, setCopied] = React.useState(false)
  React.useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])
  return (
    <>
      <MessageAction
        data-slot="message-copy-action"
        data-copied={copied || undefined}
        label={label}
        onClick={async () => {
          try {
            await navigator.clipboard?.writeText(text)
          } catch {
            // Clipboard can be blocked (permissions, insecure context); still report the intent.
          }
          onCopy?.(text)
          setCopied(true)
        }}
        {...props}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </MessageAction>
      <span role="status" className="sr-only">
        {copied ? copiedLabel : ""}
      </span>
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
