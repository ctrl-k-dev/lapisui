import { CodeBlock, type CodeBlockToken } from "@ctrl-k/lapis-react/components/code-block"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const source = 'const greeting = "Hello, Lapis!";\nconsole.log(greeting);'
const longSource = 'const greeting = "A long code line can be scrolled horizontally with the keyboard.";'
const tokens: CodeBlockToken[][] = [[
  { content: "const", color: "var(--primary)" },
  { content: longSource.slice("const".length) },
]]

export const codeBlockDoc = defineComponent({
  slug: "code-block",
  name: "Code block",
  description: "A read-only snippet with copy feedback and optional syntax highlighting.",
  category: "Data display",
  tags: ["code", "snippet", "syntax highlighting", "copy"],
  importPath: "@ctrl-k/lapis",
  subpath: "code-block",
  imports: ["CodeBlock"],
  usage: [
    "Pass the original text as `code`. The copy button copies this string exactly.",
    "Use `title` for a visible caption and `language` for a display badge.",
    "Supply `tokens` for highlighting. Each array represents one line, including empty lines, and concatenating its token content must reproduce the corresponding line of `code`. Each token can have a CSS `color`.",
    "For an asynchronous highlighter, omit `tokens` until they are ready. The snippet displays plain text while waiting.",
    "Set `label` to name the scroll region and `copyLabel` to name the copy button.",
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Plain text",
      controls: [
        control.boolean("wrap", "Wrap"),
        control.boolean("showLineNumbers", "Line numbers"),
      ],
      render: (props) => <CodeBlock code={source} title="example.ts" language="TS" {...props} />,
      code: (props) => jsx("CodeBlock", {
        code: expr(JSON.stringify(source)),
        title: "example.ts",
        language: "TS",
        wrap: nd(props.wrap, false),
        showLineNumbers: nd(props.showLineNumbers, false),
      }),
    }),
    defineScenario({
      id: "highlighted",
      name: "Consumer-provided highlighting",
      controls: [],
      render: () => <CodeBlock code={longSource} label="Greeting source" tokens={tokens} className="max-w-sm" />,
      code: () => `const tokens = ${JSON.stringify(tokens, null, 2)}\n\n` + jsx("CodeBlock", {
        code: expr(JSON.stringify(longSource)),
        label: "Greeting source",
        tokens: expr("tokens"),
        className: "max-w-sm",
      }),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves to the copy button and the code viewport when the viewport overflows." },
      { key: "Arrow keys", action: "Scroll the focused code viewport." },
      { key: "Enter / Space", action: "Copies the original text when the copy button has focus." },
    ],
    aria: [
      "The scroll region uses `label`, then `title`, then the language name followed by “code”, or “Code”.",
      "The copy button announces its result without shifting focus.",
    ],
    notes: ["Line numbers are decorative and stay out of the copied text."],
  },
})
