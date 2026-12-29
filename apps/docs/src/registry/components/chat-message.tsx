import { SparklesIcon } from "lucide-react"

import { Avatar, AvatarFallback } from "@ctrl-k/lapis-react/components/avatar"
import { ChatMessage, type ChatMessageRole, type ChatMessageStatus } from "@ctrl-k/lapis-react/components/chat-message"
import { ChatStatus } from "@ctrl-k/lapis-react/components/chat-status"
import { Markdown } from "@ctrl-k/lapis-react/components/markdown"
import {
  MessageActions,
  MessageCopyAction,
  MessageRegenerateAction,
} from "@ctrl-k/lapis-react/components/message-actions"
import { ResponseFeedback } from "@ctrl-k/lapis-react/components/response-feedback"

import { control, defineComponent, defineScenario, expr, indent, jsx, nd } from "../define"

const ROLES = ["user", "assistant", "tool", "system"] as const
const STATUSES = ["done", "pending", "streaming", "error"] as const

const TEXT: Record<ChatMessageRole, string> = {
  user: "Which plans include SSO?",
  assistant: "SSO is included on the Team and Enterprise plans. On Team you can connect one identity provider; Enterprise supports several.",
  tool: "search_docs(\"SSO plans\") → 3 results",
  system: "Conversation started",
}

/** Static partial text for the streaming state (never a timer). */
const PARTIAL = "SSO is included on the Team and Enterprise plans. On Team you can"

const ERROR_TEXT = "Couldn't answer because the docs search timed out. Your question is kept: try again, or browse the pricing page."

function assistantAvatar() {
  return (
    <Avatar size="sm">
      <AvatarFallback>
        <SparklesIcon aria-hidden="true" className="size-3.5 text-ai" />
      </AvatarFallback>
    </Avatar>
  )
}

function userAvatar() {
  return (
    <Avatar size="sm">
      <AvatarFallback>AL</AvatarFallback>
    </Avatar>
  )
}

const USER_AVATAR_CODE = `<Avatar size="sm">
  <AvatarFallback>AL</AvatarFallback>
</Avatar>`

const AVATAR_CODE = `<Avatar size="sm">
  <AvatarFallback>
    <SparklesIcon aria-hidden="true" className="size-3.5 text-ai" />
  </AvatarFallback>
</Avatar>`

function contentFor(role: ChatMessageRole, status: ChatMessageStatus): string | null {
  if (role === "system") return TEXT.system
  if (status === "pending") return null
  if (status === "error") return ERROR_TEXT
  if (status === "streaming" && role === "assistant") return PARTIAL
  return TEXT[role]
}

const RICH_USER = `Why does [the export](#export) fail on \`report.csv\`?

\`\`\`sh
lapis export report.csv
\`\`\``

const RICH_ERROR = "The export stopped at `row 214`. Read [the export guide](#export), then try again."

const CHAT_STATUS: Record<ChatMessageStatus, "submitted" | "streaming" | "done" | "error"> = {
  pending: "submitted",
  streaming: "streaming",
  done: "done",
  error: "error",
}

/* ------------------------------------------------------------------ */
/* Doc                                                                 */
/* ------------------------------------------------------------------ */

export const chatMessageDoc = defineComponent({
  slug: "chat-message",
  name: "Chat message",
  description: "One chat turn with the speaker in text, the AI label, and aria-busy while a response streams.",
  category: "AI",
  tags: ["ai", "chat", "message", "bubble", "assistant", "streaming", "conversation", "tool", "system"],
  importPath: "@ctrl-k/lapis",
  subpath: "chat-message",
  imports: ["ChatMessage", "Markdown"],
  usage: [
    "`role` sets everything that depends on the speaker: `user` is right-aligned in a filled bubble, `assistant` is left-aligned on a ghost surface capped at prose width, `tool` is an outline bubble in monospace, and `system` renders as a centred `Marker` line.",
    "Assistant and tool messages carry `<AiLabel>AI</AiLabel>` by default. Pass a node to `aiLabel` to name the action (\"Summarized by AI\"); only pass `false` when the AI origin is already clear in the surrounding UI.",
    "Set `status` from your request: `pending` before the first token (shows `ChatStatusIndicator` with `pendingLabel`), `streaming` while text arrives, `done`, or `error` for a destructive surface.",
    "Write `pendingLabel` as the actual task (\"Searching 3 documents…\"), not \"Thinking…\".",
    "Pair the thread with one `ChatStatus` region that announces \"Assistant is responding\" and \"Response complete\". Never put streamed text in a live region.",
    "Put `MessageActions` (copy, regenerate, `ResponseFeedback`) in `actions`, and a timestamp in `footer`. Keep actions visible, or use `reveal=\"hover\"`, which still shows them on focus and touch.",
    "Use a neutral avatar for the assistant (an icon in `AvatarFallback`), never a human face.",
    "For a scrolling thread, wrap each message in a `MessageScrollerItem` inside `MessageScroller`.",
  ],
  anatomy: [
    { name: "ChatMessage", description: "shadcn `Message` row aligned by role, with `data-role` and `data-status`." },
    { name: "avatar", description: "Optional node in `MessageAvatar`." },
    { name: "Header", description: "`name` plus the AI label; tool messages add a wrench icon." },
    { name: "Bubble", description: "`BubbleContent` with a visually hidden speaker label, then the content or the pending indicator. `aria-busy` while pending or streaming." },
    { name: "actions", description: "Usually `MessageActions`; rendered under the bubble." },
    { name: "footer", description: "`MessageFooter` meta line, e.g. a timestamp." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Roles",
      description: "The same component for every speaker. Change the role and status to see alignment, surface and the AI label change.",
      controls: [
        control.select("role", "Role", ROLES, "assistant", {
          description: "Who is speaking. Sets alignment, bubble variant, speaker label and AI marking.",
          propType: `"user" | "assistant" | "system" | "tool"`,
        }),
        control.select("status", "Status", STATUSES, "done", {
          description: "`pending` shows the task indicator, `streaming` sets `aria-busy`, `error` uses the destructive surface. Ignored for `system`.",
          propType: `"pending" | "streaming" | "done" | "error"`,
        }),
        control.text("name", "Name", "Lapis Assistant", {
          description: "Visible name in the header.",
          propType: "ReactNode",
        }),
        control.boolean("showAvatar", "Avatar", true, {
          description: "Demo only: passes initials for the user and a neutral sparkle avatar for the assistant and tools.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => {
        const content = contentFor(p.role, p.status)
        return (
          <div className="flex w-full max-w-xl flex-col">
            <ChatMessage
              role={p.role}
              status={p.role === "system" ? undefined : p.status}
              name={p.role === "system" ? undefined : p.name || undefined}
              avatar={!p.showAvatar || p.role === "system" ? undefined : p.role === "user" ? userAvatar() : assistantAvatar()}
            >
              {content}
            </ChatMessage>
          </div>
        )
      },
      code: (p) => {
        const isSystem = p.role === "system"
        const content = contentFor(p.role, p.status)
        return jsx(
          "ChatMessage",
          {
            role: p.role,
            status: isSystem ? undefined : nd<string>(p.status, "done"),
            name: isSystem ? undefined : p.name || undefined,
            avatar:
              p.showAvatar && !isSystem
                ? expr(`(\n${indent(p.role === "user" ? USER_AVATAR_CODE : AVATAR_CODE, 2)}\n  )`)
                : undefined,
          },
          content ?? undefined
        )
      },
    }),
    defineScenario({
      id: "streaming",
      name: "Pending and streaming",
      description: "A user turn and the assistant's reply. The reply's state is a control, not a timer: switch it to `pending` or `streaming` to see the indicator and partial text.",
      controls: [
        control.select("status", "Reply status", ["done", "pending", "streaming", "error"] as const, "done", {
          description: "`status` of the assistant message. A `ChatStatus` region announces the matching state once.",
          propType: `"pending" | "streaming" | "done" | "error"`,
        }),
        control.text("pendingLabel", "Pending label", "Searching 3 documents…", {
          description: "Task text shown while `pending` and nothing has streamed yet. Default \"Working…\".",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <div className="flex w-full max-w-xl flex-col gap-6">
          <ChatMessage role="user">{TEXT.user}</ChatMessage>
          <ChatMessage
            role="assistant"
            status={p.status}
            name="Lapis Assistant"
            avatar={assistantAvatar()}
            pendingLabel={p.pendingLabel}
          >
            {contentFor("assistant", p.status)}
          </ChatMessage>
          <ChatStatus status={CHAT_STATUS[p.status]} />
        </div>
      ),
      code: (p) => {
        const content = contentFor("assistant", p.status)
        return `<div className="flex flex-col gap-6">
  <ChatMessage role="user">${TEXT.user}</ChatMessage>
${indent(
  jsx(
    "ChatMessage",
    {
      role: "assistant",
      status: nd<string>(p.status, "done"),
      name: "Lapis Assistant",
      avatar: expr("<AssistantAvatar />"),
      pendingLabel: p.status === "pending" ? p.pendingLabel : undefined,
    },
    content ?? undefined
  )
)}
  {/* One sr-only region for the whole thread; streamed text is never live. */}
  <ChatStatus status="${CHAT_STATUS[p.status]}" />
</div>`
      },
    }),
    defineScenario({
      id: "with-actions",
      name: "With actions and footer",
      description: "Copy, regenerate and thumbs feedback under the reply, and a timestamp in the footer.",
      controls: [
        control.select("reveal", "Reveal", ["always", "hover"] as const, "always", {
          description: "`MessageActions` `reveal`. `hover` fades actions until the message is hovered, but keeps them visible on focus and touch.",
          propType: `"always" | "hover"`,
        }),
        control.boolean("showFeedback", "Feedback", true, {
          description: "Demo only: adds `ResponseFeedback` to the actions row.",
          propType: "—",
        }),
        control.text("footer", "Footer", "Today, 09:41", {
          description: "Meta line under the message.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <div className="flex w-full max-w-xl flex-col">
          <ChatMessage
            role="assistant"
            name="Lapis Assistant"
            avatar={assistantAvatar()}
            footer={p.footer || undefined}
            actions={
              <MessageActions reveal={p.reveal}>
                <MessageCopyAction text={TEXT.assistant} />
                <MessageRegenerateAction onClick={() => {}} />
                {p.showFeedback && <ResponseFeedback />}
              </MessageActions>
            }
          >
            {TEXT.assistant}
          </ChatMessage>
        </div>
      ),
      code: (p) =>
        jsx(
          "ChatMessage",
          {
            role: "assistant",
            name: "Lapis Assistant",
            avatar: expr("<AssistantAvatar />"),
            footer: p.footer || undefined,
            actions: expr(
              `(\n${indent(
                jsx("MessageActions", { reveal: nd<string>(p.reveal, "always") }, [
                  "<MessageCopyAction text={message.text} />",
                  "<MessageRegenerateAction onClick={regenerate} />",
                  p.showFeedback ? "<ResponseFeedback onValueChange={sendFeedback} />" : null,
                ]),
                2
              )}\n  )`
            ),
          },
          "{message.text}"
        ),
    }),
    defineScenario({
      id: "tool-and-system",
      name: "Tool and system messages",
      description: "A system marker line, a tool result in monospace and the assistant's answer.",
      controls: [
        control.text("systemText", "System text", "Conversation started · Today", {
          description: "Content of the `system` message, rendered as a `Marker` line.",
          propType: "ReactNode",
        }),
        control.select("toolStatus", "Tool status", ["done", "pending", "error"] as const, "done", {
          description: "`status` of the tool message.",
          propType: `"pending" | "streaming" | "done" | "error"`,
        }),
        control.text("toolName", "Tool name", "search_docs", {
          description: "`name` of the tool message; the header adds a wrench icon and the AI label.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <div className="flex w-full max-w-xl flex-col gap-6">
          <ChatMessage role="system">{p.systemText}</ChatMessage>
          <ChatMessage role="user">{TEXT.user}</ChatMessage>
          <ChatMessage role="tool" name={p.toolName} status={p.toolStatus} pendingLabel="Searching the docs…">
            {contentFor("tool", p.toolStatus)}
          </ChatMessage>
          {p.toolStatus === "done" && (
            <ChatMessage role="assistant" name="Lapis Assistant">
              {TEXT.assistant}
            </ChatMessage>
          )}
        </div>
      ),
      code: (p) =>
        [
          jsx("ChatMessage", { role: "system" }, p.systemText),
          jsx("ChatMessage", { role: "user" }, TEXT.user),
          jsx(
            "ChatMessage",
            {
              role: "tool",
              name: p.toolName,
              status: nd<string>(p.toolStatus, "done"),
              pendingLabel: p.toolStatus === "pending" ? "Searching the docs…" : undefined,
            },
            contentFor("tool", p.toolStatus) ?? undefined
          ),
          p.toolStatus === "done" ? jsx("ChatMessage", { role: "assistant", name: "Lapis Assistant" }, TEXT.assistant) : null,
        ]
          .filter(Boolean)
          .join("\n"),
    }),
    defineScenario({
      id: "rich-content",
      name: "Links, code and errors",
      description: "Markdown in a user bubble, pending indicators and a failed reply. Links, code and focus rings stay readable on every surface.",
      controls: [],
      render: () => (
        <div className="flex w-full max-w-xl flex-col gap-6">
          <ChatMessage role="user">
            <Markdown>{RICH_USER}</Markdown>
          </ChatMessage>
          <ChatMessage role="user" status="pending" pendingLabel="Uploading report.csv…" />
          <ChatMessage role="tool" name="export" status="pending" pendingLabel="Exporting…" />
          <ChatMessage role="assistant" status="error" content={RICH_ERROR} />
          <ChatMessage role="user" status="error">
            Not sent. <a className="underline" href="#export">Why messages fail</a> (<code>offline</code>)
          </ChatMessage>
        </div>
      ),
      code: () =>
        [
          `const question = ${JSON.stringify(RICH_USER)}`,
          "",
          `<ChatMessage role="user">
  <Markdown>{question}</Markdown>
</ChatMessage>`,
          jsx("ChatMessage", { role: "user", status: "pending", pendingLabel: "Uploading report.csv…" }),
          jsx("ChatMessage", { role: "tool", name: "export", status: "pending", pendingLabel: "Exporting…" }),
          jsx("ChatMessage", { role: "assistant", status: "error", content: RICH_ERROR }),
          `<ChatMessage role="user" status="error">
  Not sent. <a className="underline" href="#export">Why messages fail</a> (<code>offline</code>)
</ChatMessage>`,
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves through the message actions and the AI label's explainer (when it has one). The message itself is not focusable." },
    ],
    aria: [
      "Every bubble starts with visually hidden speaker text: \"You said:\", \"Assistant said:\", \"Tool output:\" or \"System:\". Override it with `speakerLabel`.",
      "While `pending` or `streaming`, the content has `aria-busy=\"true\"`. The content is never a live region, so streamed text is not read token by token.",
      "Start and finish are announced once each by a separate `ChatStatus` (`role=\"status\"`) region.",
      "Assistant and tool messages show `AiLabel` (a sparkle icon plus the text \"AI\"), so AI origin is in text, not colour.",
      "Avatars and the tool wrench icon are decorative; the speaker comes from the hidden label and `name`.",
      "`system` messages render as a `Marker` separator line.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships: the speaker is in the markup, not just implied by alignment or bubble colour.",
      "WCAG 4.1.3 Status Messages: use `ChatStatus` for \"Assistant is responding\" / \"Response complete\". Don't make the message or the thread `aria-live`.",
      "WCAG 2.2.2 Pause, Stop, Hide: offer Stop in the composer while a response streams. The pending shimmer is static under `prefers-reduced-motion`.",
      "WCAG 1.4.3 Contrast: on the filled user bubble, the colour tokens (`--foreground`, `--muted`, `--ring` and so on) switch to the primary foreground, so `Markdown`, code, the pending indicator and focus rings stay readable. Don't nest a surface with its own background, such as a `Card`, in a user message without also setting its text colour.",
      "WCAG 1.4.1 Use of Color: errors use the destructive surface plus text that says what failed and what to do next.",
      "Don't give each message a heading; the speaker label is enough to navigate the transcript.",
    ],
  },
})
