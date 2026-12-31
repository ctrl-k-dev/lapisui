# CodeBlock

Promote the existing docs snippet layout to a read-only Lapis component. The docs are the first consumer. Editing, grammar loading, and virtualized log display remain the responsibility of other components or consumers.

## API and rendering

`<CodeBlock code={source} />` renders native `pre` and `code` elements and a CopyButton. The main thread renders the supplied string and measures the scroll viewport with the existing overflow hook. The component itself has no parser, worker, network request, or runtime dependency beyond existing Lapis primitives.

| Prop | Use |
| --- | --- |
| `code` | Original string to display and copy |
| `title` | Optional visible caption |
| `language` | Optional display label, such as TSX |
| `label` | Scroll region name, falling back to the caption, language, or “Code” |
| `copyLabel` | Copy button name and tooltip, defaulting to “Copy code” |
| `wrap` | Enable soft wrapping |
| `showLineNumbers` | Add visual line numbers using CSS counters |
| `tokens` | Optional per-line arrays of text tokens with an optional CSS color per token |
| `className` | Styles for the outer figure |

A highlighter supplies token text matching `code`, including empty lines. React renders the text directly, and CopyButton always copies `code`. The docs adapter keeps Shiki’s asynchronous grammar loading and theme variables. When tokens arrive, the component remeasures overflow without replacing the scroll element.

## Accessibility and verification

Tab reaches the code viewport only when it overflows. Arrow keys scroll the focused viewport, and Enter or Space activates the copy button. Copy feedback uses the existing status announcement. CSS line numbers stay outside the copied text and use empty alternative text.

Verify public imports, plain text, token colors, wrapping, keyboard scrolling, copying, and the existing docs highlighting in the browser. Measure the built root export and guard against highlighter modules entering its bundle. This component targets ordinary snippets and configuration examples. The line rendering cost grows with the number of displayed lines and tokens.
