import { SparklesIcon } from "lucide-react"

import { Avatar, AvatarFallback } from "@ctrl-k/lapis-react/components/avatar"
import { ChatMessage } from "@ctrl-k/lapis-react/components/chat-message"
import { Markdown, MarkdownCodeBlock, type MarkdownCodeProps } from "@ctrl-k/lapis-react/components/markdown"
import { CodeBlock, type CodeLang } from "@/components/code-block"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const SAMPLE = [
  "## Rollout plan",
  "",
  "SSO ships to **Team** and **Enterprise** this week. See the [SSO guide](https://example.com/docs/sso) or the [pricing page](/pricing).",
  "",
  "### Steps",
  "",
  "1. Enable the `sso` flag for the workspace.",
  "2. Connect an identity provider.",
  "3. Invite admins to test sign-in.",
  "",
  "- [x] Draft the announcement",
  "- [ ] Update the help center",
  "",
  "> Existing password sessions stay valid until they expire.",
  "",
  "| Plan | Providers | Price |",
  "| ---- | --------- | ----: |",
  "| Team | 1 | $12 |",
  "| Enterprise | Unlimited | Custom |",
  "",
  "```ts",
  'await workspace.flags.enable("sso")',
  "```",
].join("\n")

const STREAM_CHUNKS = {
  "open-fence": [
    "Enable the flag first:",
    "",
    "```ts",
    'await workspace.flags.enable("sso")',
    "await workspace.idp.connect({",
  ].join("\n"),
  "open-bold": "SSO is included on **Team and Enter",
  "open-link": "Read the [SSO guide](https://example.com/do",
  complete: ["Enable the flag first:", "", "```ts", 'await workspace.flags.enable("sso")', "```"].join("\n"),
} as const
type StreamChunk = keyof typeof STREAM_CHUNKS

const CODE_SAMPLE = [
  "Add the provider to your config:",
  "",
  "```tsx",
  'import { Button } from "@ctrl-k/lapis"',
  "",
  "export function SignIn() {",
  "  return <Button>Continue with SSO</Button>",
  "}",
  "```",
  "",
  "```yaml",
  "sso:",
  "  provider: okta",
  "```",
].join("\n")

const CHAT_ANSWER = [
  "SSO is on the **Team** and **Enterprise** plans.",
  "",
  "| Plan | Identity providers |",
  "| ---- | ------------------ |",
  "| Team | 1 |",
  "| Enterprise | Unlimited |",
  "",
  "To turn it on:",
  "",
  "```bash",
  "lapis workspace flags enable sso",
  "```",
  "",
  "More in the [SSO guide](https://example.com/docs/sso).",
].join("\n")

const CHAT_PARTIAL = CHAT_ANSWER.slice(0, CHAT_ANSWER.indexOf("enable sso") + "enable".length)

/** Source as an array of lines: survives the playground's indentation, unlike a template literal. */
function sourceCode(name: string, source: string) {
  const lines = source.split("\n").map((line) => `  ${JSON.stringify(line)},`)
  return `const ${name} = [\n${lines.join("\n")}\n].join("\\n")`
}

const SHIKI_LANGS = new Set<string>(["tsx", "ts", "bash", "sh", "css", "json", "html", "yaml"])

/** Docs `components.code`: the site's shiki `CodeBlock`, falling back to the default block. */
function ShikiCode(props: MarkdownCodeProps) {
  if (!props.language || !SHIKI_LANGS.has(props.language)) return <MarkdownCodeBlock {...props} />
  return <CodeBlock code={props.code} lang={props.language as CodeLang} label={`${props.language} code`} />
}
const SHIKI_COMPONENTS = { code: ShikiCode }

function assistantAvatar() {
  return (
    <Avatar size="sm">
      <AvatarFallback>
        <SparklesIcon aria-hidden="true" className="size-3.5 text-ai" />
      </AvatarFallback>
    </Avatar>
  )
}

export const markdownDoc = defineComponent({
  slug: "markdown",
  name: "Markdown",
  description: "Renders Markdown, including model output, with Lapis typography, tables and code blocks. Raw HTML and unsafe URLs are dropped.",
  category: "Data display",
  tags: ["markdown", "gfm", "prose", "rich text", "ai", "response", "streaming", "code block", "chat"],
  importPath: "@ctrl-k/lapis",
  subpath: "markdown",
  imports: ["Markdown", "ChatMessage", "type MarkdownCodeProps"],
  usage: [
    "Pass the Markdown string as `children`. CommonMark and GitHub Flavored Markdown are supported: tables, task lists, strikethrough, autolinks and footnotes.",
    "Elements map to Lapis parts: tables use `Table`, rules use `Separator`, task-list items use disabled `Checkbox`es, and headings follow the type scale one step down (`#` is `text-xl`), so they sit well inside a card or chat.",
    "Raw HTML is never rendered. Links and images keep only `http(s)`, `mailto` and relative URLs; a `javascript:` link renders as plain text and an image without a usable `src` shows its alt text in a placeholder.",
    "Set `streaming` while text is still arriving. Unterminated code fences, inline code and bold are closed for display and half-written links show their text only, so the block doesn't reflow once the closing marker arrives.",
    "Code blocks render through `components.code` (`{ code, language, streaming }`). The default is a plain monospace block with a copy button; plug in your syntax highlighter there. Inline code uses `components.inlineCode`.",
    "External links get `rel=\"noreferrer\"`. Set `linkTarget=\"_blank\"` to open them in a new tab; relative links always stay in the same tab.",
    "Markdown doesn't limit its own width. Cap prose with `max-w-prose` (or similar) on the container; `ChatMessage` already does for assistant messages.",
    "In chat, pass the text to `ChatMessage`'s `content` prop: assistant messages render it as `Markdown`, streaming-aware from `status`. Use `renderContent` for a different renderer.",
  ],
  anatomy: [
    { name: "Markdown", description: "A `div` (`data-slot=\"markdown\"`, `data-streaming` while streaming) stacking blocks with `gap-3`." },
    { name: "Headings, paragraphs, lists, blockquote", description: "Semantic elements styled with the type scale and semantic colours." },
    { name: "components.code", description: "Code blocks. Default `MarkdownCodeBlock`: language label, copy `Button`, scrollable `pre`." },
    { name: "Table", description: "Lapis `Table` parts; header cells are `th`, so columns are announced." },
    { name: "Task list", description: "Disabled `Checkbox` per item, named by the item text." },
    { name: "Footnotes", description: "GFM footnote references and a muted footnotes section with back-links." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "GitHub Flavored Markdown",
      description: "Headings, inline styles, links, ordered and task lists, a quote, a table and a code block.",
      controls: [
        control.select("linkTarget", "Link target", ["same tab", "_blank"] as const, "same tab", {
          description: "`target` for absolute http(s) links. Relative links always open in the same tab.",
          propType: "HTMLAttributeAnchorTarget",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-prose">
          <Markdown linkTarget={p.linkTarget === "_blank" ? "_blank" : undefined}>{SAMPLE}</Markdown>
        </div>
      ),
      code: (p) =>
        `${sourceCode("markdown", SAMPLE)}\n\n${jsx(
          "Markdown",
          { linkTarget: p.linkTarget === "_blank" ? "_blank" : undefined },
          "{markdown}"
        )}`,
    }),
    defineScenario({
      id: "streaming",
      name: "Streaming",
      description: "A response cut off mid-stream. Toggle `streaming` to compare: with it, open fences, bold and links render in their final shape.",
      controls: [
        control.select("chunk", "Cut off at", ["open-fence", "open-bold", "open-link", "complete"] as const, "open-fence", {
          description: "Demo only: which partial string to render. Static text, never a timer.",
          propType: "—",
        }),
        control.boolean("streaming", "Streaming", true, {
          description: "The source is still arriving: close unterminated constructs for display.",
          propType: "boolean",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-prose">
          <Markdown streaming={p.streaming}>{STREAM_CHUNKS[p.chunk as StreamChunk]}</Markdown>
        </div>
      ),
      code: (p) =>
        `${sourceCode("partial", STREAM_CHUNKS[p.chunk as StreamChunk])}\n\n${jsx(
          "Markdown",
          { streaming: nd(p.streaming, false) },
          "{partial}"
        )}`,
    }),
    defineScenario({
      id: "custom-code",
      name: "Custom code blocks",
      description: "`components.code` customizes fenced code blocks. The live preview uses the docs’ Shiki adapter for supported languages.",
      controls: [
        control.boolean("highlight", "Highlighter", true, {
          description: "Demo only: pass a custom renderer as `components.code`, or use the default `MarkdownCodeBlock`.",
          propType: "ComponentType<MarkdownCodeProps>",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-prose">
          <Markdown components={p.highlight ? SHIKI_COMPONENTS : undefined}>{CODE_SAMPLE}</Markdown>
        </div>
      ),
      code: (p) =>
        p.highlight
          ? `import { CodeBlock, Markdown, type MarkdownCodeProps } from "@ctrl-k/lapis"

function CustomCode({ code, language }: MarkdownCodeProps) {
  // Highlight a few TSX keywords in this example.
  const tokens = language === "tsx"
    ? code.split("\\n").map(line => line.split(/(\\b(?:import|export|return)\\b)/).map(
        (content, index) => ({ content, color: index % 2 ? "var(--primary)" : undefined })
      ))
    : undefined
  return <CodeBlock code={code} language={language} tokens={tokens} label={\`\${language ?? "Code"} block\`} />
}
const components = { code: CustomCode }

${sourceCode("markdown", CODE_SAMPLE)}

<Markdown components={components}>{markdown}</Markdown>`
          : `${sourceCode("markdown", CODE_SAMPLE)}\n\n<Markdown>{markdown}</Markdown>`,
    }),
    defineScenario({
      id: "in-chat",
      name: "In a chat message",
      description: "`ChatMessage` renders assistant `content` as Markdown and passes `streaming` from its status.",
      controls: [
        control.select("status", "Status", ["done", "streaming"] as const, "done", {
          description: "`ChatMessage` `status`. While `streaming`, content renders with `Markdown streaming` and the bubble is `aria-busy`.",
          propType: `"pending" | "streaming" | "done" | "error"`,
        }),
      ],
      render: (p) => (
        <div className="flex w-full max-w-xl flex-col gap-6">
          <ChatMessage role="user" content="Which plans include SSO, and how do I turn it on?" />
          <ChatMessage
            role="assistant"
            status={p.status}
            name="Lapis Assistant"
            avatar={assistantAvatar()}
            content={p.status === "streaming" ? CHAT_PARTIAL : CHAT_ANSWER}
          />
        </div>
      ),
      code: (p) => `const question = "Which plans include SSO, and how do I turn it on?"
${sourceCode("answer", p.status === "streaming" ? CHAT_PARTIAL : CHAT_ANSWER)}

<div className="flex flex-col gap-6">
  <ChatMessage role="user" content={question} />
${jsx(
  "ChatMessage",
  {
    role: "assistant",
    status: nd<string>(p.status, "done"),
    name: "Lapis Assistant",
    content: expr("answer"),
  }
)
  .split("\n")
  .map((line) => `  ${line}`)
  .join("\n")}
</div>`,
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves through links, each code block's copy button, and code blocks that scroll horizontally (they become focusable regions)." },
      { key: "Arrow keys", action: "Scroll a focused code block region." },
    ],
    aria: [
      "Output is semantic HTML: `h1`–`h6`, `p`, `ul`/`ol`, `blockquote`, `table` with `th` header cells, `a`, `img`. Screen reader navigation by heading, list and table works as in any page.",
      "Task-list items are disabled checkboxes named by the item text, so their state (checked or not) is announced.",
      "The copy button is named \"Copy code\" and announces \"Copied\" through a `role=\"status\"` region.",
      "A code block that overflows becomes `role=\"region\"` with `tabIndex=0` and a name such as \"ts block\", so keyboard users can scroll it.",
      "Images keep the author's alt text; an image whose URL was removed shows the alt text visibly in a placeholder.",
      "Streaming text is not a live region. In chat, `ChatMessage` sets `aria-busy` and `ChatStatus` announces start and finish.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships, headings: model output often starts at `#`. Inside a chat or a page that already has an `h1`, ask the model for `###` and below, or map `h1`/`h2` to lower levels with `components`, so the outline doesn't skip or restart.",
      "WCAG 2.4.4 Link Purpose: links are only as good as their text. Ask for descriptive link text (\"the SSO guide\"), not \"here\" or bare URLs.",
      "WCAG 1.3.1 tables: GFM tables always have a header row, which renders as `th`. Keep tables small in chat; they scroll horizontally on narrow screens.",
      "WCAG 2.1.1 Keyboard: scrollable code blocks are focusable; keep that if you replace `components.code`.",
      "WCAG 1.4.1 Use of Color: links are underlined, not only coloured.",
      "Security: raw HTML is skipped and only `http(s)`, `mailto` and relative URLs survive, so untrusted model or user text can't inject markup or `javascript:` links.",
    ],
  },
})
