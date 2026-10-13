"use client"

import * as React from "react"
import { WrenchIcon } from "lucide-react"
import { cn } from "cn"

import { AiLabel } from "@ctrl-k/lapis-react/components/ai-label"
import { Bubble, BubbleContent } from "@ctrl-k/lapis-react/components/bubble"
import { ChatStatusIndicator } from "@ctrl-k/lapis-react/components/chat-status"
import { Marker, MarkerContent } from "@ctrl-k/lapis-react/components/marker"
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from "@ctrl-k/lapis-react/components/message"

type ChatMessageRole = "user" | "assistant" | "system" | "tool"
type ChatMessageStatus = "pending" | "streaming" | "done" | "error"

const SPEAKER: Record<ChatMessageRole, string> = {
  user: "You said:",
  assistant: "Assistant said:",
  system: "System:",
  tool: "Tool output:",
}

type ChatMessageProps = Omit<React.ComponentProps<"div">, "role"> & {
  /** Who is speaking. Sets alignment, surface, speaker label and AI marking. */
  role: ChatMessageRole
  /**
   * `pending`: nothing streamed yet (shows `pendingLabel`).
   * `streaming`: content is arriving (`aria-busy` on the content).
   * `error`: destructive surface.
   */
  status?: ChatMessageStatus
  /** Visually hidden speaker prefix. Defaults per role ("You said:", "Assistant said:"). */
  speakerLabel?: string
  /** Visible name in the header, e.g. "Lapis Assistant" or a tool name. */
  name?: React.ReactNode
  /**
   * AI marker for assistant and tool messages. `true` renders `<AiLabel>AI</AiLabel>`;
   * pass a node to customise it; `false` hides it. Default `true` for assistant/tool.
   */
  aiLabel?: React.ReactNode | boolean
  /** Neutral avatar (no human faces for the assistant). */
  avatar?: React.ReactNode
  /** Usually `MessageActions`; rendered under the bubble. */
  actions?: React.ReactNode
  /** Meta line, e.g. a timestamp. */
  footer?: React.ReactNode
  /** Task description while `pending`. Default "Working…". */
  pendingLabel?: React.ReactNode
}

/**
 * One chat turn. Wraps shadcn `Message` + `Bubble` and adds what AI chat
 * needs: a speaker label in text, the AI marker and `aria-busy` while streaming.
 * `system` renders as a `Marker` line.
 */
function ChatMessage({
  role,
  status = "done",
  speakerLabel,
  name,
  aiLabel,
  avatar,
  actions,
  footer,
  pendingLabel,
  className,
  children,
  ...props
}: ChatMessageProps) {
  const speaker = speakerLabel ?? SPEAKER[role]

  if (role === "system") {
    return (
      <Marker
        data-slot="chat-message"
        data-role={role}
        variant="separator"
        className={cn("text-xs", className)}
        {...props}
      >
        <MarkerContent>
          <span className="sr-only">{speaker} </span>
          {children}
        </MarkerContent>
      </Marker>
    )
  }

  const isAi = role === "assistant" || role === "tool"
  const showAiLabel = aiLabel ?? isAi
  const label =
    showAiLabel === true ? <AiLabel>AI</AiLabel> : showAiLabel === false ? null : showAiLabel
  const busy = status === "pending" || status === "streaming"
  const variant =
    status === "error"
      ? "destructive"
      : role === "user"
        ? "default"
        : role === "tool"
          ? "outline"
          : "ghost"

  return (
    <Message
      data-slot="chat-message"
      data-role={role}
      data-status={status}
      align={role === "user" ? "end" : "start"}
      className={className}
      {...props}
    >
      {avatar != null && <MessageAvatar>{avatar}</MessageAvatar>}
      <MessageContent>
        {(name != null || label != null) && (
          <MessageHeader className="gap-2">
            {role === "tool" && <WrenchIcon aria-hidden="true" className="size-3.5" />}
            {name}
            {label}
          </MessageHeader>
        )}
        <Bubble variant={variant} align={role === "user" ? "end" : "start"}>
          <BubbleContent
            data-slot="chat-message-content"
            aria-busy={busy || undefined}
            className={cn(variant === "ghost" && "max-w-prose", role === "tool" && "font-mono text-xs")}
          >
            <span className="sr-only">{speaker} </span>
            {status === "pending" && React.Children.count(children) === 0 ? (
              <ChatStatusIndicator>{pendingLabel}</ChatStatusIndicator>
            ) : (
              children
            )}
          </BubbleContent>
        </Bubble>
        {actions}
        {footer != null && <MessageFooter>{footer}</MessageFooter>}
      </MessageContent>
    </Message>
  )
}

export { ChatMessage }
export type { ChatMessageProps, ChatMessageRole, ChatMessageStatus }
