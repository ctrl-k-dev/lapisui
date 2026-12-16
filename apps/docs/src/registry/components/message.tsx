import { CopyIcon, RefreshCwIcon, SparklesIcon } from "lucide-react"

import { AiLabel } from "@ctrl-k/lapis-react/components/ai-label"
import { Avatar, AvatarFallback } from "@ctrl-k/lapis-react/components/avatar"
import { Bubble, BubbleContent } from "@ctrl-k/lapis-react/components/bubble"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { ChatStatus, ChatStatusIndicator } from "@ctrl-k/lapis-react/components/chat-status"
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageGroup,
  MessageHeader,
} from "@ctrl-k/lapis-react/components/message"
import { Timestamp } from "@ctrl-k/lapis-react/components/timestamp"

import { control, defineComponent, defineScenario, indent, jsx, nd } from "../define"

const TIME_ONLY: Intl.DateTimeFormatOptions = { timeStyle: "short" }

const ALIGNS = ["start", "end"] as const
const BUBBLE_VARIANTS = ["default", "secondary", "muted", "tinted", "outline", "ghost"] as const

const align = control.select("align", "Align", ALIGNS, "start", {
  description: "`end` is the current user's side (row reversed); `start` is everyone else.",
})

const SENDERS = {
  start: { name: "Priya Shah", initials: "PS" },
  end: { name: "You", initials: "KZ" },
} as const

export const messageDoc = defineComponent({
  slug: "message",
  name: "Message",
  description: "One row of a conversation: avatar, sender, message surface and footer, aligned to a side.",
  category: "Chat",
  tags: ["chat", "conversation", "message row", "avatar", "sender", "timestamp", "assistant", "thread"],
  importPath: "@ctrl-k/lapis",
  subpath: "message",
  imports: ["MessageGroup", "Message", "MessageAvatar", "MessageContent", "MessageHeader", "MessageFooter"],
  usage: [
    "Use Message for each row in a thread instead of building the row from flex `div`s. Put the surface (`Bubble`), attachments and actions inside `MessageContent`.",
    "Set `align=\"end\"` for the current user and `align=\"start\"` for everyone else, and pass the same `align` to the `Bubble` inside.",
    "Make the speaker available as text: a visible `MessageHeader` with the name, or a visually hidden prefix (`<span className=\"sr-only\">You said: </span>`) when the header is hidden.",
    "Group consecutive rows from one sender with `MessageGroup`. Show the name once on the first row and the avatar once on the last.",
    "Put a `Timestamp` in `MessageFooter` for the time (it renders a localised `<time dateTime>`; use `format=\"relative\"` for \"5 minutes ago\"), and message actions (copy, retry) for assistant answers. Keep actions visible, not hover-only.",
    "For AI answers put an `AiLabel` in the header, use a neutral mark in the avatar (not a human face) and a `ghost` Bubble for long answers. `ChatMessage` does all of this for you.",
    "Inside a `MessageScroller`, wrap each Message (or MessageGroup) in a `MessageScrollerItem`.",
  ],
  anatomy: [
    { name: "MessageGroup", description: "Optional column of consecutive Message rows from one sender." },
    { name: "Message", description: "Root row. `align` sets the side; `end` reverses the row." },
    { name: "MessageAvatar", description: "Round slot for an `Avatar`, aligned to the bottom of the row. Moves up when the row has a footer." },
    { name: "MessageContent", description: "Column holding the header, surface, attachments and footer. Children align to the row's side." },
    { name: "MessageHeader", description: "Small muted line above the surface, usually the sender name." },
    { name: "MessageFooter", description: "Small muted line below the surface: timestamp, delivery state or actions." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Message",
      description: "A single row with avatar, sender, bubble and timestamp.",
      controls: [
        align,
        control.boolean("avatar", "Avatar", true, { description: "Renders `MessageAvatar`.", propType: "—" }),
        control.boolean("header", "Header", true, {
          description: "Renders `MessageHeader` with the sender name. When hidden, a visually hidden speaker prefix is added instead.",
          propType: "—",
        }),
        control.boolean("footer", "Footer", true, { description: "Renders `MessageFooter` with a timestamp.", propType: "—" }),
        control.select("variant", "Bubble variant", BUBBLE_VARIANTS, "muted", {
          description: "Variant of the `Bubble` inside the row.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const sender = SENDERS[p.align]
        return (
          <div className="w-full max-w-md">
            <Message align={p.align}>
              {p.avatar && (
                <MessageAvatar aria-hidden="true">
                  <Avatar>
                    <AvatarFallback>{sender.initials}</AvatarFallback>
                  </Avatar>
                </MessageAvatar>
              )}
              <MessageContent>
                {p.header && <MessageHeader>{sender.name}</MessageHeader>}
                <Bubble variant={p.variant} align={p.align}>
                  <BubbleContent>
                    {!p.header && <span className="sr-only">{sender.name === "You" ? "You said: " : `${sender.name} said: `}</span>}
                    Can we move the review to Thursday?
                  </BubbleContent>
                </Bubble>
                {p.footer && (
                  <MessageFooter>
                    <Timestamp date="2026-10-13T09:41" options={TIME_ONLY} locale="en-US" />
                  </MessageFooter>
                )}
              </MessageContent>
            </Message>
          </div>
        )
      },
      code: (p) => {
        const sender = SENDERS[p.align]
        return jsx("Message", { align: nd(p.align, "start") }, [
          p.avatar
            ? jsx(
                "MessageAvatar",
                { "aria-hidden": "true" },
                jsx("Avatar", {}, jsx("AvatarFallback", {}, sender.initials))
              )
            : null,
          jsx("MessageContent", {}, [
            p.header ? jsx("MessageHeader", {}, sender.name) : null,
            jsx(
              "Bubble",
              { variant: nd(p.variant, "default"), align: nd(p.align, "start") },
              jsx("BubbleContent", {}, [
                p.header ? null : `<span className="sr-only">${sender.name === "You" ? "You said: " : `${sender.name} said: `}</span>`,
                "Can we move the review to Thursday?",
              ])
            ),
            p.footer
              ? jsx("MessageFooter", {}, `<Timestamp date="2026-10-13T09:41" options={{ timeStyle: "short" }} />`)
              : null,
          ]),
        ])
      },
    }),
    defineScenario({
      id: "group",
      name: "Group",
      description: "Consecutive rows from one sender: the name on the first row, the avatar on the last.",
      controls: [
        align,
        control.select("variant", "Bubble variant", BUBBLE_VARIANTS, "muted", {
          description: "Variant of the `Bubble` in each row.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const sender = SENDERS[p.align]
        const lines = ["The numbers are in.", "Revenue is up 12% on last quarter.", "I'll share the deck after lunch."]
        return (
          <div className="w-full max-w-md">
            <MessageGroup>
              {lines.map((line, index) => {
                const first = index === 0
                const last = index === lines.length - 1
                return (
                  <Message key={line} align={p.align}>
                    <MessageAvatar aria-hidden="true" className={last ? undefined : "invisible"}>
                      {last && (
                        <Avatar>
                          <AvatarFallback>{sender.initials}</AvatarFallback>
                        </Avatar>
                      )}
                    </MessageAvatar>
                    <MessageContent>
                      {first && <MessageHeader>{sender.name}</MessageHeader>}
                      <Bubble variant={p.variant} align={p.align}>
                        <BubbleContent>{line}</BubbleContent>
                      </Bubble>
                    </MessageContent>
                  </Message>
                )
              })}
            </MessageGroup>
          </div>
        )
      },
      code: (p) => {
        const sender = SENDERS[p.align]
        const bubble = (text: string) =>
          jsx("Bubble", { variant: nd(p.variant, "default"), align: nd(p.align, "start") }, jsx("BubbleContent", {}, text))
        const alignProp = { align: nd(p.align, "start") }
        return jsx("MessageGroup", {}, [
          jsx("Message", alignProp, [
            `{/* Keeps the column aligned; only the last row shows the avatar. */}`,
            `<MessageAvatar aria-hidden="true" className="invisible" />`,
            jsx("MessageContent", {}, [jsx("MessageHeader", {}, sender.name), bubble("The numbers are in.")]),
          ]),
          jsx("Message", alignProp, [
            `<MessageAvatar aria-hidden="true" className="invisible" />`,
            jsx("MessageContent", {}, bubble("Revenue is up 12% on last quarter.")),
          ]),
          jsx("Message", alignProp, [
            jsx("MessageAvatar", { "aria-hidden": "true" }, jsx("Avatar", {}, jsx("AvatarFallback", {}, sender.initials))),
            jsx("MessageContent", {}, bubble("I'll share the deck after lunch.")),
          ]),
        ])
      },
    }),
    defineScenario({
      id: "assistant",
      name: "Assistant answer",
      description: "An AI answer in a `ghost` bubble with actions, and its streaming state.",
      controls: [
        control.boolean("streaming", "Streaming", false, {
          description:
            "Sets `aria-busy` on the row, shows `ChatStatusIndicator` and hides the actions until the answer is complete.",
          propType: "—",
        }),
        control.select("variant", "Bubble variant", BUBBLE_VARIANTS, "ghost", {
          description: "Variant of the answer `Bubble`. `ghost` suits long, formatted answers.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-md">
          <Message aria-busy={p.streaming || undefined}>
            <MessageAvatar aria-hidden="true">
              <Avatar>
                <AvatarFallback>
                  <SparklesIcon className="size-4" />
                </AvatarFallback>
              </Avatar>
            </MessageAvatar>
            <MessageContent>
              <MessageHeader>
                Assistant
                <AiLabel>AI</AiLabel>
              </MessageHeader>
              {p.streaming && <ChatStatusIndicator>Searching 3 documents…</ChatStatusIndicator>}
              <Bubble variant={p.variant}>
                <BubbleContent>
                  The contract renews on 1 March. The notice period is 60 days, so the last day to cancel is 31 December.
                </BubbleContent>
              </Bubble>
              {!p.streaming && (
                <MessageFooter>
                  <Button variant="ghost" size="icon-xs" aria-label="Copy answer">
                    <CopyIcon />
                  </Button>
                  <Button variant="ghost" size="icon-xs" aria-label="Regenerate answer">
                    <RefreshCwIcon />
                  </Button>
                </MessageFooter>
              )}
            </MessageContent>
          </Message>
          <ChatStatus status={p.streaming ? "streaming" : "done"} />
        </div>
      ),
      code: (p) => {
        const message = jsx("Message", { "aria-busy": p.streaming ? "true" : undefined }, [
          jsx(
            "MessageAvatar",
            { "aria-hidden": "true" },
            jsx("Avatar", {}, jsx("AvatarFallback", {}, `<SparklesIcon className="size-4" />`))
          ),
          jsx("MessageContent", {}, [
            jsx("MessageHeader", {}, ["Assistant", "<AiLabel>AI</AiLabel>"]),
            p.streaming ? jsx("ChatStatusIndicator", {}, "Searching 3 documents…") : null,
            jsx(
              "Bubble",
              { variant: nd(p.variant, "default") },
              jsx(
                "BubbleContent",
                {},
                "The contract renews on 1 March. The notice period is 60 days, so the last day to cancel is 31 December."
              )
            ),
            p.streaming
              ? null
              : jsx("MessageFooter", {}, [
                  jsx("Button", { variant: "ghost", size: "icon-xs", "aria-label": "Copy answer" }, "<CopyIcon />"),
                  jsx("Button", { variant: "ghost", size: "icon-xs", "aria-label": "Regenerate answer" }, "<RefreshCwIcon />"),
                ]),
          ]),
        ])
        return `${message}\n{/* Outside the transcript: announces start and finish once each. */}\n${indent(
          jsx("ChatStatus", { status: p.streaming ? "streaming" : "done" }),
          0
        )}`
      },
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves through interactive content in the row (links, attachment actions, message action buttons). The row itself is not focusable." },
    ],
    aria: [
      "All parts render plain `<div>`s with no role, so a row is read as its text in order: header, content, footer.",
      "The speaker must be in the markup: a visible `MessageHeader`, or a visually hidden `<span className=\"sr-only\">You said: </span>` at the start of the content. Alignment and bubble colour are visual only.",
      "Mark `MessageAvatar` `aria-hidden=\"true\"` when the name is already in the header or speaker prefix, so the initials are not read as extra text.",
      "While an answer streams, set `aria-busy=\"true\"` on its Message and keep streamed text out of live regions. Announce \"Assistant is responding\" and \"Response complete\" once each with a `ChatStatus` placed outside the transcript.",
      "Icon-only message actions need an `aria-label` that names the action (\"Copy answer\").",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships / 1.4.1 Use of Color: don't convey the speaker by side or colour alone.",
      "WCAG 2.4.6 Headings and Labels: avoid a heading per message; it floods the headings list. Use headings only inside long, structured answers.",
      "WCAG 2.5.8 Target Size: `icon-xs` action buttons are 24px; keep a gap between them (the footer here uses `gap-1`).",
      "WCAG 2.2.2 Pause, Stop, Hide: `ChatStatusIndicator` and the `shimmer` utility stop animating under `prefers-reduced-motion: reduce`, and they always have a text label.",
      "Keep message actions visible and in the tab order. Hover-only actions are unreachable on touch and hard to find with a keyboard.",
    ],
  },
})
