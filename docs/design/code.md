# Code

A read-only code sample with a copy button, built-in syntax highlighting, and virtualized rendering for large files.

```tsx
<Code code={source} language="tsx" />
```

## Goals

- Highlighting works from `code` and `language` alone, in light and dark, with Lapis colors or the app's.
- Only the lines on screen become HTML or token objects once a file is large. Target: 100,000 lines with no main-thread task over 50 ms after mount, and 1,000,000 lines usable.
- No highlighter code in the initial download.

Non-goals: editing, search, folding, bundled themes, inline code, and consumer-supplied tokens. It was `CodeBlock` in 0.14.0, with a `tokens` prop and a `CodeBlockToken` type. They existed only because highlighting was not built in. All three names are gone, with no alias.

## API

| Prop | Use |
| --- | --- |
| `code` | String to display and copy |
| `language` | Language id or alias (`tsx`, `bash`, `py`), in any letter case. Selects the lexer and the badge label: common languages have one ("TypeScript" for `ts`), other names are shown as given. Code in an unknown language stays plain text |
| `title` | Optional visible caption |
| `label` | Scroll region name, falling back to the caption, language, or "Code" |
| `copyLabel` | Copy button name and tooltip, defaulting to "Copy code" |
| `wrap` | Soft wrapping |
| `showLineNumbers` | Visual line numbers, never copied or announced |
| `theme` | `{ light, dark }`, the app's own colors for each mode, in the format of a Zed theme. Lapis colors without it |
| `mode` | `"auto"` (default) follows the page. `"light"` and `"dark"` don't |
| `className` | Styles for the outer figure |

There are no props for virtualization or the highlighter. The component decides by size.

## Highlighting

`@pierre/highlights` lexes in WebAssembly. Everything from it loads through `import()` in `lib/code-highlight.ts`, after mount. Code is plain text first, and remains plain if loading fails, for example under a CSP without `wasm-unsafe-eval`.

The package gives two ways to lex, with different costs (0.7.0, min+gzip, measured in consumer builds with Vite, webpack and Rspack):

| Path | Download | Work |
| --- | --- | --- |
| `createHighlighter` with a language's module | 22–24 kB core, plus 2–11 kB per module | Lexes the whole string and builds every token |
| `LiveTokenizer` | The same core, plus 228–235 kB for the module with every lexer | Lexes in slices and builds tokens for requested lines only |

Measured in Node on an Apple Silicon Mac, with repeated TSX:

| Lines | `codeToTokens` | `LiveTokenizer` first 60 lines | Rest of the file | Tokens for 60 lines |
| --- | --- | --- | --- | --- |
| 1,000 | 2.4 ms | 1.8 ms | 1.5 ms | 0.3 ms |
| 10,000 | 10.7 ms | 2.2 ms | 10.6 ms | 0.1 ms |
| 100,000 | 86 ms | 13 ms | 78 ms | 0.2 ms |
| 1,000,000 | not run | 130 ms | 838 ms | 0.2 ms |

Text up to 100,000 characters (about 3,000 lines) uses the first path, virtualized or not: lexing it all takes a few milliseconds, and it saves most files the large download. Longer text uses the second. Languages without a small module in our map use the combined module at any size, so every built-in language works. Both sit behind one interface that returns runs of a line: an end offset and a scope, such as `keyword.import`. Runs only place colors over the source text, and a line whose runs don't fit it exactly stays plain, so highlighting can't change the text.

The combined module loads by importing `@pierre/highlights` in a lazy chunk. The package also documents `compileStreaming(fetch(new URL("@pierre/highlights/highlights.wasm", import.meta.url)))`:

| | `import("@pierre/highlights")` | `new URL(…wasm)` |
| --- | --- | --- |
| Download (gzip) | 233 kB | 188 kB |
| Production builds: Vite 8, webpack 5, Rspack | Work. The themes are tree-shaken | Work |
| Vite dev server, from a dependency | Works | Fails: pre-bundling rewrites the URL to a path that doesn't exist |
| Also needs | | `connect-src` in a CSP, and a server that sends `application/wasm` |

The 45 kB is base64. We take it, because a component that loses its colors in `vite dev` is worse. Compiling the module on first use takes under 10 ms.

A lexer needs the state left by earlier lines: a line inside a block comment cannot be colored on its own. So lines before the viewport have to be lexed, but not turned into tokens or HTML. Lexing advances in background slices only as far as the viewport and overscan need, then pauses. After a long jump, lines show as plain text until lexing reaches them. It must not block scrolling.

`LiveTokenizer` doesn't report how far it has come, and supplying `onDeferTokenize` makes it build the tokens of every line. So the lexer resumes it, checks every 16 ms whether the last wanted line has token records, then pauses it. `flush` is not used: it is synchronous and unbounded. Appended text is an edit, so streaming keeps the work done.

A language module does not include the languages embedded in it. HTML therefore loads the TypeScript and CSS modules too. Markdown uses the combined module, which has every lexer its fences might need. `tokenizeMaxLineLength` turns a very long line into one unstyled token while the lexer still tracks its state.

## Themes

Lexing doesn't know about themes. It runs with a theme in which each scope's color is the scope's own name, and `lib/code-theme.ts` maps scopes to a look. Changing the theme re-renders the mounted lines and nothing else, on both paths: no lexing, no remount, and the scroll position stays. Light and dark change in CSS alone.

Without `theme`, scopes map to seven Lapis tokens (comment, punctuation, keyword, string, function, property, constant). They are `--syntax-*` in `packages/tokens`, with 4.5:1 contrast tests against the code surface. On ChatMessage's primary bubble, where no set of colors reads, they all become the text color.

`theme` is `{ light, dark }`, each a `CodeThemeColors`. That is our own structural type, a subset of a Zed theme, so Zed theme objects fit without a cast, and nothing of the highlighter is in our types.

- We ship no themes and load none: a published palette can fail WCAG AA under our name, and most apps want either Lapis or their own. `bundle-check` fails when theme data from the highlighter ends up in any chunk of Code or Markdown.
- Scopes resolve as in the package: the nearest color and the nearest font settings up the scope's parents. Unit tests compare them with the package's output. 600 and up is bold, other weights are normal. Each mode has its own font settings. Any CSS color works.
- The background is `editor.background`, then `background`. The text is `editor.foreground`, `text`, then `foreground`. What a mode leaves out is Lapis's.
- In a mode with a background, the header, badge, button, line numbers and focus ring are mixed from the background and the text, so they are readable whatever surrounds the code.
- Resolved styles are cached by the identity of `light` and `dark`, so writing `theme={{ light, dark }}` in place costs nothing.

Apps are responsible for the contrast of their own theme, and the docs say so. The docs show a small one written by hand, which the contrast specs check like everything else.

## Mode

`mode` is `"auto"` (default), `"light"` or `"dark"`, for a reader whose preference for code differs from the page. `"auto"` renders the same markup as no `mode`, so an app can pass a stored choice on.

It is the class `light` or `dark` on the figure. `.dark` inside a light page worked already. For the other way around, the token CSS now gives `.light` the light values and `color-scheme`, and the `dark:` variant leaves out what is in a `.light` inside a `.dark`. It is general: any part of a page can be forced. The variant also matches the element with the class itself. It handles a `.dark` in a `.light` in a `.dark`, not deeper. CSS has no way to select by the nearest of two ancestors that all our browsers support (`@scope` would, from Firefox 146). The cost is under 0.5 kB gzipped for the docs site's whole stylesheet.

- It is right in the server's HTML, and changing it is a class change.
- The Lapis surface is translucent, so with a mode it is mixed with the background of that mode instead. In the user's bubble, the block then has its ordinary colors on its own surface.
- The copy button's tooltip is portalled to the body and keeps the page's mode.

## Virtualization

Files up to 500 lines render in full: native find, selection, printing and server output all work. Above it, or above 100,000 characters in more than 25 lines, the body becomes a scroll area and only visible lines plus overscan are mounted. The figure is then `h-128` and at most as tall as the screen; `className` can set a different height.

500 is the largest round number that highlights without a task over 50 ms. Rendering everything, in a production build in Chromium on an Apple Silicon Mac:

| Lines | Token elements | Longest task | With 4× CPU throttling |
| --- | --- | --- | --- |
| 500 | 2,813 | under 50 ms | 142 ms |
| 1,000 | 5,666 | 62 ms | 268 ms |
| 2,000 | 11,328 | 117 ms | 505 ms |

Virtualized, the same way:

| Lines | Lines mounted | Longest task, mount included | With 4× CPU throttling | End key to colored text |
| --- | --- | --- | --- | --- |
| 100,000 | up to 62 | under 50 ms | 85 ms (app start), 65 ms (ours) | about 60 ms |
| 1,000,000 | up to 62 | 104 ms, once | 447 ms, once | not measured |

Positions are computed here, not by TanStack Virtual, which LogViewer uses. Mounted lines flow in one positioned block, so all that is needed is where that block starts. That saves 6 kB in every app that renders Markdown.

- Line starts are indexed in a typed array. The file is never split into an array of strings.
- Heights are counted in visual rows. Unwrapped lines take one each. Wrapped lines are estimated from their length and corrected once mounted, and the line at the top of the viewport stays where it is.
- `lib/log-scroll.ts` maps scroll offsets for files taller than the browser's maximum element height.
- Horizontal scroll width comes from the widest line in the file, so it doesn't jump as longer lines mount.
- A line of 2,000 characters or more is one unstyled element. A file of a few huge lines is rendered in full and not lexed.
- The server renders the first screen of lines.

## Accessibility

Tab reaches the viewport only when it overflows, and it is a named region. Arrow keys, Page Up, Page Down, Home and End scroll it. The copy button always copies all of `code`. Copying a selection that runs past the mounted lines must yield the full selected text. Ctrl/Cmd+A while the viewport has focus, followed by copy, yields the whole file. The lines where a selection starts and ends stay mounted, because browsers move a selection whose ends are removed. A selection that reaches outside the component copies natively, so it only has the mounted lines.

Known limits above the threshold: browser find and screen readers' browse mode reach mounted lines only. The docs say so.

## Consumers

Markdown's default code block uses Code, so fenced code is highlighted with no setup and stays cheap while streaming. Below the `sm` breakpoint its language and copy button are in a bar above the code, which then gets the full width. That is by viewport, because a container query would stop chat bubbles from shrinking to fit their text. Only Markdown's block does this, through an internal context. The bar and the buttons beside the code are both in the DOM, and CSS shows one, so reading, tab and visual order agree at either width. A test without CSS finds two copy buttons. The docs site drops its Shiki adapter and dependency.

## Verification

Unit tests, axe, a Playwright check of long tasks, mounted line count and scrolling at 100,000 lines, contrast tests, and bundle guards that keep `@pierre/highlights` out of the initial chunks.
