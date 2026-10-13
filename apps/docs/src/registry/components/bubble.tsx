import { Bubble, BubbleContent, BubbleGroup, BubbleReactions } from "@ctrl-k/lapis-react/components/bubble"
import { Button } from "@ctrl-k/lapis-react/components/button"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const VARIANTS = ["default", "secondary", "muted", "tinted", "outline", "ghost", "destructive"] as const
const ALIGNS = ["start", "end"] as const

const variant = control.select("variant", "Variant", VARIANTS, "default", {
  description: "Surface colour of `BubbleContent`. `ghost` removes the surface and padding for long assistant answers.",
})
const align = control.select("align", "Align", ALIGNS, "start", {
  description: "Side of the thread. `end` is the current user; match the surrounding `Message` align.",
})

/** sr-only speaker prefix: colour and side are not the only cue for who is talking. */
function speakerFor(side: (typeof ALIGNS)[number]) {
  return side === "end" ? "You said: " : "Assistant said: "
}

const srSpeaker = (side: (typeof ALIGNS)[number]) => `<span className="sr-only">${speakerFor(side)}</span>`

export const bubbleDoc = defineComponent({
  slug: "bubble",
  name: "Bubble",
  description: "The coloured surface of a chat message, with optional reactions.",
  category: "AI",
  tags: ["chat", "message", "speech bubble", "conversation", "reactions", "emoji", "assistant"],
  importPath: "@ctrl-k/lapis",
  subpath: "bubble",
  imports: ["BubbleGroup", "Bubble", "BubbleContent", "BubbleReactions"],
  usage: [
    "Use Bubble for every message surface instead of a styled `div` with `bg-primary` or `bg-muted`. Place it inside `MessageContent`; it aligns itself with the surrounding `Message`.",
    "Pick one variant per speaker and keep it for the whole thread, for example `default` for the user and `muted` or `ghost` for the assistant. Use `ghost` for long assistant answers with markdown so they read as a document.",
    "Use `destructive` only for a failed message (\"Couldn't send. Try again.\"), and say what went wrong in the text.",
    "Group consecutive bubbles from one speaker with `BubbleGroup` so they stack with a tight gap.",
    "Render `BubbleContent` as a button or link with `render` when the whole bubble is an action, such as a suggested reply. It gets hover and focus styles automatically.",
    "Put reactions in `BubbleReactions`; `side` and `align` position the cluster against the bubble. Leave room for it (it overlaps the bubble edge by three quarters of its height).",
  ],
  anatomy: [
    { name: "BubbleGroup", description: "Optional column of consecutive bubbles from one speaker." },
    { name: "Bubble", description: "Root. Sets `variant` and `align`; caps the width at 80% (100% for `ghost`)." },
    { name: "BubbleContent", description: "The surface that holds the text. Renders a `<div>`; `render` swaps it for a button or link." },
    { name: "BubbleReactions", description: "Optional absolutely positioned reaction cluster. `side` is `top` or `bottom`; `align` is `start` or `end`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Bubble",
      description: "A single bubble in any variant, with a visually hidden speaker label.",
      controls: [
        variant,
        align,
        control.text("children", "Text", "Your report is ready. I found three overdue invoices.", {
          description: "Content of `BubbleContent`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <div className="flex w-full max-w-md flex-col">
          <Bubble variant={p.variant} align={p.align}>
            <BubbleContent>
              <span className="sr-only">{speakerFor(p.align)}</span>
              {p.children}
            </BubbleContent>
          </Bubble>
        </div>
      ),
      code: (p) =>
        jsx(
          "Bubble",
          { variant: nd(p.variant, "default"), align: nd(p.align, "start") },
          jsx("BubbleContent", {}, [srSpeaker(p.align), p.children])
        ),
    }),
    defineScenario({
      id: "group",
      name: "Group",
      description: "Consecutive bubbles from each speaker stacked with `BubbleGroup`.",
      controls: [
        control.select("userVariant", "User variant", VARIANTS, "default", {
          description: "Variant of the user's bubbles (`align=\"end\"`).",
          propType: "—",
        }),
        control.select("assistantVariant", "Assistant variant", VARIANTS, "muted", {
          description: "Variant of the assistant's bubbles (`align=\"start\"`).",
          propType: "—",
        }),
      ],
      render: (p) => (
        <div className="flex w-full max-w-md flex-col gap-4">
          <BubbleGroup>
            <Bubble variant={p.userVariant} align="end">
              <BubbleContent>
                <span className="sr-only">You said: </span>
                Draft a reply to Priya.
              </BubbleContent>
            </Bubble>
            <Bubble variant={p.userVariant} align="end">
              <BubbleContent>
                <span className="sr-only">You said: </span>
                Keep it short.
              </BubbleContent>
            </Bubble>
          </BubbleGroup>
          <BubbleGroup>
            <Bubble variant={p.assistantVariant}>
              <BubbleContent>
                <span className="sr-only">Assistant said: </span>
                Here is a draft:
              </BubbleContent>
            </Bubble>
            <Bubble variant={p.assistantVariant}>
              <BubbleContent>
                <span className="sr-only">Assistant said: </span>
                Thanks, Priya. Thursday at 10 works for me. See you then.
              </BubbleContent>
            </Bubble>
          </BubbleGroup>
        </div>
      ),
      code: (p) => {
        const user = (text: string) =>
          jsx("Bubble", { variant: nd(p.userVariant, "default"), align: "end" }, jsx("BubbleContent", {}, [srSpeaker("end"), text]))
        const assistant = (text: string) =>
          jsx("Bubble", { variant: nd(p.assistantVariant, "default") }, jsx("BubbleContent", {}, [srSpeaker("start"), text]))
        return [
          jsx("BubbleGroup", {}, [user("Draft a reply to Priya."), user("Keep it short.")]),
          jsx("BubbleGroup", {}, [
            assistant("Here is a draft:"),
            assistant("Thanks, Priya. Thursday at 10 works for me. See you then."),
          ]),
        ].join("\n")
      },
    }),
    defineScenario({
      id: "reactions",
      name: "Reactions",
      description: "A reaction cluster pinned to the bubble edge, as static text or toggle buttons.",
      controls: [
        control.select("side", "Side", ["top", "bottom"] as const, "bottom", {
          description: "`BubbleReactions` edge: above or below the bubble.",
          propType: `"top" | "bottom"`,
        }),
        control.select("reactionsAlign", "Reactions align", ALIGNS, "end", {
          description: "`align` on `BubbleReactions`: which corner the cluster sits at.",
          propType: `"start" | "end"`,
        }),
        control.boolean("interactive", "Toggle buttons", false, {
          description: "Renders each reaction as a `Button` with `aria-pressed` instead of static text.",
          propType: "—",
        }),
        variant,
      ],
      render: (p) => (
        <div className="flex w-full max-w-md flex-col py-6">
          <Bubble variant={p.variant}>
            <BubbleContent>
              <span className="sr-only">Assistant said: </span>
              The deploy finished. All 42 checks passed.
            </BubbleContent>
            <BubbleReactions side={p.side} align={p.reactionsAlign}>
              {p.interactive ? (
                <>
                  <Button variant="ghost" size="xs" aria-pressed={true} className="rounded-full">
                    👍 2<span className="sr-only"> reactions</span>
                  </Button>
                  <Button variant="ghost" size="xs" aria-pressed={false} className="rounded-full">
                    🎉 1<span className="sr-only"> reaction</span>
                  </Button>
                </>
              ) : (
                <span>👍 🎉</span>
              )}
            </BubbleReactions>
          </Bubble>
        </div>
      ),
      code: (p) =>
        jsx("Bubble", { variant: nd(p.variant, "default") }, [
          jsx("BubbleContent", {}, [srSpeaker("start"), "The deploy finished. All 42 checks passed."]),
          jsx(
            "BubbleReactions",
            { side: nd(p.side, "bottom"), align: nd(p.reactionsAlign, "end") },
            p.interactive
              ? [
                  jsx("Button", { variant: "ghost", size: "xs", "aria-pressed": expr("true"), className: "rounded-full" }, [
                    "👍 2",
                    `<span className="sr-only"> reactions</span>`,
                  ]),
                  jsx("Button", { variant: "ghost", size: "xs", "aria-pressed": expr("false"), className: "rounded-full" }, [
                    "🎉 1",
                    `<span className="sr-only"> reaction</span>`,
                  ]),
                ]
              : "<span>👍 🎉</span>"
          ),
        ]),
    }),
    defineScenario({
      id: "as-button",
      name: "As button",
      description: "Suggested replies: `BubbleContent` rendered as a native button.",
      controls: [
        control.select("variant", "Variant", VARIANTS, "outline", {
          description: "Surface colour. `outline` and `tinted` read well as secondary actions.",
        }),
        control.select("align", "Align", ALIGNS, "end", {
          description: "Suggested replies usually sit on the user's side.",
        }),
      ],
      render: (p) => (
        <div className="flex w-full max-w-md flex-col">
          <BubbleGroup role="group" aria-label="Suggested replies">
            {["Show overdue invoices", "Email the summary to finance"].map((text) => (
              <Bubble key={text} variant={p.variant} align={p.align}>
                <BubbleContent render={<button type="button" />}>{text}</BubbleContent>
              </Bubble>
            ))}
          </BubbleGroup>
        </div>
      ),
      code: (p) =>
        jsx(
          "BubbleGroup",
          { role: "group", "aria-label": "Suggested replies" },
          ["Show overdue invoices", "Email the summary to finance"].map((text) =>
            jsx(
              "Bubble",
              { variant: nd(p.variant, "default"), align: nd(p.align, "start") },
              jsx("BubbleContent", { render: expr(`<button type="button" />`) }, text)
            )
          )
        ),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus to a `BubbleContent` rendered as a button or link, or to a reaction button. Plain bubbles are not focusable." },
      { key: "Enter / Space", action: "Activates a `BubbleContent` rendered as a button, or toggles a reaction button." },
    ],
    aria: [
      "Bubble, BubbleGroup and BubbleContent render plain `<div>`s with no role; the text is read in order.",
      "Colour and side are visual only. Every bubble needs its speaker in text: a visible `MessageHeader`, or a visually hidden prefix such as `<span className=\"sr-only\">You said: </span>` at the start of `BubbleContent`.",
      "When `BubbleContent` is rendered as a `<button>` or `<a>`, it keeps native semantics and shows a 3px focus ring on `:focus-visible`. Give a set of suggested replies a `role=\"group\"` with an `aria-label`.",
      "BubbleReactions is a plain `<div>`. Emoji are read by their Unicode name (\"thumbs up\"). Reaction toggles should be buttons with `aria-pressed` and the count in their name.",
    ],
    notes: [
      "WCAG 1.4.1 Use of Color: don't rely on the bubble colour or the left/right side to show who is speaking; add the speaker as text.",
      "WCAG 1.4.3 Contrast: each variant pairs a surface token with its foreground token. `tinted` derives its surface from `--primary` with fixed lightness and uses `--foreground` text. Check custom themes for 4.5:1.",
      "WCAG 2.5.8 Target Size: reaction buttons at `xs` are 24px high; keep the gap between them so they meet the 24×24 minimum.",
      "Avoid a heading per message. Long `ghost` answers can contain headings, lists and tables from rendered markdown.",
      "Don't put `aria-live` on a bubble that receives streamed text. Use `aria-busy=\"true\"` on the streaming message and announce start and finish once with `ChatStatus`.",
    ],
  },
})
