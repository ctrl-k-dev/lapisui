import { AiLabel } from "@ctrl-k/lapis-react/components/ai-label"
import { AiNotice } from "@ctrl-k/lapis-react/components/ai-notice"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@ctrl-k/lapis-react/components/card"

import { control, defineComponent, defineScenario, indent, jsx, nd } from "../define"

const title = control.text("title", "Title", "AI-generated summary", {
  description: "Short heading. Usually omitted for the inline variant.",
  propType: "ReactNode",
})
const caveat = control.text(
  "children",
  "Caveat",
  "Dates and amounts may be wrong. Check them against the contract before you reply.",
  {
    description: "The specific caveat for this output. Avoid generic boilerplate.",
    propType: "ReactNode",
  }
)
const variant = control.select("variant", "Variant", ["default", "inline"] as const, "default", {
  description: "`default`: a bordered Alert. `inline`: one muted line next to the output.",
})
const learnMoreHref = control.text("learnMoreHref", "Learn more href", "", {
  description: "Link to how the AI works, what data it uses and how to turn it off. Empty hides the link.",
  propType: "string",
})
const learnMoreLabel = control.text("learnMoreLabel", "Learn more label", "Learn how this works", {
  description: "Text of the learn-more link.",
  propType: "ReactNode",
})

export const aiNoticeDoc = defineComponent({
  slug: "ai-notice",
  name: "AI notice",
  description: "States the limits of AI output next to it: a specific caveat and an optional link to learn more.",
  category: "AI",
  tags: ["ai", "disclaimer", "caveat", "disclosure", "notice", "limitations", "transparency"],
  importPath: "@ctrl-k/lapis",
  subpath: "ai-notice",
  imports: ["AiNotice"],
  usage: [
    "Place the notice next to the AI output, where people decide whether to trust it, not in a page footer.",
    "Make the caveat specific to the content: \"Dates may be wrong; check them against the contract\", not \"AI can make mistakes\".",
    "A caveat doesn't replace sources or review. Pair it with citations, an edit or revert path, and an `AiLabel` on the output.",
    "Use `default` for a standalone block (a summary panel, a generated report). Use `inline` for one muted line under a generated answer or value.",
    "Set `learnMoreHref` to a page that says what data the AI uses, whether it is used for training, and how to turn the feature off.",
    "Don't anthropomorphise: write \"May miss items from attachments\", not \"I might have missed something\".",
  ],
  anatomy: [
    {
      name: "AiNotice",
      description: "Root with `role=\"note\"`. `default` renders a Lapis Alert with the AI tint; `inline` renders a muted row.",
    },
    { name: "Icon", description: "Decorative sparkle in `--ai` (`aria-hidden`)." },
    { name: "Title (optional)", description: "Short heading; in `inline` it prefixes the line as \"Title: \"." },
    { name: "Caveat", description: "The `children`: the specific limitation." },
    { name: "Learn more link (optional)", description: "A native `<a>` rendered when `learnMoreHref` is set." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "AI notice",
      description: "A bordered notice with a title and a specific caveat.",
      controls: [title, caveat, variant, learnMoreHref, learnMoreLabel],
      render: (p) => (
        <AiNotice
          className="max-w-md"
          title={p.title || undefined}
          variant={p.variant}
          learnMoreHref={p.learnMoreHref || undefined}
          learnMoreLabel={p.learnMoreLabel}
        >
          {p.children}
        </AiNotice>
      ),
      code: (p) =>
        jsx(
          "AiNotice",
          {
            title: p.title || undefined,
            variant: nd(p.variant, "default"),
            learnMoreHref: p.learnMoreHref || undefined,
            learnMoreLabel: p.learnMoreHref ? nd(p.learnMoreLabel, "Learn how this works") : undefined,
          },
          p.children
        ),
    }),
    defineScenario({
      id: "inline",
      name: "Inline under a summary",
      description: "One muted line directly under the generated content it qualifies.",
      controls: [
        control.text("children", "Caveat", "May miss decisions made in attachments.", {
          description: "The specific caveat.",
          propType: "ReactNode",
        }),
        control.text("title", "Title", "", {
          description: "Optional prefix, e.g. \"Summarized by AI\".",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Meeting summary</CardTitle>
            <CardAction>
              <AiLabel>Summarized by AI</AiLabel>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
              <li>Launch moves to 3 November.</li>
              <li>Priya owns the pricing page update.</li>
              <li>Support needs the FAQ draft by Friday.</li>
            </ul>
            <AiNotice variant="inline" title={p.title || undefined}>
              {p.children}
            </AiNotice>
          </CardContent>
        </Card>
      ),
      code: (p) =>
        [
          "<CardContent>",
          indent("<ul>…</ul>"),
          indent(jsx("AiNotice", { variant: "inline", title: p.title || undefined }, p.children)),
          "</CardContent>",
        ].join("\n"),
    }),
    defineScenario({
      id: "learn-more",
      name: "With learn more",
      description: "Link to how the feature works, what data it uses and how to turn it off.",
      controls: [
        control.select("variant", "Variant", ["default", "inline"] as const, "default", {
          description: "Visual treatment.",
        }),
        control.text("title", "Title", "Drafted by AI", { propType: "ReactNode" }),
        control.text(
          "children",
          "Caveat",
          "Uses your last 30 days of tickets. Check the order number before sending.",
          { propType: "ReactNode" }
        ),
        control.text("learnMoreHref", "Learn more href", "#ai-data", { propType: "string" }),
        control.text("learnMoreLabel", "Learn more label", "How we use your data", { propType: "ReactNode" }),
      ],
      render: (p) => (
        <AiNotice
          className="max-w-md"
          variant={p.variant}
          title={p.title || undefined}
          learnMoreHref={p.learnMoreHref || undefined}
          learnMoreLabel={p.learnMoreLabel}
        >
          {p.children}
        </AiNotice>
      ),
      code: (p) =>
        jsx(
          "AiNotice",
          {
            variant: nd(p.variant, "default"),
            title: p.title || undefined,
            learnMoreHref: p.learnMoreHref || undefined,
            learnMoreLabel: nd(p.learnMoreLabel, "Learn how this works"),
          },
          p.children
        ),
    }),
  ],
  a11y: {
    keyboard: [{ key: "Tab", action: "Moves focus to the learn-more link, if present. The notice itself is not focusable." }],
    aria: [
      "Renders `role=\"note\"`, not `role=\"alert\"`: it is static, supporting content and isn't announced when it mounts.",
      "The sparkle icon is `aria-hidden`; the title and caveat text carry the meaning.",
      "The learn-more link is a native `<a>`. Its text should make sense out of context, e.g. \"How we use your data\".",
    ],
    notes: [
      "WCAG 1.4.1 Use of Color: the AI tint and border only support the text; the caveat must stand on its own.",
      "WCAG 1.4.3 Contrast: body text uses `--foreground` (default) or `--muted-foreground` (inline), and the icon uses `--ai`, which meets 4.5:1 on `--background`, `--card` and `--ai-muted` in both themes.",
      "WCAG 2.4.4 Link Purpose: give `learnMoreLabel` a specific name when there are several notices on a page.",
      "If the notice reports a problem that needs action (e.g. the generation failed), use Alert with `role=\"alert\"` instead.",
    ],
  },
})
