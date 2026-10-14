import { useState } from "react"
import { GlobeIcon, RefreshCwIcon, SparklesIcon } from "lucide-react"

import { AiLabel } from "@ctrl-k/lapis-react/components/ai-label"
import { AiNotice } from "@ctrl-k/lapis-react/components/ai-notice"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { ChatMessage } from "@ctrl-k/lapis-react/components/chat-message"
import { ChatStatus, type ChatStatusValue } from "@ctrl-k/lapis-react/components/chat-status"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@ctrl-k/lapis-react/components/empty"
import {
  MessageActions,
  MessageCopyAction,
  MessageRegenerateAction,
} from "@ctrl-k/lapis-react/components/message-actions"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@ctrl-k/lapis-react/components/message-scroller"
import {
  PromptInput,
  PromptInputFooter,
  PromptInputHint,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  PromptSuggestion,
  PromptSuggestions,
  type PromptInputStatus,
} from "@ctrl-k/lapis-react/components/prompt-input"
import { ResponseFeedback } from "@ctrl-k/lapis-react/components/response-feedback"
import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group"

import { control, defineComponent, defineScenario } from "../define"

/* ------------------------------------------------------------------ */
/* Demo data                                                           */
/* ------------------------------------------------------------------ */

type Role = "user" | "assistant" | "system" | "tool"
type Status = "pending" | "streaming" | "done" | "error"

interface Msg {
  id: string
  role: Role
  text: string
  status?: Status
  name?: string
  pendingLabel?: string
}

const ASSISTANT = "Lapis Assistant"

const TRANSCRIPT: Msg[] = [
  { id: "m1", role: "system", text: "Today" },
  { id: "m2", role: "user", text: "Summarize the open support tickets about billing." },
  {
    id: "m3",
    role: "tool",
    name: "search_tickets",
    text: 'search_tickets({ tag: "billing", status: "open" }) returned 3 tickets',
  },
  {
    id: "m4",
    role: "assistant",
    text: "There are 3 open billing tickets. Two report a duplicate charge after upgrading to the Team plan (#4821, #4830). One asks for a VAT invoice for September (#4817). The duplicate charges look related: both happened on 2 October during the same billing run.",
  },
]

const STREAMING_TAIL: Msg[] = [
  { id: "m5", role: "user", text: "Draft a reply to the oldest duplicate-charge ticket." },
  {
    id: "m6",
    role: "assistant",
    status: "streaming",
    text: "Hi Dana, thanks for your patience. We found the duplicate charge from 2 October and have started a refund to",
  },
]

const SUGGESTIONS = [
  "Which customers are affected?",
  "Draft a status update for the team",
  "Group tickets by product area",
]

/* ------------------------------------------------------------------ */
/* Chat panel                                                          */
/* ------------------------------------------------------------------ */

interface PanelOptions {
  streaming: boolean
  suggestions: boolean
  notice: boolean
  reveal: "always" | "hover"
  empty?: boolean
  limitReached?: boolean
}

function AssistantActions({ text, reveal }: { text: string; reveal: "always" | "hover" }) {
  return (
    <div className="flex flex-wrap items-start gap-1">
      <MessageActions reveal={reveal}>
        <MessageCopyAction text={text} />
        <MessageRegenerateAction />
      </MessageActions>
      <ResponseFeedback />
    </div>
  )
}

function ChatPanelDemo({ streaming, suggestions, notice, reveal, empty = false, limitReached = false }: PanelOptions) {
  const [messages, setMessages] = useState<Msg[]>(() =>
    empty ? [] : streaming ? [...TRANSCRIPT, ...STREAMING_TAIL] : TRANSCRIPT
  )
  const [status, setStatus] = useState<PromptInputStatus>(streaming ? "streaming" : "ready")
  const [announce, setAnnounce] = useState<ChatStatusValue>(streaming ? "streaming" : "idle")
  const [draft, setDraft] = useState("")
  const [mode, setMode] = useState<string[]>([])
  const pending = status === "submitted" || status === "streaming"

  const send = (text: string) => {
    const n = messages.length
    setMessages((prev) => [
      ...prev,
      { id: `u${n}`, role: "user", text },
      {
        id: `a${n}`,
        role: "assistant",
        status: "pending",
        text: "",
        pendingLabel: mode.includes("web") ? "Searching the web and 3 tickets…" : "Searching 3 tickets…",
      },
    ])
    setDraft("")
    setStatus("submitted")
    setAnnounce("submitted")
  }

  const stop = () => {
    setMessages((prev) =>
      prev.map((m) =>
        m.status === "pending" || m.status === "streaming"
          ? { ...m, status: "done", text: m.text ? `${m.text}…` : "Stopped before a response was ready." }
          : m
      )
    )
    setStatus("ready")
    setAnnounce("stopped")
  }

  return (
    <section
      aria-labelledby="chat-panel-title"
      className="flex h-[36rem] w-full max-w-2xl flex-col overflow-hidden rounded-xl border bg-card text-card-foreground"
    >
      <header className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <h2 id="chat-panel-title" className="text-sm font-semibold">
          Support assistant
        </h2>
        <AiLabel explainer="Answers are generated from your team's open tickets and help-centre articles. It can't see payment details.">
          AI assistant
        </AiLabel>
      </header>

      <MessageScrollerProvider autoScroll defaultScrollPosition="end">
        <MessageScroller className="flex-1">
          <MessageScrollerViewport aria-label="Conversation">
            <MessageScrollerContent aria-live={pending ? "off" : undefined} className="px-4 py-4">
              {messages.length === 0 ? (
                <MessageScrollerItem messageId="empty">
                  <Empty className="border-0">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <SparklesIcon aria-hidden="true" />
                      </EmptyMedia>
                      <EmptyTitle>Ask about your support queue</EmptyTitle>
                      <EmptyDescription>
                        Summaries, drafts and trends from open tickets. Check anything you send to customers.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </MessageScrollerItem>
              ) : (
                messages.map((m) => (
                  <MessageScrollerItem key={m.id} messageId={m.id} scrollAnchor={m.role === "user"}>
                    <ChatMessage
                      role={m.role}
                      status={m.status}
                      name={m.role === "assistant" ? ASSISTANT : m.name}
                      pendingLabel={m.pendingLabel}
                      actions={
                        m.role === "assistant" && (m.status ?? "done") === "done" ? (
                          <AssistantActions text={m.text} reveal={reveal} />
                        ) : undefined
                      }
                    >
                      {m.text || undefined}
                    </ChatMessage>
                  </MessageScrollerItem>
                ))
              )}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>

      <div className="flex flex-col gap-2 border-t p-3">
        {suggestions && !pending && (
          <PromptSuggestions label="Suggested questions">
            {SUGGESTIONS.map((s) => (
              <PromptSuggestion key={s} onSelect={setDraft}>
                {s}
              </PromptSuggestion>
            ))}
          </PromptSuggestions>
        )}
        <PromptInput
          aria-label="Ask the support assistant"
          value={draft}
          onValueChange={setDraft}
          status={status}
          onStop={stop}
          onSubmit={send}
          disabled={limitReached}
          disabledReason="You've reached today's limit of 50 questions. It resets at 09:00."
        >
          <PromptInputTextarea placeholder="Ask about tickets, customers or trends" />
          <PromptInputFooter>
            <PromptInputTools>
              <ToggleGroup
                multiple
                size="sm"
                value={mode}
                onValueChange={(value) => setMode(value as string[])}
                aria-label="Sources"
              >
                <ToggleGroupItem value="web" aria-label="Include web results">
                  <GlobeIcon data-icon="inline-start" />
                  Web
                </ToggleGroupItem>
              </ToggleGroup>
              <PromptInputHint />
            </PromptInputTools>
            <PromptInputSubmit />
          </PromptInputFooter>
        </PromptInput>
        {notice && (
          <AiNotice variant="inline">
            Answers can be wrong. Check ticket numbers and amounts before replying to a customer.
          </AiNotice>
        )}
      </div>
      <ChatStatus status={announce} />
    </section>
  )
}

function ErrorPanelDemo({ kind }: { kind: "rate-limit" | "network" }) {
  const limit = kind === "rate-limit"
  return (
    <section
      aria-labelledby="chat-error-title"
      className="flex w-full max-w-2xl flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground"
    >
      <h2 id="chat-error-title" className="text-sm font-semibold">
        Support assistant
      </h2>
      <div className="flex flex-col gap-6">
        <ChatMessage role="user">Draft a reply to ticket #4821.</ChatMessage>
        <ChatMessage
          role="assistant"
          status="error"
          name={ASSISTANT}
          actions={
            limit ? undefined : (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline">
                  <RefreshCwIcon data-icon="inline-start" />
                  Try again
                </Button>
                <Button size="sm" variant="ghost">
                  Open ticket #4821
                </Button>
              </div>
            )
          }
        >
          {limit
            ? "Couldn't send: you've used today's 50 questions. Your draft is saved. You can reply from the ticket yourself, or ask again after 09:00."
            : "Couldn't reach the assistant because the connection dropped. Your question is kept. Try again, or open the ticket and reply yourself."}
        </ChatMessage>
      </div>
      <PromptInput
        aria-label="Ask the support assistant"
        defaultValue="Draft a reply to ticket #4821."
        status="error"
        disabled={limit}
        disabledReason="Daily limit reached (50 of 50). It resets at 09:00."
      >
        <PromptInputTextarea />
        <PromptInputFooter>
          <PromptInputTools>
            <PromptInputHint />
          </PromptInputTools>
          <PromptInputSubmit />
        </PromptInputFooter>
      </PromptInput>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Code                                                                */
/* ------------------------------------------------------------------ */

function panelCode(p: { suggestions: boolean; notice: boolean; reveal: string }) {
  const revealProp = p.reveal === "always" ? "" : ` reveal="${p.reveal}"`
  return `import {
  AiLabel, AiNotice, ChatMessage, ChatStatus, MessageActions, MessageCopyAction,
  MessageRegenerateAction, MessageScroller, MessageScrollerButton, MessageScrollerContent,
  MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport, PromptInput,
  PromptInputFooter, PromptInputHint, PromptInputSubmit, PromptInputTextarea, PromptInputTools,
  PromptSuggestion, PromptSuggestions, ResponseFeedback,
} from "@ctrl-k/lapis"

// status: "ready" | "submitted" | "streaming" | "error" (PromptInput)
// announce: "idle" | "submitted" | "streaming" | "done" | "stopped" | "error" (ChatStatus)
export function ChatPanel({ messages, status, announce, onSend, onStop }: ChatPanelProps) {
  const [draft, setDraft] = useState("")
  const pending = status === "submitted" || status === "streaming"

  return (
    <section aria-labelledby="chat-title" className="flex h-[36rem] flex-col rounded-xl border bg-card">
      <header className="flex items-center justify-between border-b px-4 py-3">
        <h2 id="chat-title" className="text-sm font-semibold">Support assistant</h2>
        <AiLabel explainer="Answers come from your open tickets and help-centre articles.">
          AI assistant
        </AiLabel>
      </header>

      <MessageScrollerProvider autoScroll defaultScrollPosition="end">
        <MessageScroller className="flex-1">
          <MessageScrollerViewport aria-label="Conversation">
            {/* Silence the log while a response streams; ChatStatus announces it instead. */}
            <MessageScrollerContent aria-live={pending ? "off" : undefined} className="p-4">
              {messages.map((m) => (
                <MessageScrollerItem key={m.id} messageId={m.id} scrollAnchor={m.role === "user"}>
                  <ChatMessage
                    role={m.role}
                    status={m.status}
                    name={m.role === "assistant" ? "Lapis Assistant" : m.toolName}
                    pendingLabel="Searching 3 tickets…"
                    actions={m.role === "assistant" && m.status === "done" && (
                      <div className="flex flex-wrap items-start gap-1">
                        <MessageActions${revealProp}>
                          <MessageCopyAction text={m.text} />
                          <MessageRegenerateAction onClick={() => regenerate(m.id)} />
                        </MessageActions>
                        <ResponseFeedback onValueChange={(v) => rate(m.id, v)} />
                      </div>
                    )}
                  >
                    {m.text}
                  </ChatMessage>
                </MessageScrollerItem>
              ))}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>

      <div className="flex flex-col gap-2 border-t p-3">${
        p.suggestions
          ? `
        {!pending && (
          <PromptSuggestions label="Suggested questions">
            <PromptSuggestion onSelect={setDraft}>Which customers are affected?</PromptSuggestion>
            <PromptSuggestion onSelect={setDraft}>Draft a status update for the team</PromptSuggestion>
          </PromptSuggestions>
        )}`
          : ""
      }
        <PromptInput
          value={draft}
          onValueChange={setDraft}
          status={status}
          onSubmit={(text) => {
            onSend(text)
            setDraft("") // controlled: clear it yourself
          }}
          onStop={onStop}
        >
          <PromptInputTextarea placeholder="Ask about tickets, customers or trends" />
          <PromptInputFooter>
            <PromptInputTools>
              <PromptInputHint />
            </PromptInputTools>
            <PromptInputSubmit />
          </PromptInputFooter>
        </PromptInput>${
          p.notice
            ? `
        <AiNotice variant="inline">
          Answers can be wrong. Check ticket numbers and amounts before replying to a customer.
        </AiNotice>`
            : ""
        }
      </div>
      {/* The only live announcement: start once, finish (or stop, or fail) once. */}
      <ChatStatus status={announce} />
    </section>
  )
}`
}

/* ------------------------------------------------------------------ */
/* Doc                                                                 */
/* ------------------------------------------------------------------ */

const streaming = control.boolean("streaming", "Streaming", false, {
  description: "Demo only: start mid-response, with Stop in place of Send and the log silenced.",
  propType: "—",
})
const suggestions = control.boolean("suggestions", "Suggestions", true, {
  description: "Show suggestion chips above the composer (hidden while a response is pending).",
  propType: "—",
})
const notice = control.boolean("notice", "AI notice", true, {
  description: "Show the specific caveat under the composer.",
  propType: "—",
})
const reveal = control.select("reveal", "Actions reveal", ["always", "hover"] as const, "always", {
  description: "`MessageActions` `reveal`. `hover` still shows them on focus and on touch.",
  propType: `"always" | "hover"`,
})

export const chatPanelDoc = defineComponent({
  slug: "chat-panel",
  name: "Chat Panel",
  description:
    "A complete AI chat: transcript with user, tool and assistant messages, streaming state, announcements, suggestions and a composer.",
  category: "Chat",
  tags: ["chat", "assistant", "conversation", "copilot", "streaming", "composer", "pattern"],
  importPath: "@ctrl-k/lapis",
  imports: [
    "ChatMessage",
    "ChatStatus",
    "MessageScroller",
    "PromptInput",
    "PromptSuggestions",
    "MessageActions",
    "ResponseFeedback",
    "AiLabel",
    "AiNotice",
  ],
  usage: [
    "A pattern, not a component: compose it from the chat primitives (`MessageScroller`, `ChatMessage`) and the AI tier (`PromptInput`, `ChatStatus`, `MessageActions`, `ResponseFeedback`, `AiLabel`, `AiNotice`).",
    "Disclose AI at first interaction: an `AiLabel` that names the feature in the panel header (with an explainer) plus a specific `AiNotice` near the output.",
    "Stream into a message that has `aria-busy` (ChatMessage does this for `pending` and `streaming`), silence the `role=\"log\"` while pending, and let `ChatStatus` announce start and finish once.",
    "Keep focus in the composer after sending; never move focus when content arrives. `MessageScrollerButton` gives a way back to the latest message.",
    "Progress copy describes the task (\"Searching 3 tickets…\"), not \"Thinking…\". Errors say what failed, why, and offer two ways forward, and the draft is kept.",
    "Hide suggestion chips while a response is pending so they don't compete with Stop.",
  ],
  anatomy: [
    { name: "Header", description: "`h2` title and an `AiLabel` with an explainer popover." },
    { name: "MessageScroller", description: "Named viewport (`aria-label=\"Conversation\"`) and `role=\"log\"` content; one `MessageScrollerItem` per message, user turns as scroll anchors." },
    { name: "ChatMessage", description: "Speaker text, AI label, bubble, actions. `system` renders as a Marker; `tool` as an outlined bubble." },
    { name: "PromptSuggestions", description: "Labelled group of chips that fill the draft." },
    { name: "PromptInput", description: "Composer with hint, mode toggles and the Send/Stop button." },
    { name: "AiNotice", description: "Inline caveat specific to this assistant." },
    { name: "ChatStatus", description: "Visually hidden `role=\"status\"` that announces start and finish." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Chat panel",
      description:
        "Transcript with a date marker, user, tool and assistant messages. Send a message to see the pending state; Stop ends it. Turn on Streaming to start mid-response.",
      controls: [streaming, suggestions, notice, reveal],
      render: (p) => <ChatPanelDemo key={String(p.streaming)} {...p} />,
      code: (p) => panelCode(p),
    }),
    defineScenario({
      id: "empty",
      name: "Empty state",
      description: "First run: an Empty state that sets scope, with starter suggestions next to the composer.",
      controls: [suggestions, notice],
      render: (p) => <ChatPanelDemo streaming={false} reveal="always" empty {...p} />,
      code: (p) => panelCode({ ...p, reveal: "always" }),
    }),
    defineScenario({
      id: "errors",
      name: "Errors and limits",
      description:
        "A failed response on a destructive bubble with two ways forward. At the usage limit the composer is disabled with a visible reason; the draft is kept.",
      controls: [
        control.select("kind", "Failure", ["network", "rate-limit"] as const, "network", {
          description: "`network`: offer Try again and a manual path. `rate-limit`: disable the composer and say when it resets.",
          propType: "—",
        }),
      ],
      render: (p) => <ErrorPanelDemo key={p.kind} kind={p.kind} />,
      code: (p) =>
        p.kind === "network"
          ? `<ChatMessage role="assistant" status="error" name="Lapis Assistant"
  actions={
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={retry}>
        <RefreshCwIcon data-icon="inline-start" />
        Try again
      </Button>
      <Button size="sm" variant="ghost" onClick={openTicket}>Open ticket #4821</Button>
    </div>
  }
>
  Couldn't reach the assistant because the connection dropped. Your question is kept.
  Try again, or open the ticket and reply yourself.
</ChatMessage>

<PromptInput defaultValue={draft} status="error">…</PromptInput>`
          : `<ChatMessage role="assistant" status="error" name="Lapis Assistant">
  Couldn't send: you've used today's 50 questions. Your draft is saved.
  You can reply from the ticket yourself, or ask again after 09:00.
</ChatMessage>

<PromptInput
  defaultValue={draft}
  disabled
  disabledReason="Daily limit reached (50 of 50). It resets at 09:00."
>
  …
</PromptInput>`,
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves through the AI label, the transcript viewport (scrollable with arrow keys), message actions, feedback, suggestions, the composer and Send/Stop." },
      { key: "Enter", action: "In the composer: sends the message. Ignored during IME composition and while a response is pending." },
      { key: "Shift + Enter", action: "In the composer: inserts a new line." },
      { key: "Enter / Space", action: "On Stop: ends the pending response. Stop replaces Send in the same position, so focus stays put." },
      { key: "Escape", action: "Closes the AI label explainer and returns focus to it." },
    ],
    aria: [
      "The viewport is `role=\"region\"` named \"Conversation\"; the content is `role=\"log\"` (implicitly `aria-live=\"polite\"`). While a response is pending the demo sets `aria-live=\"off\"` on the log so partial text isn't read out.",
      "Each message starts with visually hidden speaker text (\"You said:\", \"Assistant said:\", \"Tool output:\"). Assistant and tool messages carry the AI label in text.",
      "The streaming message has `aria-busy=\"true\"` until it is done. `ChatStatus` (`role=\"status\"`) announces \"Assistant is responding\" once and \"Response complete\" or \"Response stopped\" once.",
      "Send/Stop is one button whose name changes (\"Send message\" / \"Stop generating\"); an empty draft sets `aria-disabled` so it stays focusable.",
      "Feedback thumbs expose `aria-pressed`; copy confirms through a status region.",
    ],
    notes: [
      "WCAG 2.2.2 Pause, Stop, Hide: streamed output is auto-updating content, so Stop is always visible, named and in the tab order while pending.",
      "WCAG 4.1.3 Status Messages: start, finish, stop and copy confirmations are announced without moving focus.",
      "WCAG 2.4.3 Focus Order: focus stays in the composer after sending and never jumps to new content.",
      "WCAG 1.4.1 Use of Color: AI identity, tool calls and errors are named in text, not just tinted.",
      "WCAG 2.3.3 Animation from Interactions: the pending shimmer is static under `prefers-reduced-motion`.",
      "Test streaming with real screen readers (at least NVDA + Firefox and VoiceOver + Safari); `role=\"log\"` behaviour with appended markdown varies.",
    ],
  },
})
