import { PencilIcon, Share2Icon, ThumbsDownIcon, ThumbsUpIcon } from "lucide-react"

import { ChatMessage } from "@ctrl-k/lapis-react/components/chat-message"
import {
  MessageAction,
  MessageActions,
  MessageCopyAction,
  MessageRegenerateAction,
} from "@ctrl-k/lapis-react/components/message-actions"

import { control, defineComponent, defineScenario, expr, indent, jsx, nd } from "../define"

const ANSWER =
  "Your plan renews on 1 December. You can switch to annual billing from Settings → Billing before then."

const reveal = control.select("reveal", "Reveal", ["always", "hover"] as const, "always", {
  description:
    "`always`: always visible. `hover`: faded until the message is hovered, but shown on focus-within and always on touch devices.",
})
const tooltip = control.boolean("tooltip", "Tooltips", true, {
  description: "MessageAction prop: show each action's label in a tooltip on hover and focus.",
})

function actionsCode(p: { reveal: string; tooltip: boolean }) {
  const t = p.tooltip ? undefined : false
  return jsx("MessageActions", { reveal: nd(p.reveal, "always") }, [
    jsx("MessageCopyAction", { text: expr("answer"), tooltip: t === false ? expr("false") : undefined }),
    jsx("MessageRegenerateAction", { onClick: expr("regenerate"), tooltip: t === false ? expr("false") : undefined }),
  ])
}

export const messageActionsDoc = defineComponent({
  slug: "message-actions",
  name: "Message actions",
  description: "A labelled row of icon actions under a chat message: copy, regenerate, feedback and your own.",
  category: "Chat",
  tags: ["ai", "chat", "message", "copy", "regenerate", "retry", "toolbar", "actions", "icon button"],
  importPath: "@ctrl-k/lapis",
  subpath: "message-actions",
  imports: ["MessageActions", "MessageAction", "MessageCopyAction", "MessageRegenerateAction"],
  usage: [
    "Pass `MessageActions` to ChatMessage's `actions` prop so it sits under the bubble and aligns with the message.",
    "Offer copy and regenerate on assistant messages; add feedback (ResponseFeedback) or edit where they apply. Keep the row short.",
    "Prefer `reveal=\"always\"`. Use `hover` only in dense transcripts: actions still appear when anything inside has focus and are always visible on touch devices, but people who don't know to hover won't find them.",
    "`reveal=\"hover\"` keys off the hover of the surrounding Message (`group/message`), so it only works inside a ChatMessage or Message.",
    "Every `MessageAction` needs a `label`: it is the accessible name and the tooltip. Use plain verbs (\"Copy\", \"Regenerate response\").",
    "`MessageCopyAction` copies `text` and shows and announces \"Copied\", or \"Couldn't copy\" when the browser refused. `onCopy` runs only after a successful copy. Translate the texts with `label`, `copiedLabel` and `errorLabel`. After regenerating, announce the new response through ChatStatus and keep the previous answer reachable if you can.",
  ],
  anatomy: [
    {
      name: "MessageActions",
      description: "`role=\"group\"` container named by `label` (default \"Message actions\"), `data-reveal`.",
    },
    {
      name: "MessageAction",
      description: "Ghost `icon-sm` Button with `aria-label` from `label` and a matching Tooltip.",
    },
    {
      name: "MessageCopyAction",
      description: "Copies `text`, then shows a check icon and `copiedLabel` for 2 seconds. When copying failed it shows a warning icon and `errorLabel` until the next attempt. A `role=\"status\"` span announces the result.",
    },
    { name: "MessageRegenerateAction", description: "A MessageAction labelled \"Regenerate response\" with a refresh icon." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Message actions",
      description: "Copy and regenerate under an assistant message.",
      controls: [reveal, tooltip],
      render: (p) => (
        <div className="w-full max-w-lg">
          <ChatMessage
            role="assistant"
            actions={
              <MessageActions reveal={p.reveal}>
                <MessageCopyAction text={ANSWER} tooltip={p.tooltip} />
                <MessageRegenerateAction tooltip={p.tooltip} />
              </MessageActions>
            }
          >
            {ANSWER}
          </ChatMessage>
        </div>
      ),
      code: (p) =>
        [
          "<ChatMessage",
          "  role=\"assistant\"",
          "  actions={",
          indent(actionsCode(p), 2),
          "  }",
          ">",
          "  {answer}",
          "</ChatMessage>",
        ].join("\n"),
    }),
    defineScenario({
      id: "hover-reveal",
      name: "Hover reveal",
      description:
        "Faded until the message is hovered with a fine pointer. Tab into the row and the actions appear; on touch they are always shown.",
      controls: [
        control.select("reveal", "Reveal", ["always", "hover"] as const, "hover", {
          description: "Reveal behaviour of the row.",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-lg">
          <ChatMessage
            role="assistant"
            actions={
              <MessageActions reveal={p.reveal}>
                <MessageCopyAction text={ANSWER} />
                <MessageRegenerateAction />
              </MessageActions>
            }
          >
            {ANSWER}
          </ChatMessage>
        </div>
      ),
      code: (p) =>
        [
          "<ChatMessage",
          "  role=\"assistant\"",
          "  actions={",
          indent(actionsCode({ reveal: p.reveal, tooltip: true }), 2),
          "  }",
          ">",
          "  {answer}",
          "</ChatMessage>",
        ].join("\n"),
    }),
    defineScenario({
      id: "custom-actions",
      name: "Custom actions",
      description: "Compose your own MessageAction buttons next to the built-in ones.",
      controls: [
        control.text("label", "Group label", "Message actions", {
          description: "Accessible name of the group.",
          propType: "string",
        }),
        control.boolean("edit", "Edit action", true, { description: "Adds an edit action.", propType: "—" }),
        control.boolean("share", "Share action", true, { description: "Adds a share action.", propType: "—" }),
        control.boolean("feedback", "Thumbs", false, {
          description: "Adds plain thumbs buttons. For real feedback with `aria-pressed`, use ResponseFeedback.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <MessageActions label={p.label}>
          <MessageCopyAction text={ANSWER} />
          {p.edit && (
            <MessageAction label="Edit">
              <PencilIcon />
            </MessageAction>
          )}
          {p.share && (
            <MessageAction label="Share">
              <Share2Icon />
            </MessageAction>
          )}
          {p.feedback && (
            <>
              <MessageAction label="Good response">
                <ThumbsUpIcon />
              </MessageAction>
              <MessageAction label="Bad response">
                <ThumbsDownIcon />
              </MessageAction>
            </>
          )}
          <MessageRegenerateAction />
        </MessageActions>
      ),
      code: (p) =>
        jsx("MessageActions", { label: nd(p.label, "Message actions") }, [
          jsx("MessageCopyAction", { text: expr("answer") }),
          p.edit ? jsx("MessageAction", { label: "Edit" }, "<PencilIcon />") : null,
          p.share ? jsx("MessageAction", { label: "Share" }, "<Share2Icon />") : null,
          p.feedback ? jsx("MessageAction", { label: "Good response" }, "<ThumbsUpIcon />") : null,
          p.feedback ? jsx("MessageAction", { label: "Bad response" }, "<ThumbsDownIcon />") : null,
          jsx("MessageRegenerateAction", { onClick: expr("regenerate") }),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves through the actions in order. They stay in the tab order with either `reveal` value." },
      { key: "Enter / Space", action: "Activates the focused action." },
    ],
    aria: [
      "`MessageActions` is `role=\"group\"` with an `aria-label` (default \"Message actions\").",
      "Each action is a native `<button>` named by `label` via `aria-label`; icons are decorative. The tooltip repeats the same name, and in `MessageCopyAction` it shows the result after a click.",
      "`MessageCopyAction` renders a visually hidden `role=\"status\"` that announces `copiedLabel` (\"Copied\") or `errorLabel` (\"Couldn't copy\"). The name of the button doesn't change.",
    ],
    notes: [
      "With `reveal=\"hover\"`, the row is shown whenever focus is inside it (`:focus-within`) and on coarse pointers, so keyboard and touch users always see the focused control (WCAG 2.4.7, 2.4.11).",
      "WCAG 4.1.3 Status Messages: the result of a copy is announced without moving focus. Announce regenerated responses through ChatStatus.",
      "WCAG 2.5.3 Label in Name: until something is copied, the tooltip text equals the accessible name, so voice users can say what they see on hover.",
      "WCAG 2.5.8 Target Size: actions are `icon-sm`; on coarse pointers icon buttons grow to 44×44px.",
      "Don't change focus after an action. If regenerate replaces the message, keep focus on the regenerate button or move it predictably.",
    ],
  },
})
