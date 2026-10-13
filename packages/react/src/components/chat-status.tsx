"use client"

import * as React from "react"
import { SparklesIcon } from "lucide-react"
import { cn } from "cn"

type ChatStatusValue = "idle" | "submitted" | "streaming" | "done" | "stopped" | "error"

const DEFAULT_MESSAGES: Record<ChatStatusValue, string> = {
  idle: "",
  // `submitted` and `streaming` share a message so the region announces once
  // per response, not once per state change.
  submitted: "Assistant is responding",
  streaming: "Assistant is responding",
  done: "Response complete",
  stopped: "Response stopped",
  error: "Response failed",
}

type ChatStatusProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Current request state. Each change of the announced text is read once. */
  status: ChatStatusValue
  /** Override the announced text per state. */
  messages?: Partial<Record<ChatStatusValue, string>>
  /**
   * One-off message (e.g. "Copied", "Feedback sent"). Takes precedence over the
   * status message while set.
   */
  message?: string
}

/**
 * Screen-reader-only `role="status"` region for a chat. Announces when a
 * response starts and when it finishes, once each. The streamed text itself
 * must stay out of live regions; this is the only thing that speaks.
 */
function ChatStatus({ status, messages, message, className, ...props }: ChatStatusProps) {
  const text = message || { ...DEFAULT_MESSAGES, ...messages }[status]
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-slot="chat-status"
      data-status={status}
      className={cn("sr-only", className)}
      {...props}
    >
      {text}
    </div>
  )
}

type ChatStatusIndicatorProps = React.ComponentProps<"div"> & {
  /**
   * Describe the actual task ("Searching 3 documents…"), not "Thinking…".
   * Defaults to "Working…".
   */
  children?: React.ReactNode
}

/**
 * Visible pending indicator shown before the first token: sparkle, task text
 * with a shimmer and a gradient edge. Not a live region (pair it with
 * `ChatStatus`). Under `prefers-reduced-motion` it is static.
 */
function ChatStatusIndicator({ children = "Working…", className, ...props }: ChatStatusIndicatorProps) {
  return (
    <div
      data-slot="chat-status-indicator"
      className={cn("inline-flex w-fit flex-col gap-1 text-sm text-muted-foreground", className)}
      {...props}
    >
      <span className="inline-flex items-center gap-1.5">
        <SparklesIcon aria-hidden="true" className="size-4 shrink-0 text-ai" />
        <span className="shimmer">{children}</span>
      </span>
      <span aria-hidden="true" className="h-0.5 w-full rounded-full animate-shimmer" />
    </div>
  )
}

export { ChatStatus, ChatStatusIndicator }
export type { ChatStatusProps, ChatStatusIndicatorProps, ChatStatusValue }
