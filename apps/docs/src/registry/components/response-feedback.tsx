import { ChatMessage } from "@ctrl-k/lapis-react/components/chat-message"
import { MessageActions, MessageCopyAction } from "@ctrl-k/lapis-react/components/message-actions"
import { ResponseFeedback } from "@ctrl-k/lapis-react/components/response-feedback"

import { control, defineComponent, defineScenario, expr, indent, jsx, nd } from "../define"

const ANSWER = "The refund was issued on 2 October and should reach your card within 5 working days."

const PURPOSE = "Tell us what was wrong so we can improve answers like this."

const defaultValue = control.select("defaultValue", "Default value", ["none", "up", "down"] as const, "none", {
  description: "Initial selection when uncontrolled. Use `value` and `onValueChange` to control it.",
  propType: `"up" | "down" | null`,
})
const label = control.text("label", "Group label", "Rate this response", {
  description: "Accessible name of the thumbs group.",
  propType: "string",
})
const thanksText = control.text("thanksText", "Thanks text", "Thanks for the feedback.", {
  description: "Shown and announced after a thumbs up or after the reason is sent.",
  propType: "string",
})

const toValue = (v: "none" | "up" | "down") => (v === "none" ? null : v)
const valueExpr = (v: "none" | "up" | "down") => (v === "none" ? undefined : v)

export const responseFeedbackDoc = defineComponent({
  slug: "response-feedback",
  name: "Response feedback",
  description:
    "Thumbs up and down for an AI response, with an optional reason after a thumbs down and an announced confirmation.",
  category: "AI",
  tags: ["ai", "feedback", "thumbs up", "thumbs down", "rating", "report", "toggle", "chat"],
  importPath: "@ctrl-k/lapis",
  subpath: "response-feedback",
  imports: ["ResponseFeedback"],
  usage: [
    "Put it under an assistant response, next to MessageActions. Feedback is voluntary: never block the conversation on it or prompt for it in a dialog.",
    "A thumbs down opens an optional reason select. Keep the default categories or pass your own `reasons`; pass `reasons={[]}` to skip the follow-up.",
    "Explain why feedback matters with `purposeText`, e.g. \"Tell us what was wrong so we can improve answers like this\".",
    "Keep the thumbs labels neutral (\"Good response\", \"Bad response\") and avoid emotional copy such as \"I'm sorry I got it wrong\".",
    "Handle `onValueChange` to record the rating and `onReasonSubmit` to record the reason. Pressing a pressed thumb again clears it (`null`).",
    "Use `defaultValue` for uncontrolled use, or `value` with `onValueChange` when the rating is stored with the message.",
  ],
  anatomy: [
    { name: "ResponseFeedback", description: "Root `data-slot=\"response-feedback\"` column." },
    {
      name: "Thumbs group",
      description: "`role=\"group\"` named by `label`, with two Toggles (`aria-pressed`) and tooltips.",
    },
    {
      name: "Reason form (optional)",
      description: "After a thumbs down: `purposeText`, a Select of `reasons` and a Send feedback button.",
    },
    { name: "Status", description: "`role=\"status\"` paragraph showing `thanksText` once feedback is given." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Response feedback",
      description: "A thumbs pair. Press thumbs down to see the reason select.",
      controls: [defaultValue, label, thanksText],
      render: (p) => (
        <ResponseFeedback
          key={p.defaultValue}
          defaultValue={toValue(p.defaultValue)}
          label={p.label}
          thanksText={p.thanksText}
        />
      ),
      code: (p) =>
        jsx("ResponseFeedback", {
          defaultValue: valueExpr(p.defaultValue),
          label: nd(p.label, "Rate this response"),
          thanksText: nd(p.thanksText, "Thanks for the feedback."),
          onValueChange: expr("saveRating"),
          onReasonSubmit: expr("saveReason"),
        }),
    }),
    defineScenario({
      id: "with-reasons",
      name: "Thumbs down with reasons",
      description: "Starts with thumbs down pressed, so the reason select is visible.",
      controls: [
        control.select("defaultValue", "Default value", ["none", "up", "down"] as const, "down", {
          description: "Initial selection. `down` shows the reason form.",
          propType: `"up" | "down" | null`,
        }),
        control.text("purposeText", "Purpose text", PURPOSE, {
          description: "Why feedback matters, shown above the select.",
          propType: "ReactNode",
        }),
        control.boolean("customReasons", "Custom reasons", false, {
          description: "Pass your own `reasons` instead of the defaults.",
          propType: "FeedbackReason[]",
        }),
      ],
      render: (p) => (
        <ResponseFeedback
          key={`${p.defaultValue}-${p.customReasons}`}
          defaultValue={toValue(p.defaultValue)}
          purposeText={p.purposeText}
          reasons={
            p.customReasons
              ? [
                  { value: "wrong-order", label: "Wrong order details" },
                  { value: "outdated", label: "Outdated policy" },
                  { value: "other", label: "Something else" },
                ]
              : undefined
          }
        />
      ),
      code: (p) =>
        jsx("ResponseFeedback", {
          defaultValue: valueExpr(p.defaultValue),
          purposeText: nd(p.purposeText, PURPOSE),
          reasons: p.customReasons
            ? expr(
                `[\n  { value: "wrong-order", label: "Wrong order details" },\n  { value: "outdated", label: "Outdated policy" },\n  { value: "other", label: "Something else" },\n]`
              )
            : undefined,
          onReasonSubmit: expr("saveReason"),
        }),
    }),
    defineScenario({
      id: "no-reasons",
      name: "Without follow-up",
      description: "`reasons={[]}` skips the reason form: a thumbs down only records the rating.",
      controls: [
        control.select("defaultValue", "Default value", ["none", "up", "down"] as const, "down", {
          description: "Initial selection.",
          propType: `"up" | "down" | null`,
        }),
        control.text("upLabel", "Up label", "Good response", {
          description: "Accessible name and tooltip of the thumbs up.",
          propType: "string",
        }),
        control.text("downLabel", "Down label", "Bad response", {
          description: "Accessible name and tooltip of the thumbs down.",
          propType: "string",
        }),
      ],
      render: (p) => (
        <ResponseFeedback
          key={p.defaultValue}
          defaultValue={toValue(p.defaultValue)}
          reasons={[]}
          upLabel={p.upLabel}
          downLabel={p.downLabel}
        />
      ),
      code: (p) =>
        jsx("ResponseFeedback", {
          defaultValue: valueExpr(p.defaultValue),
          reasons: expr("[]"),
          upLabel: nd(p.upLabel, "Good response"),
          downLabel: nd(p.downLabel, "Bad response"),
        }),
    }),
    defineScenario({
      id: "in-message",
      name: "Under a message",
      description: "Next to the other message actions on an assistant reply.",
      controls: [
        control.select("defaultValue", "Default value", ["none", "up", "down"] as const, "none", {
          description: "Initial selection.",
          propType: `"up" | "down" | null`,
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-lg">
          <ChatMessage
            role="assistant"
            actions={
              <div className="flex flex-col gap-1">
                <MessageActions>
                  <MessageCopyAction text={ANSWER} />
                </MessageActions>
                <ResponseFeedback key={p.defaultValue} defaultValue={toValue(p.defaultValue)} />
              </div>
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
          indent(
            jsx("div", { className: "flex flex-col gap-1" }, [
              jsx("MessageActions", {}, jsx("MessageCopyAction", { text: expr("answer") })),
              jsx("ResponseFeedback", { defaultValue: valueExpr(p.defaultValue), onValueChange: expr("saveRating") }),
            ]),
            2
          ),
          "  }",
          ">",
          "  {answer}",
          "</ChatMessage>",
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves between the thumbs, then into the reason select and Send button when shown." },
      { key: "Enter / Space", action: "Toggles the focused thumb. Pressing the pressed thumb again clears the rating." },
      { key: "Arrow keys", action: "In the open reason select, move between reasons; Enter selects, Escape closes." },
    ],
    aria: [
      "The thumbs are a `role=\"group\"` named by `label` (\"Rate this response\").",
      "Each thumb is a Toggle `<button>` with `aria-pressed` and an `aria-label` (`upLabel` / `downLabel`); the tooltip repeats the name.",
      "The reason form is named by `purposeText` (`aria-labelledby`); the select trigger is named \"What was wrong?\", matching its placeholder.",
      "Confirmation goes to a `role=\"status\"` paragraph, so `thanksText` is announced politely after a thumbs up or a sent reason.",
    ],
    notes: [
      "WCAG 4.1.2 Name, Role, Value: the pressed state is exposed by `aria-pressed`, not only by the filled icon.",
      "WCAG 1.4.1 Use of Color: the pressed thumb is filled as well as highlighted, so the state doesn't rely on color.",
      "WCAG 4.1.3 Status Messages: the confirmation is announced through the status region, without receiving focus.",
      "WCAG 2.4.3 Focus Order: sending the reason removes the form, so focus moves back to the thumbs down.",
      "WCAG 2.5.3 Label in Name: tooltip text and accessible name are the same.",
      "Send feedback stays disabled until a reason is picked. After sending, the form is removed and the thanks text replaces it.",
    ],
  },
})
