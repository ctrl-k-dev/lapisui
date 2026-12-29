import { useState } from "react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { ChatMessage } from "@ctrl-k/lapis-react/components/chat-message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
} from "@ctrl-k/lapis-react/components/message-scroller"

import { control, defineComponent, defineScenario } from "../define"

interface Turn {
  id: string
  role: "user" | "assistant" | "system"
  text: string
}

const THREAD: Turn[] = [
  { id: "d1", role: "system", text: "Monday" },
  { id: "u1", role: "user", text: "What changed in the refund policy this quarter?" },
  { id: "a1", role: "assistant", text: "Refunds for annual plans are now prorated by month instead of by day. The 14-day full-refund window is unchanged." },
  { id: "u2", role: "user", text: "Does that apply to existing customers?" },
  { id: "a2", role: "assistant", text: "Only to plans that renew after 1 October. Customers who renewed before then keep the old terms until their next renewal." },
  { id: "d2", role: "system", text: "Today" },
  { id: "u3", role: "user", text: "Draft a short note for the support team." },
  { id: "a3", role: "assistant", text: "From 1 October, annual-plan refunds are prorated by month. The 14-day full-refund window still applies. Customers who renewed earlier keep the old terms until they renew." },
  { id: "u4", role: "user", text: "Add a line about where to find the full policy." },
  { id: "a4", role: "assistant", text: "Added: \"The full policy is in the help centre under Billing → Refunds.\"" },
]

const POSITIONS = ["end", "last-anchor", "start"] as const

function Thread({ turns }: { turns: Turn[] }) {
  return turns.map((t) => (
    <MessageScrollerItem key={t.id} messageId={t.id} scrollAnchor={t.role === "user"}>
      <ChatMessage role={t.role} name={t.role === "assistant" ? "Lapis Assistant" : undefined}>
        {t.text}
      </ChatMessage>
    </MessageScrollerItem>
  ))
}

const THREAD_CODE = `{messages.map((message) => (
  <MessageScrollerItem
    key={message.id}
    messageId={message.id}
    scrollAnchor={message.role === "user"}
  >
    <ChatMessage role={message.role}>{message.text}</ChatMessage>
  </MessageScrollerItem>
))}`

function scrollerCode({
  autoScroll,
  position,
  label,
}: {
  autoScroll: boolean
  position: (typeof POSITIONS)[number]
  label: string
}) {
  const provider = [
    "<MessageScrollerProvider",
    autoScroll ? " autoScroll" : "",
    position === "end" ? "" : ` defaultScrollPosition="${position}"`,
    ">",
  ].join("")
  const inner = THREAD_CODE.split("\n")
    .map((line) => `        ${line}`)
    .join("\n")
  return `<div className="h-80 rounded-xl border">
  ${provider}
    <MessageScroller>
      <MessageScrollerViewport aria-label="${label}">
        <MessageScrollerContent className="p-4">
${inner}
        </MessageScrollerContent>
      </MessageScrollerViewport>
      <MessageScrollerButton />
    </MessageScroller>
  </MessageScrollerProvider>
</div>`
}

export const messageScrollerDoc = defineComponent({
  slug: "message-scroller",
  name: "Message scroller",
  description:
    "The scrolling transcript of a conversation: follows new messages, anchors each turn and offers a jump to the latest.",
  category: "Chat",
  tags: ["chat", "scroll", "transcript", "thread", "log", "auto-scroll", "stick to bottom", "jump to latest"],
  importPath: "@ctrl-k/lapis",
  subpath: "message-scroller",
  imports: [
    "MessageScrollerProvider",
    "MessageScroller",
    "MessageScrollerViewport",
    "MessageScrollerContent",
    "MessageScrollerItem",
    "MessageScrollerButton",
    "useMessageScroller",
    "useMessageScrollerScrollable",
    "useMessageScrollerVisibility",
  ],
  usage: [
    "Use MessageScroller for any conversation that scrolls. Don't hand-roll an `overflow-y-auto` container with scroll math, and don't use ScrollArea.",
    "Nest the parts in order: `MessageScrollerProvider` → `MessageScroller` → `MessageScrollerViewport` → `MessageScrollerContent` → one `MessageScrollerItem` per message or Marker. `MessageScrollerButton` goes inside `MessageScroller`, after the viewport.",
    "Give the scroller a bounded height (a flex child with `flex-1 min-h-0`, or a fixed height).",
    "`autoScroll` follows the live edge while a response streams and stops the moment the user scrolls up. Mark user turns with `scrollAnchor` so the question that started a turn stays in view.",
    "`defaultScrollPosition` sets where a saved transcript opens: `end` (default), `last-anchor` (the start of the latest turn) or `start`.",
    "Name the viewport after the conversation (`aria-label=\"Conversation with Support assistant\"`). While a response streams, set `aria-live=\"off\"` on `MessageScrollerContent` and announce start and finish with `ChatStatus`.",
    "Reach for `useMessageScroller` (`scrollToEnd`, `scrollToMessage`) and the other hooks only for behaviour the parts don't cover, such as \"jump to the first unread\".",
  ],
  anatomy: [
    { name: "MessageScrollerProvider", description: "State and options: `autoScroll`, `defaultScrollPosition`, `scrollMargin`." },
    { name: "MessageScroller", description: "Positioning root for the viewport and the jump button." },
    { name: "MessageScrollerViewport", description: "The scroll container: `role=\"region\"`, named by `aria-label` (default \"Messages\"), focusable, with edge fades." },
    { name: "MessageScrollerContent", description: "`role=\"log\"` column with `aria-relevant=\"additions\"` and a 1.5rem gap." },
    { name: "MessageScrollerItem", description: "Wraps each message. `messageId` is required for jumping; `scrollAnchor` marks user turns." },
    { name: "MessageScrollerButton", description: "\"Scroll to end\" button that appears only when the latest message is out of view." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Message scroller",
      description: "A saved transcript in a fixed-height panel. Scroll up to bring in the jump-to-latest button.",
      controls: [
        control.boolean("autoScroll", "Auto-scroll", true, {
          description: "Follow new content while the user is at the bottom.",
        }),
        control.select("position", "Default scroll position", POSITIONS, "end", {
          description: "Where the transcript opens: the end, the start of the last turn, or the top.",
          propType: `"end" | "last-anchor" | "start"`,
        }),
        control.text("label", "Viewport label", "Conversation", {
          description: "`aria-label` of `MessageScrollerViewport`. Defaults to \"Messages\".",
          propType: "string",
        }),
      ],
      render: (p) => (
        <div key={p.position} className="h-80 w-full max-w-xl rounded-xl border bg-card">
          <MessageScrollerProvider autoScroll={p.autoScroll} defaultScrollPosition={p.position}>
            <MessageScroller>
              <MessageScrollerViewport aria-label={p.label || undefined}>
                <MessageScrollerContent className="p-4">
                  <Thread turns={THREAD} />
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton />
            </MessageScroller>
          </MessageScrollerProvider>
        </div>
      ),
      code: (p) => scrollerCode(p),
    }),
    defineScenario({
      id: "follow",
      name: "Following new messages",
      description:
        "Press Add a turn to append a question and an answer. With auto-scroll the view follows; scroll up first and it stays put while the jump button appears.",
      controls: [
        control.boolean("autoScroll", "Auto-scroll", true, {
          description: "Follow new content while the user is at the bottom.",
        }),
      ],
      render: (p) => <FollowDemo key={String(p.autoScroll)} autoScroll={p.autoScroll} />,
      code: (p) => `const [messages, setMessages] = useState(initialMessages)

<div className="flex h-80 flex-col rounded-xl border">
  <MessageScrollerProvider${p.autoScroll ? " autoScroll" : ""}>
    <MessageScroller className="flex-1">
      <MessageScrollerViewport aria-label="Conversation">
        <MessageScrollerContent className="p-4">
${THREAD_CODE.split("\n").map((l) => `          ${l}`).join("\n")}
        </MessageScrollerContent>
      </MessageScrollerViewport>
      <MessageScrollerButton />
    </MessageScroller>
  </MessageScrollerProvider>
</div>`,
    }),
    defineScenario({
      id: "jump",
      name: "Jump to a message",
      description:
        "`useMessageScroller().scrollToMessage(id)` from a control inside the provider, e.g. a list of questions. Opens at the top, so the jump-to-end button is visible.",
      controls: [
        control.select("align", "Align", ["start", "center"] as const, "start", {
          description: "`align` option passed to `scrollToMessage`.",
          propType: `"start" | "center" | "end" | "nearest"`,
        }),
      ],
      render: (p) => <JumpDemo align={p.align} />,
      code: (p) => `/** Short labels for the user turns in THREAD. */
const QUESTIONS: [string, string][] = [
  ["u1", "Policy changes"],
  ["u2", "Existing customers"],
  ["u3", "Note for support"],
  ["u4", "Link to policy"],
]

function QuestionIndex({ questions }) {
  const { scrollToMessage } = useMessageScroller()
  return (
    <nav aria-label="Questions in this conversation">
      {questions.map((q) => (
        <Button key={q.id} variant="ghost" size="sm"
          onClick={() => scrollToMessage(q.id, { align: "${p.align}", behavior: "smooth" })}>
          {q.text}
        </Button>
      ))}
    </nav>
  )
}

<MessageScrollerProvider defaultScrollPosition="start">
  <QuestionIndex questions={userMessages} />
  <MessageScroller>
    <MessageScrollerViewport aria-label="Conversation">
      <MessageScrollerContent className="p-4">{/* items */}</MessageScrollerContent>
    </MessageScrollerViewport>
    <MessageScrollerButton />
  </MessageScroller>
</MessageScrollerProvider>`,
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Focuses the viewport (it has `tabIndex=0`), then the interactive content inside the messages, then the jump button when it is visible." },
      { key: "Arrow keys / Page Up / Page Down / Home / End / Space", action: "Scroll the focused viewport. Any of these keys stops auto-follow, like a wheel or touch scroll." },
      { key: "Enter / Space", action: "On the jump button: scrolls to the latest message and moves focus to the viewport." },
    ],
    aria: [
      "`MessageScrollerViewport` is `role=\"region\"` with `aria-label` (default \"Messages\") and is focusable, so keyboard users can scroll it (WCAG 2.1.1).",
      "`MessageScrollerContent` is `role=\"log\"` with `aria-relevant=\"additions\"`, which is implicitly `aria-live=\"polite\"`: whole new messages are announced. Set `aria-live=\"off\"` while a response streams so partial text isn't read, and use `ChatStatus` for \"Assistant is responding\" / \"Response complete\".",
      "`MessageScrollerButton` is named \"Scroll to end\" (visually hidden text). While the latest message is already in view it is `inert` and out of the tab order.",
      "When the jump button is used from the keyboard, focus moves to the viewport, because the button becomes `inert` once the latest message is in view. A mouse click leaves focus where it was, such as the composer.",
      "Each `MessageScrollerItem` is a plain `<div>` with `data-message-id`; the message inside supplies the speaker text.",
    ],
    notes: [
      "WCAG 2.4.3 Focus Order: new content never moves focus, and the jump button hands focus to the viewport instead of dropping it. Auto-scroll only follows when the user is already at the bottom.",
      "WCAG 2.2.2 Pause, Stop, Hide: the user can stop the auto-scroll at any time by scrolling, and Stop in the composer halts the stream.",
      "WCAG 1.4.10 Reflow: the viewport scrolls vertically only; long words and code should wrap or scroll inside their own block.",
      "Don't add `aria-atomic=\"true\"` to the log: every change would re-read the whole transcript.",
      "Test streaming with NVDA + Firefox and VoiceOver + Safari; log announcements of appended markdown differ between them.",
    ],
  },
})

/* ------------------------------------------------------------------ */
/* Demos                                                               */
/* ------------------------------------------------------------------ */

const EXTRA: [string, string][] = [
  ["Who approved the change?", "The finance lead approved it on 12 September; the decision log has the details."],
  ["Is there a customer-facing announcement?", "Yes, an email went out on 20 September and the help-centre page was updated the same day."],
  ["Summarize this conversation in one line.", "Annual refunds are now prorated by month for renewals after 1 October; the 14-day window is unchanged."],
]

function FollowDemo({ autoScroll }: { autoScroll: boolean }) {
  const [turns, setTurns] = useState<Turn[]>(THREAD.slice(0, 5))
  const added = Math.max(0, turns.length - 5) / 2
  const next = EXTRA[added % EXTRA.length]!
  return (
    <div className="flex w-full max-w-xl flex-col gap-3">
      <div className="flex h-80 flex-col rounded-xl border bg-card">
        <MessageScrollerProvider autoScroll={autoScroll}>
          <MessageScroller className="flex-1">
            <MessageScrollerViewport aria-label="Conversation">
              <MessageScrollerContent className="p-4">
                <Thread turns={turns} />
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
      </div>
      <Button
        variant="outline"
        className="self-start"
        onClick={() =>
          setTurns((all) => [
            ...all,
            { id: `xu${all.length}`, role: "user", text: next[0] },
            { id: `xa${all.length}`, role: "assistant", text: next[1] },
          ])
        }
      >
        Add a turn
      </Button>
    </div>
  )
}

/** Short labels for the user turns in THREAD. */
const QUESTIONS: [string, string][] = [
  ["u1", "Policy changes"],
  ["u2", "Existing customers"],
  ["u3", "Note for support"],
  ["u4", "Link to policy"],
]

function QuestionIndex({ align }: { align: "start" | "center" }) {
  // Must render inside MessageScrollerProvider.
  const { scrollToMessage } = useMessageScroller()
  return (
    <nav aria-label="Questions in this conversation" className="flex flex-wrap gap-1">
      {QUESTIONS.map(([id, label]) => (
        <Button key={id} variant="ghost" size="sm" onClick={() => scrollToMessage(id, { align, behavior: "smooth" })}>
          {label}
        </Button>
      ))}
    </nav>
  )
}

function JumpDemo({ align }: { align: "start" | "center" }) {
  return (
    <MessageScrollerProvider defaultScrollPosition="start">
      <div className="flex w-full max-w-xl flex-col gap-3">
        <QuestionIndex align={align} />
        <div className="h-72 rounded-xl border bg-card">
          <MessageScroller>
            <MessageScrollerViewport aria-label="Conversation">
              <MessageScrollerContent className="p-4">
                <Thread turns={THREAD} />
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </div>
      </div>
    </MessageScrollerProvider>
  )
}
