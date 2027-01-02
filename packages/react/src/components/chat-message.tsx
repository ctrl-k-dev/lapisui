"use client"

import * as React from "react"
import { WrenchIcon } from "lucide-react"
import { cn } from "cn"

import { AiLabel } from "@ctrl-k/lapis-react/components/ai-label"
import { Bubble, BubbleContent } from "@ctrl-k/lapis-react/components/bubble"
import { ChatStatusIndicator } from "@ctrl-k/lapis-react/components/chat-status"
import { Markdown } from "@ctrl-k/lapis-react/components/markdown"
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

/*
 * `Bubble`'s variants style `[data-slot=bubble-content]`, which the
 * `chat-message-content` slot replaces, so the surfaces are set here too.
 * On the primary fill the colour tokens are remapped, so Markdown, code, the
 * pending indicator and focus rings stay readable. No set of syntax colours
 * reads on it, so there code is all in the text colour.
 */
const SURFACE = {
  default:
    "bg-primary text-primary-foreground [--ai:var(--primary-foreground)] [--border:color-mix(in_oklab,var(--primary-foreground)_30%,transparent)] [--foreground:var(--primary-foreground)] [--muted-foreground:var(--primary-foreground)] [--muted:color-mix(in_oklab,var(--primary-foreground)_10%,transparent)] [--ring:var(--primary-foreground)] [--shimmer-color:var(--primary-foreground)] [--syntax-comment:var(--primary-foreground)] [--syntax-punctuation:var(--primary-foreground)] [--syntax-keyword:var(--primary-foreground)] [--syntax-string:var(--primary-foreground)] [--syntax-function:var(--primary-foreground)] [--syntax-property:var(--primary-foreground)] [--syntax-constant:var(--primary-foreground)]",
  outline: "border-border bg-background",
  // No padding to hold focus rings, so don't clip them.
  ghost: "w-auto max-w-prose overflow-visible rounded-none bg-transparent p-0",
  destructive: "bg-destructive/8 text-destructive dark:bg-destructive/10",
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
  /**
   * Message text. Assistant messages render it as `Markdown` (streaming-aware
   * while `status="streaming"`); other roles render it as plain text. Use
   * `children` instead for fully custom content.
   */
  content?: string
  /** Escape hatch: render `content` yourself (another renderer, extra plugins, citations). */
  renderContent?: (content: string, state: ChatMessageContentState) => React.ReactNode
}

type ChatMessageContentState = {
  role: ChatMessageRole
  status: ChatMessageStatus
  /** `status === "streaming"`. */
  streaming: boolean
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
  content,
  renderContent,
  className,
  children,
  ...props
}: ChatMessageProps) {
  const speaker = speakerLabel ?? SPEAKER[role]
  const state: ChatMessageContentState = { role, status, streaming: status === "streaming" }
  const body =
    content == null || content === ""
      ? children
      : renderContent
        ? renderContent(content, state)
        : role === "assistant"
          ? <Markdown streaming={state.streaming}>{content}</Markdown>
          : content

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
          {body}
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
          <MessageHeader>
            {role === "tool" && <WrenchIcon aria-hidden="true" className="size-3.5" />}
            {name}
            {label}
          </MessageHeader>
        )}
        <Bubble variant={variant} align={role === "user" ? "end" : "start"}>
          <BubbleContent
            data-slot="chat-message-content"
            aria-busy={busy || undefined}
            className={cn(SURFACE[variant], role === "tool" && "font-mono text-xs")}
          >
            <span className="sr-only">{speaker} </span>
            {status === "pending" && React.Children.count(body) === 0 ? (
              <ChatStatusIndicator>{pendingLabel}</ChatStatusIndicator>
            ) : (
              body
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
export type { ChatMessageContentState, ChatMessageProps, ChatMessageRole, ChatMessageStatus }
