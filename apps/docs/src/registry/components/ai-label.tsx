import { AiLabel } from "@ctrl-k/lapis-react/components/ai-label"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@ctrl-k/lapis-react/components/card"

import { control, defineComponent, defineScenario, indent, jsx, nd } from "../define"

const children = control.text("children", "Label", "Summarized by AI", {
  description: "Names the action, e.g. \"Summarized by AI\". Defaults to \"AI\".",
  propType: "ReactNode",
})
const variant = control.select("variant", "Variant", ["default", "inline"] as const, "default", {
  description: "`default`: a pill for containers. `inline`: sized to the surrounding text.",
})
const pending = control.boolean("pending", "Pending", false, {
  description: "Adds a 2px gradient edge that shimmers while the AI is working (static under reduced motion).",
})
const explainerTitle = control.text("explainerTitle", "Explainer title", "About this AI content", {
  description: "Heading of the explainer popover.",
  propType: "ReactNode",
})

const EXPLAINER =
  "Generated from the 12 messages in this thread. Names and dates come from the messages; check them before forwarding."

export const aiLabelDoc = defineComponent({
  slug: "ai-label",
  name: "AI label",
  description: "Marks content or controls that AI produced or powers, and optionally explains how.",
  category: "AI",
  tags: ["ai", "label", "badge", "disclosure", "sparkle", "generated", "explainer", "transparency"],
  importPath: "@ctrl-k/lapis",
  subpath: "ai-label",
  imports: ["AiLabel", "aiLabelVariants"],
  usage: [
    "Put an AI label on every AI-generated value, message, panel or AI-driven control. It is the one AI marker; don't invent others.",
    "Name the action: \"Summarized by AI\", \"Suggested by AI\", \"Drafted by AI\". Use the bare default \"AI\" only where space is tight, such as a message header.",
    "Use `default` on containers (messages, cards, panels) and `inline` inside a sentence, where it takes the font size of the surrounding text.",
    "Add an `explainer` when people need to know why or how: what data was used, what to check, how to turn it off. The label then becomes a button that opens a popover.",
    "Set `pending` while the AI is still producing the content, and remove it when done.",
    "Keep the label visible and enabled even when the content or the host control is read-only or disabled.",
    "The sparkle icon and the `--ai` color mean AI and only AI. Don't use them for \"new\", \"premium\" or decoration.",
  ],
  anatomy: [
    { name: "AiLabel", description: "Root. A `<span>`, or the popover trigger `<button>` when `explainer` is set." },
    { name: "Icon", description: "Decorative sparkle (`aria-hidden`), `data-slot=\"ai-label-icon\"`." },
    { name: "Text", description: "The visible label, `data-slot=\"ai-label-text\"`. This is the signal; color only supports it." },
    { name: "Pending edge (optional)", description: "A 2px gradient edge along the bottom while `pending`." },
    {
      name: "Explainer (optional)",
      description:
        "Popover with `explainerTitle` as its heading and `explainer` as the body (`data-slot=\"ai-label-explainer\"`).",
    },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "AI label",
      description: "A pill that names what the AI did.",
      controls: [children, variant, pending],
      render: (p) => (
        <AiLabel variant={p.variant} pending={p.pending}>
          {p.children}
        </AiLabel>
      ),
      code: (p) =>
        jsx("AiLabel", { variant: nd(p.variant, "default"), pending: p.pending }, p.children),
    }),
    defineScenario({
      id: "inline",
      name: "Inline in text",
      description: "The `inline` variant inherits the font size of the sentence it sits in.",
      controls: [
        control.text("children", "Label", "Suggested by AI", { propType: "ReactNode" }),
        control.select("textSize", "Text size", ["text-xs", "text-sm", "text-base"] as const, "text-sm", {
          description: "Not an AiLabel prop: the size of the surrounding paragraph.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <p className={`max-w-md text-muted-foreground ${p.textSize}`}>
          Reply drafted from your last three emails with Dana.{" "}
          <AiLabel variant="inline">{p.children}</AiLabel>
        </p>
      ),
      code: (p) =>
        jsx("p", { className: p.textSize }, [
          "Reply drafted from your last three emails with Dana.{\" \"}",
          jsx("AiLabel", { variant: "inline" }, p.children),
        ]),
    }),
    defineScenario({
      id: "explainer",
      name: "With explainer",
      description:
        "With `explainer`, the label becomes a button that opens a popover explaining what the AI did and what to check.",
      controls: [
        children,
        variant,
        explainerTitle,
        control.text("explainer", "Explainer", EXPLAINER, {
          description: "Content of the popover. A string renders as the popover description.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle>Thread summary</CardTitle>
            <CardAction>
              <AiLabel variant={p.variant} explainer={p.explainer} explainerTitle={p.explainerTitle}>
                {p.children}
              </AiLabel>
            </CardAction>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              The vendor agreed to move delivery to 14 March. Legal still needs to review the revised terms.
            </p>
          </CardContent>
        </Card>
      ),
      code: (p) =>
        jsx(
          "AiLabel",
          {
            variant: nd(p.variant, "default"),
            explainerTitle: nd(p.explainerTitle, "About this AI content"),
            explainer: p.explainer,
          },
          p.children
        ),
    }),
    defineScenario({
      id: "pending",
      name: "Pending",
      description: "A shimmering gradient edge while content is still being generated. It is static under reduced motion.",
      controls: [
        control.boolean("pending", "Pending", true, {
          description: "Shows the gradient edge.",
        }),
        control.text("children", "Label", "Summarizing with AI", { propType: "ReactNode" }),
        variant,
      ],
      render: (p) => (
        <div className="flex items-center gap-3">
          <AiLabel variant={p.variant} pending={p.pending}>
            {p.children}
          </AiLabel>
        </div>
      ),
      code: (p) =>
        `{/* Set pending while the content is generated; change the text when done. */}\n` +
        jsx("AiLabel", { variant: nd(p.variant, "default"), pending: p.pending }, p.children),
    }),
    defineScenario({
      id: "in-text-field",
      name: "On a generated value",
      description: "Mark a single AI-filled value next to its label, with the explainer for provenance.",
      controls: [
        control.text("children", "Label", "Extracted by AI", { propType: "ReactNode" }),
        control.boolean("withExplainer", "With explainer", true, {
          description: "Passes `explainer` so the label opens a popover.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <dl className="grid w-full max-w-sm grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Invoice number</dt>
          <dd>INV-20431</dd>
          <dt className="text-muted-foreground">Due date</dt>
          <dd className="flex flex-wrap items-center gap-2">
            30 November 2026
            <AiLabel
              explainer={p.withExplainer ? "Read from page 2 of the uploaded PDF. Check it against the original." : undefined}
            >
              {p.children}
            </AiLabel>
          </dd>
        </dl>
      ),
      code: (p) =>
        [
          "<dd>",
          indent("30 November 2026"),
          indent(
            jsx(
              "AiLabel",
              {
                explainer: p.withExplainer
                  ? "Read from page 2 of the uploaded PDF. Check it against the original."
                  : undefined,
              },
              p.children
            )
          ),
          "</dd>",
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "With `explainer`, moves focus to the label button. Without it, the label is not focusable." },
      { key: "Enter / Space", action: "Opens the explainer popover." },
      { key: "Escape", action: "Closes the explainer and returns focus to the label." },
    ],
    aria: [
      "Without `explainer` the label is a plain `<span>`: the visible text is read in place and the sparkle icon is `aria-hidden`.",
      "With `explainer` it is a `<button>` named \"<label>, show explanation\" (visually hidden suffix), with `aria-expanded` reflecting the popover state.",
      "The explainer is a dialog popover labelled by `explainerTitle`; a string `explainer` is its description.",
    ],
    notes: [
      "WCAG 1.4.1 Use of Color: the text label is the signal. The `--ai` color and gradient edge only support it, so never ship the icon or color alone.",
      "WCAG 1.4.3 Contrast: text in `--ai` meets 4.5:1 on `--background`, `--card` and `--ai-muted` in light and dark themes.",
      "WCAG 2.2.2 Pause, Stop, Hide: the pending shimmer only animates under `prefers-reduced-motion: no-preference`; otherwise the edge is static. It is decorative and always next to text.",
      "WCAG 2.5.3 Label in Name: the explainer button's accessible name starts with the visible label, so voice users can say what they see.",
      "The explainer opens on click and keyboard, not hover, so it works on touch and with assistive technology.",
      "Don't anthropomorphise in labels or explainers: \"Summarized by AI\", not \"I summarized this for you\".",
    ],
  },
})
