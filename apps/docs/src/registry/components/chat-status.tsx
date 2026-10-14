import { ChatMessage } from "@ctrl-k/lapis-react/components/chat-message"
import { ChatStatus, ChatStatusIndicator } from "@ctrl-k/lapis-react/components/chat-status"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const STATUSES = ["idle", "submitted", "streaming", "done", "stopped", "error"] as const

const DEFAULT_MESSAGES: Record<(typeof STATUSES)[number], string> = {
  idle: "",
  submitted: "Assistant is responding",
  streaming: "Assistant is responding",
  done: "Response complete",
  stopped: "Response stopped",
  error: "Response failed",
}

const status = control.select("status", "Status", STATUSES, "streaming", {
  description: "Current request state. Each change of the announced text is read once.",
  propType: `"idle" | "submitted" | "streaming" | "done" | "stopped" | "error"`,
})
const message = control.text("message", "One-off message", "", {
  description: "One-off announcement such as \"Copied\". Takes precedence over the status message while set.",
  propType: "string",
})

export const chatStatusDoc = defineComponent({
  slug: "chat-status",
  name: "Chat status",
  description:
    "Announces when an AI response starts and finishes, and shows a visible pending indicator before the first token.",
  category: "Chat",
  tags: ["ai", "chat", "status", "live region", "streaming", "loading", "thinking", "shimmer", "screen reader"],
  importPath: "@ctrl-k/lapis",
  subpath: "chat-status",
  imports: ["ChatStatus", "ChatStatusIndicator"],
  usage: [
    "Render one `ChatStatus` per conversation, outside the message list, and drive it from your request state. It is visually hidden and is the only thing that should speak while a response streams.",
    "Keep the streamed text out of live regions. Put `aria-busy` on the streaming message (ChatMessage does this) so it isn't read paragraph by paragraph.",
    "`submitted` and `streaming` share the text \"Assistant is responding\", so a response is announced once when it starts and once when it ends.",
    "Use `messages` to rename states for your product, and `message` for one-off confirmations such as \"Feedback sent\".",
    "Show `ChatStatusIndicator` straight away, before the first token arrives. Describe the actual task (\"Searching 3 documents…\"), not \"Thinking…\", and don't use human typing dots.",
    "Use `role=\"alert\"` (e.g. an Alert) for errors that need action; `ChatStatus` only gives a polite summary.",
  ],
  anatomy: [
    {
      name: "ChatStatus",
      description: "Visually hidden `role=\"status\"` region (`aria-live=\"polite\"`, `aria-atomic`) with `data-status`.",
    },
    {
      name: "ChatStatusIndicator",
      description: "Visible indicator: sparkle icon, task text with a shimmer, and a 2px gradient edge. Not a live region.",
    },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Chat status",
      description:
        "Pick a status to see what screen readers hear. The readout is for this demo only; `ChatStatus` itself renders nothing visible.",
      controls: [status, message],
      render: (p) => {
        const announced = p.message || DEFAULT_MESSAGES[p.status]
        return (
          <div className="flex flex-col gap-1 text-sm">
            <ChatStatus status={p.status} message={p.message || undefined} />
            <p className="text-muted-foreground">
              Status: <code className="font-mono text-foreground">{p.status}</code>
            </p>
            <p>
              <span className="text-muted-foreground">Announces: </span>
              {announced ? `"${announced}"` : "nothing"}
            </p>
          </div>
        )
      },
      code: (p) => jsx("ChatStatus", { status: p.status, message: p.message || undefined }),
    }),
    defineScenario({
      id: "custom-messages",
      name: "Custom messages",
      description: "Override the announced text per state with `messages`.",
      controls: [
        status,
        control.text("responding", "Responding text", "Drafting reply", {
          description: "Announced for `submitted` and `streaming`. Keep them the same so it's read once.",
          propType: "—",
        }),
        control.text("done", "Done text", "Reply ready", {
          description: "Announced for `done`.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const messages = { submitted: p.responding, streaming: p.responding, done: p.done }
        const announced = { ...DEFAULT_MESSAGES, ...messages }[p.status]
        return (
          <div className="flex flex-col gap-1 text-sm">
            <ChatStatus status={p.status} messages={messages} />
            <p>
              <span className="text-muted-foreground">Announces: </span>
              {announced ? `"${announced}"` : "nothing"}
            </p>
          </div>
        )
      },
      code: (p) =>
        jsx("ChatStatus", {
          status: p.status,
          messages: expr(
            `{\n  submitted: ${JSON.stringify(p.responding)},\n  streaming: ${JSON.stringify(p.responding)},\n  done: ${JSON.stringify(p.done)},\n}`
          ),
        }),
    }),
    defineScenario({
      id: "indicator",
      name: "Indicator",
      description: "Visible pending state with a task label. The shimmer is static under reduced motion.",
      controls: [
        control.text("children", "Task", "Searching 3 documents…", {
          description: "Describe the actual task. Defaults to \"Working…\".",
          propType: "ReactNode",
        }),
      ],
      render: (p) => <ChatStatusIndicator>{p.children || undefined}</ChatStatusIndicator>,
      code: (p) => jsx("ChatStatusIndicator", {}, nd(p.children, "Working…")),
    }),
    defineScenario({
      id: "in-message",
      name: "In a pending message",
      description:
        "ChatMessage shows the indicator while `status=\"pending\"` and has no content. Pair it with one ChatStatus for the conversation.",
      controls: [
        control.text("pendingLabel", "Pending label", "Reading the attached invoice…", {
          description: "ChatMessage prop passed to the indicator.",
          propType: "ReactNode",
        }),
        control.select("status", "ChatStatus status", ["submitted", "streaming"] as const, "submitted", {
          description: "Both announce \"Assistant is responding\".",
        }),
      ],
      render: (p) => (
        <div className="flex w-full max-w-lg flex-col gap-4">
          <ChatMessage role="user">What is the total on this invoice?</ChatMessage>
          <ChatMessage role="assistant" status="pending" pendingLabel={p.pendingLabel} />
          <ChatStatus status={p.status} />
        </div>
      ),
      code: (p) =>
        [
          jsx("ChatMessage", { role: "user" }, "What is the total on this invoice?"),
          jsx("ChatMessage", { role: "assistant", status: "pending", pendingLabel: p.pendingLabel }),
          jsx("ChatStatus", { status: p.status }),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [],
    aria: [
      "`ChatStatus` is `role=\"status\"` with `aria-live=\"polite\"` and `aria-atomic=\"true\"`, visually hidden with `sr-only`. Keep it mounted for the whole conversation so changes are announced.",
      "Its text only changes on start (\"Assistant is responding\") and finish (\"Response complete\", \"Response stopped\" or \"Response failed\"), so each response is announced twice at most.",
      "`ChatStatusIndicator` is not a live region and its gradient edge is `aria-hidden`; its task text is readable in place.",
    ],
    notes: [
      "WCAG 4.1.3 Status Messages: start and finish are announced without moving focus.",
      "WCAG 2.2.2 Pause, Stop, Hide: the text shimmer and gradient edge animate only when the user hasn't asked for reduced motion; under `prefers-reduced-motion: reduce` both are static.",
      "WCAG 1.4.1 Use of Color: the pending state is conveyed by the task text, not the gradient.",
      "Never put a live region on the streamed text or `aria-atomic` on the transcript: it causes repeated, partial announcements.",
      "Don't move focus to a new response when it arrives. Users can navigate to it after hearing \"Response complete\".",
    ],
  },
})
