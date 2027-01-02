import { Code } from "@ctrl-k/lapis-react/components/code"
import { largeModule } from "@/lib/code-fixtures"
import { PAPER } from "@/lib/code-themes"
import { SAMPLES, type SampleLanguage } from "@/lib/code-samples"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const LANGUAGES = Object.keys(SAMPLES) as SampleLanguage[]
const PLAIN = ["NAME      READY   STATUS    AGE", "api-7d9   2/2     Running   4d", "jobs-5c1  1/1     Running   4d"].join("\n")
const INSTALL = "npm install @ctrl-k/lapis"
const LONG_PATH = "packages/billing/src/providers/stripe/webhooks/handlers/subscription-schedule-updated.test.ts"
const ROUNDING = [
  'test("rounds to the nearest cent", () => {',
  "  expect(toCents(19.999)).toBe(2000)",
  "})",
].join("\n")
const RETRY = "export const retry = { attempts: 3, delay: 500 }"
const LARGE_LINES = 100_000
let large: string | undefined

const lines = (name: string, source: string) =>
  `const ${name} = [\n${source
    .split("\n")
    .map((line) => `  ${JSON.stringify(line)},`)
    .join("\n")}\n].join("\\n")`

const THEMES = { Lapis: undefined, Custom: PAPER }
const theme = control.select("theme", "Theme", ["Lapis", "Custom"] as const, "Lapis", {
  propType: "CodeTheme",
  description: "Your own colors for the page's light and dark mode. Without it, the Lapis ones.",
})
const mode = control.select("mode", "Mode", ["auto", "light", "dark"] as const, "auto", {
  description: "Light or dark colors whatever the page has. `auto` follows the page.",
})
/** As a person would write it. */
const PAPER_SOURCE = `const paper = ${JSON.stringify(PAPER, null, 2).replace(/"(\w+)":/g, "$1:")}\n\n`
const themeProps = (name: keyof typeof THEMES) => ({
  setup: name === "Custom" ? PAPER_SOURCE : "",
  prop: name === "Custom" ? expr("paper") : undefined,
})

export const codeDoc = defineComponent({
  slug: "code",
  name: "Code",
  description: "Read-only code with syntax highlighting and a copy button. Stays fast for files of 100,000 lines and more.",
  category: "Data display",
  tags: ["code block", "snippet", "syntax highlighting", "source", "file viewer", "copy", "virtualized"],
  importPath: "@ctrl-k/lapis",
  subpath: "code",
  imports: ["Code"],
  usage: [
    "`Code` is a block: a command, a snippet or a whole file. For code inside a sentence, use a plain `<code>` element.",
    "Pass the text as `code` and its `language`. There is nothing else to set up: the highlighter and the language load after the first render, and the code shows as plain text until then.",
    "`language` takes a name or alias in any case. Common ones load in 2 to 18 kB each: `tsx`, `ts`, `jsx`, `js`, `json`, `css`, `scss`, `html`, `xml`, `bash`, `sh`, `yaml`, `toml`, `dockerfile`, `terraform`, `sql`, `graphql`, `diff`, `python`, `go`, `rust`, `ruby`, `java`, `c`, `cpp` and `csharp`. About 200 more, such as `swift`, `kotlin`, `php`, `lua` and `markdown`, load together as one 233 kB file.",
    "Without a `language`, or with one that isn't known, the code stays plain. The badge shows the name as you wrote it.",
    "Colors are the `--syntax-*` tokens and follow the page's light or dark mode. For your own, pass `theme={{ light, dark }}`. Each side has a `style` with a `background`, a `foreground` and `syntax`, which gives scopes such as `keyword`, `string`, `comment`, `function`, `type`, `number` and `property` a color, or `{ color, font_style, font_weight }`. `keyword.import` takes the color of `keyword` unless it has one. See the Themes example.",
    "That is the format of Zed's themes, so a theme object from one fits as it is.",
    "`mode` is `auto`, `light` or `dark`. Use it when a reader wants code in one mode whatever the page has: save their choice and pass it straight on, as `auto` is the same as no `mode`. The whole block follows it. Only the copy button's tooltip, which is outside the block, keeps the page's.",
    "The title, badge, copy button, line numbers and focus ring take their colors from the theme's background and foreground. A mode without a background keeps the Lapis one, and the same goes for the foreground, so give both or neither.",
    "Use `title` for a visible caption such as a file name. Use `label` to name the scroll region when neither the title nor the language describes the code.",
    "The copy button copies `code` exactly. Highlighting never changes the text.",
    "Above 500 lines (or 100,000 characters) the code scrolls in a box 512 px high and only the lines in view are rendered. Set another height with `className`, such as `h-96` or `h-full` in a parent that has a height.",
    "Highlighting runs in WebAssembly. With a Content-Security-Policy, allow `'wasm-unsafe-eval'` in `script-src`. Without it the code stays plain, and in development the console says so.",
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Highlighted",
      controls: [
        theme,
        mode,
        control.boolean("wrap", "Wrap"),
        control.boolean("showLineNumbers", "Line numbers"),
      ],
      render: ({ theme, ...props }) => (
        <div className="w-full max-w-2xl">
          <Code code={SAMPLES.tsx.code} title={SAMPLES.tsx.title} language="tsx" theme={THEMES[theme]} {...props} />
        </div>
      ),
      code: (props) =>
        `${themeProps(props.theme).setup}${lines("source", SAMPLES.tsx.code)}\n\n${jsx("Code", {
          code: expr("source"),
          title: SAMPLES.tsx.title,
          language: "tsx",
          theme: themeProps(props.theme).prop,
          mode: nd(props.mode, "auto"),
          wrap: nd(props.wrap, false),
          showLineNumbers: nd(props.showLineNumbers, false),
        })}`,
    }),
    defineScenario({
      id: "languages",
      name: "Languages",
      description: "Eleven of the built-in languages. Each loads when it is first shown.",
      controls: [
        control.select("language", "Language", LANGUAGES, "python"),
        theme,
      ],
      render: ({ language, theme }) => (
        <div className="w-full max-w-2xl">
          <Code {...SAMPLES[language]} language={language} theme={THEMES[theme]} />
        </div>
      ),
      code: ({ language, theme }) =>
        `${themeProps(theme).setup}${lines("source", SAMPLES[language].code)}\n\n${jsx("Code", {
          code: expr("source"),
          title: SAMPLES[language].title,
          language,
          theme: themeProps(theme).prop,
        })}`,
    }),
    defineScenario({
      id: "themes",
      name: "Themes",
      description: "The Lapis colors, and a theme written by hand. Both follow the page's light or dark mode. Scopes that a theme leaves out have the text color.",
      controls: [],
      render: () => (
        <div className="grid w-full max-w-2xl gap-6">
          <Code code={SAMPLES.go.code} title="Lapis" language="go" />
          <Code code={SAMPLES.go.code} title="Custom" language="go" theme={PAPER} />
        </div>
      ),
      code: () =>
        `${PAPER_SOURCE}${lines("source", SAMPLES.go.code)}

<div className="grid w-full max-w-2xl gap-6">
  <Code code={source} title="Lapis" language="go" />
  <Code code={source} title="Custom" language="go" theme={paper} />
</div>`,
    }),
    defineScenario({
      id: "headers",
      name: "Headers",
      description:
        "A title and a language, either one alone, or neither. Without a title the badge and the button sit beside the code. A long title is cut off, so the end of a path may not show.",
      controls: [],
      render: () => (
        <div className="grid w-full max-w-lg gap-4">
          <Code code={RETRY} title="src/config.ts" language="ts" />
          <Code code={PLAIN} title="kubectl get pods" />
          <Code code={INSTALL} language="sh" />
          <Code code={PLAIN} label="Pod list" />
          <Code code={ROUNDING} title={LONG_PATH} language="ts" />
        </div>
      ),
      code: () =>
        `const config = ${JSON.stringify(RETRY)}
${lines("pods", PLAIN)}
${lines("test", ROUNDING)}

<div className="grid w-full max-w-lg gap-4">
  <Code code={config} title="src/config.ts" language="ts" />
  <Code code={pods} title="kubectl get pods" />
  <Code code=${JSON.stringify(INSTALL)} language="sh" />
  <Code code={pods} label="Pod list" />
  <Code
    code={test}
    title="${LONG_PATH}"
    language="ts"
  />
</div>`,
    }),
    defineScenario({
      id: "large",
      name: "Large file",
      description: "A generated file of 100,000 lines. Scroll it, press End, or select text and scroll on before copying.",
      controls: [control.boolean("wrap", "Wrap"), control.boolean("showLineNumbers", "Line numbers", true)],
      render: (props) => (
        <div className="w-full max-w-3xl">
          <Code code={(large ??= largeModule(LARGE_LINES))} title="client.ts" language="ts" {...props} />
        </div>
      ),
      code: (props) =>
        `const source = Array.from({ length: ${LARGE_LINES / 2} }, (_, i) =>
  \`export const value\${i} = \${i} // generated\\n\`
).join("\\n")

${jsx("Code", {
  code: expr("source"),
  title: "client.ts",
  language: "ts",
  wrap: nd(props.wrap, false),
  showLineNumbers: nd(props.showLineNumbers, false),
})}`,
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves to the copy button, and to the code when there is something to scroll." },
      { key: "Arrow keys, Page Up, Page Down, Home, End", action: "Scroll the focused code." },
      { key: "Ctrl + A / Command + A", action: "In a large file with focus, selects the whole file." },
      { key: "Enter / Space", action: "On the copy button, copies all of the code." },
    ],
    aria: [
      "Code that scrolls is a `region` named by `label`, then `title`, then the language followed by “code”, or “Code”.",
      "The copy button announces its result without moving focus.",
    ],
    notes: [
      "Line numbers are decorative. They are not announced, selected or copied.",
      "In a large file only the lines in view are in the page. The browser's find, printing and a screen reader's browse mode don't reach the others. Copying a selection made in the code does include lines that have scrolled away. For text that has to be searched, offer the file as a download too.",
      "Lapis colors have at least 4.5:1 contrast with the code's background. The contrast of your own theme is up to you, also when it is a published one, as many of those have less. Check each color against the background in both modes.",
      "Lines of 2,000 characters or more are not highlighted.",
    ],
  },
})
