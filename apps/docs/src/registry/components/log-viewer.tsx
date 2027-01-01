import { useEffect, useRef, useState } from "react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  LogViewer,
  LogViewerContent,
  type LogColumn,
  type LogViewerHandle,
} from "@ctrl-k/lapis-react/components/log-viewer"
import { useLogStore } from "@ctrl-k/lapis-react/hooks/use-log-store"
import { DEFAULT_LOG_KEYMAP } from "@ctrl-k/lapis-react/lib/log-keymap"
import { LOG_VIEWER_SHORTCUTS } from "@ctrl-k/lapis-react/lib/log-shortcuts"
import type { LogStore } from "@ctrl-k/lapis-react/lib/log-store"

import { ciBuildLog, jsonLines, serverLog, wrapLog } from "@/lib/log-fixtures"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

/* Fixed seeds and sizes: every render of the docs and every screenshot sees the same bytes. */
const BUILD_LOG = ciBuildLog(7, 2000)
const PROBLEMS_LOG = ciBuildLog(19, 900)
const STEP_LOG = ciBuildLog(3, 300)
const SERVER_LOG = serverLog(11, 400)
const JSON_LOG = jsonLines(21, 300)
const WRAP_LOG = wrapLog(5)

/** The CI log starts every line with an ISO time. `parseLine` splits it off for the time column. */
function parseCiLine(text: string) {
  const m = /^\d{4}-\d{2}-\d{2}T(\d{2}:\d{2}:\d{2}\.\d{3})Z (.*)$/s.exec(text)
  return m ? { timestamp: m[1], message: m[2] } : null
}

const GRID_COLUMNS: LogColumn[] = [
  { path: "ts", header: "Time", width: "26ch" },
  { path: "level", header: "Level", width: "7ch" },
  { path: "req.method", header: "Method", width: "7ch" },
  { path: "req.path", header: "Path", width: "28ch" },
  { path: "status", header: "Status", width: "8ch" },
  { path: "user.id", header: "User", width: "10ch" },
  { path: "msg", header: "Message" },
]

const GRID_COLUMNS_CODE = `const columns: LogColumn[] = [
  { path: "ts", header: "Time", width: "26ch" },
  { path: "level", header: "Level", width: "7ch" },
  { path: "req.method", header: "Method", width: "7ch" },
  { path: "req.path", header: "Path", width: "28ch" },
  { path: "status", header: "Status", width: "8ch" },
  { path: "user.id", header: "User", width: "10ch" },
  { path: "msg", header: "Message" },
]`

/** The keyboard table is generated from the component's own keymap, so the docs cannot drift from it. */
function keyLabel(key: string): string {
  if (key.startsWith("Mod+")) {
    const rest = key.slice(4).toUpperCase()
    return `⌘${rest} / Ctrl+${rest}`
  }
  if (key.includes(" ")) return key.split(" ").join(", then ")
  return key
}

const KEYBOARD = LOG_VIEWER_SHORTCUTS.map(({ action, label }) => ({
  key: DEFAULT_LOG_KEYMAP[action].map(keyLabel).join(" or "),
  action: label,
}))

const FRAME = "h-[28rem] w-full max-w-4xl"

/**
 * Resolves once the log is indexed and drawn in its web fonts. They change how
 * many rows a wrapped line takes, so a jump made earlier can end up off center.
 */
async function whenSettled(store: LogStore) {
  await store.whenIdle()
  await document.fonts.ready
  // The viewer measures the loaded fonts in one frame and lays out in the next.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}

/** Opens search with a query once the log is indexed, so the first match can scroll into view. */
function SearchDemo() {
  const ref = useRef<LogViewerHandle>(null)
  const store = useLogStore({ text: BUILD_LOG })
  useEffect(() => {
    let cancelled = false
    void whenSettled(store).then(() => {
      if (!cancelled) ref.current?.search("warning")
    })
    return () => {
      cancelled = true
    }
  }, [store])
  return (
    <div className={FRAME}>
      <LogViewer ref={ref} store={store} label="Build log" locale="en-US" defaultLayout="compact" defaultFollow={false} />
    </div>
  )
}

/** The toolbar counts problems by kind; `markers` adds an app rule next to the built-in detectors. */
function ProblemsDemo() {
  const ref = useRef<LogViewerHandle>(null)
  const store = useLogStore({
    text: PROBLEMS_LOG,
    markers: [{ match: /slow test/, kind: "custom", label: "Slow test" }],
  })
  useEffect(() => {
    let cancelled = false
    // Jumps to the first problem once the log is indexed.
    void whenSettled(store).then(() => {
      if (!cancelled) ref.current?.nextProblem()
    })
    return () => {
      cancelled = true
    }
  }, [store])
  return (
    <div className="h-[28rem] w-full max-w-4xl">
      <LogViewer ref={ref} store={store} label="Build log" locale="en-US" defaultLayout="compact" defaultFollow={false} />
    </div>
  )
}

let streamTick = 0

/** A synthetic stream: appends 20 lines every 100 ms after the button is pressed. */
function StreamingDemo() {
  const store = useLogStore({ text: "Waiting for output. Press Start stream.\n" })
  const [running, setRunning] = useState(false)
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => {
      streamTick++
      store.append(serverLog(100 + streamTick, 20, streamTick * 20 * 450))
    }, 100)
    return () => clearInterval(id)
  }, [running, store])
  return (
    <div className="flex w-full max-w-4xl flex-col gap-3">
      <div className="flex gap-2">
        <Button size="sm" onClick={() => setRunning((r) => !r)}>
          {running ? "Stop stream" : "Start stream"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setRunning(false)
            store.clear()
          }}
        >
          Clear
        </Button>
      </div>
      <div className="h-80">
        <LogViewer store={store} label="Live server log" locale="en-US" defaultLayout="compact" syntax />
      </div>
    </div>
  )
}

const LAYOUTS = ["compact", "inline"] as const
const WRAPS = ["off", "char", "word"] as const

export const logViewerDoc = defineComponent({
  slug: "log-viewer",
  name: "Log Viewer",
  description:
    "Reads build output, server logs and agent traces of any size: virtualized, searchable, with problems flagged and colours kept.",
  category: "Data display",
  tags: ["log", "logs", "build output", "terminal", "console", "ansi", "tail", "stream", "search", "virtual", "jsonl", "ci"],
  importPath: "@ctrl-k/lapis",
  subpath: "log-viewer",
  imports: ["LogViewer", "LogViewerContent", "LogViewerToolbar", "LogViewerSearch", "useLogStore"],
  usage: [
    "Use LogViewer to read text that a program wrote: a CI step, a deploy, a server, an agent run. It renders only the rows on screen, so a log of a million lines costs about the same as one of a hundred. Use Table for rows with columns you sort and edit, and Markdown for prose.",
    "One line is enough: `<LogViewer text={output} />` renders the toolbar, the log, an overview ruler, search and a status bar. Pass `text` or `lines` for data you already have in memory. Compose the parts yourself (`LogViewerToolbar`, `LogViewerContent`, `LogViewerSearch`, …) to leave some out or to add your own controls.",
    "For streams, files and live tails create a store with `useLogStore` and pass it as `store`. Give it `source` (a `fetch` Response, a `ReadableStream`, a `File` or an async iterable) or call `store.append(chunk)` yourself from a WebSocket or SSE handler. Indexing, search and filters run in a worker, so the page stays responsive on huge logs. With a store, `follow` is on by default: scrolling up pauses it, and a pill counts the new lines.",
    "Problems are lines worth jumping to. Built-in detectors flag failed builds, failed tests, exceptions, errors and warnings, and `markers` adds rules of your own. A level word counts near the start of a line (`ERROR`, `[warn]`, `error:`) or right after a compiler-style location (`coalesce.go:286: warning: …`), not in the middle of prose. The toolbar shows the count, a popover lists them by kind, and the keys `]` and `[` move between them.",
    "Search finds every match in the log, not only the rows on screen. Press `/` or ⌘F / Ctrl+F while the log has focus. Literal, case, whole-word and regex modes are in the search bar, and it can show only the matching lines.",
    "`wrap` is `off` (one row per line, scroll sideways), `char` (break anywhere, exact and fastest) or `word` (break at spaces and hyphens, a little slower). Row heights are computed before rows render, so scrolling stays smooth with wrapped lines. Under 480 px the viewer starts in `char`.",
    "`format=\"jsonl\"` or `\"logfmt\"` reads structured logs. Add `columns` with dotted `path`s (`req.method`, `user.id`) to show them as a grid with a sticky header; widths are fixed (`ch` or `px`) and the last column takes the rest.",
    "`syntax` colours level words, times, URLs, numbers with units and ids in logs that have no ANSI colour of their own. Lowercase level words (`warning:`, `Error:`) are coloured only where the detectors count them. Leave it off for logs that already carry ANSI colour. ANSI colour maps to theme tokens (`ansi=\"theme\"`, `\"raw\"` or `\"strip\"`).",
    "Colour comes from tokens only. `highlights` takes rules with a level or a categorical `tone` (1–5), never a colour value, so both themes keep their contrast.",
    "Give the viewer a height. By default it fills its parent, so the parent needs one (`className=\"h-96\"`). In flowing content use `height=\"content\"` with `maxHeight`: the viewer grows with the log up to that limit.",
    "Set `label` to name the log for screen readers and `locale` when numbers and times must not depend on the browser.",
  ],
  anatomy: [
    { name: "LogViewer", description: "Root. Takes exactly one of `text`, `lines` or `store`, plus `layout`, `wrap`, `height`, `format`, `columns`, `highlights`, `markers`, `syntax`, `follow`, `keymap` and more. Without children it renders the default composition. A `ref` gives the imperative handle: `scrollToLine`, `search`, `nextProblem`, `getSelection` and `copySelection`." },
    { name: "LogViewerToolbar", description: "Toolbar with the problems button and counts, the level filter, and the layout, wrap, follow, copy and shortcuts controls. Without children it is a size container: below 40rem of its own width it keeps problems, search and copy in one row and moves the rest into a \"More log tools\" menu. Each control is optional when you compose your own; composed toolbars wrap." },
    { name: "LogViewerLevelFilter", description: "Toggle group that filters lines by level, with live counts." },
    { name: "LogViewerProblems", description: "The \"N problems\" button with its popover list, grouped by kind, and previous and next problem buttons." },
    { name: "LogViewerContent", description: "The virtualized log: a `role=\"grid\"` scroll container with one tab stop, the gutter, line numbers, rows and the \"new lines\" pill." },
    { name: "LogViewerOverview", description: "A strip beside the scrollbar that marks problems and search matches and shows the viewport. Click or drag to jump. Hidden from assistive technology; the same jumps are on the keyboard." },
    { name: "LogViewerSearch", description: "Floating find bar: query, match count, previous and next, and toggles for match case, whole word, regex and filter." },
    { name: "LogViewerStatus", description: "Status bar with line counts, loading progress and errors." },
    { name: "LogViewerShortcuts", description: "Dialog that lists the active keymap, opened with `?`." },
    { name: "useLogStore", description: "Hook that creates a store for the lifetime of the component. Options: `source`, `text`, `maxLines`, `maxBytes`, `markers`, `detectors`. The store has `append`, `end`, `load`, `clear`, `search` and `whenIdle`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "CI build log",
      description:
        "A 2,000-line build log with ANSI colours, warnings, a failed test, an exception with a stack trace and a failed build.",
      controls: [
        control.select("layout", "Layout", LAYOUTS, "inline", {
          description: "Row density: `compact` for tight rows, `inline` for roomier rows.",
          propType: '"compact" | "inline"',
        }),
        control.select("wrap", "Wrap", WRAPS, "off", {
          description: "How long lines wrap: not at all, at any character, or at word breaks.",
          propType: '"off" | "char" | "word"',
        }),
        control.boolean("syntax", "Syntax", false, {
          description: "Colour times, URLs, numbers and ids that ANSI does not cover.",
          propType: "boolean",
        }),
        control.boolean("showTimestamps", "Timestamps", false, {
          description: "Show times in their own column. The demo reads them with `parseLine`.",
          propType: "boolean",
        }),
      ],
      render: (p) => (
        <div className={FRAME}>
          <LogViewer
            key={`${p.layout}-${p.wrap}-${p.showTimestamps}`}
            text={BUILD_LOG}
            label="Build log"
            locale="en-US"
            defaultLayout={p.layout}
            defaultWrap={p.wrap}
            syntax={p.syntax}
            showTimestamps={p.showTimestamps}
            parseLine={p.showTimestamps ? parseCiLine : undefined}
          />
        </div>
      ),
      code: (p) =>
        jsx("LogViewer", {
          text: expr("buildOutput"),
          label: "Build log",
          defaultLayout: nd(p.layout, "inline"),
          defaultWrap: nd(p.wrap, "off"),
          syntax: p.syntax,
          showTimestamps: p.showTimestamps,
          parseLine: p.showTimestamps ? expr("parseCiLine") : undefined,
          className: "h-96",
        }),
    }),
    defineScenario({
      id: "search",
      name: "Search",
      description: "Search is open on \"warning\". The current match is outlined and scrolled into view, and the count covers the whole log.",
      controls: [],
      render: () => <SearchDemo />,
      code: () =>
        [
          `const ref = useRef<LogViewerHandle>(null)`,
          ``,
          `// Opens the find bar and runs the query at once.`,
          `ref.current?.search("warning")`,
          ``,
          jsx("LogViewer", { ref: expr("ref"), text: expr("buildOutput"), className: "h-96" }),
        ].join("\n"),
    }),
    defineScenario({
      id: "problems",
      name: "Problems",
      description:
        "Failed build, failed test, exception, errors and warnings found by the built-in detectors, plus an app rule for slow tests. The toolbar counts them by kind. The demo jumps to the first one through the ref handle; press `]` or `[` in the log to move between them.",
      controls: [],
      render: () => <ProblemsDemo />,
      code: () =>
        [
          `const ref = useRef<LogViewerHandle>(null)`,
          `const store = useLogStore({`,
          `  text: buildOutput,`,
          `  markers: [{ match: /slow test/, kind: "custom", label: "Slow test" }],`,
          `})`,
          ``,
          `// Jump to the first problem once the log is indexed.`,
          `useEffect(() => {`,
          `  void store.whenIdle().then(() => ref.current?.nextProblem())`,
          `}, [store])`,
          ``,
          jsx("LogViewer", { ref: expr("ref"), store: expr("store"), className: "h-96" }),
        ].join("\n"),
    }),
    defineScenario({
      id: "wrap",
      name: "Wrapping",
      description: "Long URLs, JSON, and Chinese, Japanese and Korean text wrapped by character or at word breaks. Heights are computed before rows render.",
      controls: [
        control.select("wrap", "Wrap", ["char", "word"] as const, "char", {
          description: "`char` breaks anywhere. `word` breaks at spaces and hyphens, and falls back to characters inside a long word.",
          propType: '"off" | "char" | "word"',
        }),
        control.select("layout", "Layout", LAYOUTS, "compact", {
          description: "Row density.",
          propType: '"compact" | "inline"',
        }),
      ],
      render: (p) => (
        <div className="h-96 w-full max-w-xl">
          <LogViewer
            key={`${p.wrap}-${p.layout}`}
            text={WRAP_LOG}
            label="Wrapped log"
            locale="en-US"
            defaultWrap={p.wrap}
            defaultLayout={p.layout}
          />
        </div>
      ),
      code: (p) =>
        jsx("LogViewer", {
          text: expr("output"),
          defaultWrap: p.wrap,
          defaultLayout: nd(p.layout, "inline"),
          className: "h-96 max-w-xl",
        }),
    }),
    defineScenario({
      id: "json-grid",
      name: "JSON lines grid",
      description: "A request log in JSON lines. `columns` pulls nested paths into cells under a sticky header; search still reads the raw line.",
      controls: [],
      render: () => (
        <div className={FRAME}>
          <LogViewer
            text={JSON_LOG}
            format="jsonl"
            columns={GRID_COLUMNS}
            label="Request log"
            locale="en-US"
            defaultLayout="compact"
          />
        </div>
      ),
      code: () =>
        [
          GRID_COLUMNS_CODE,
          ``,
          jsx("LogViewer", { text: expr("jsonl"), format: "jsonl", columns: expr("columns"), className: "h-96" }),
        ].join("\n"),
    }),
    defineScenario({
      id: "syntax",
      name: "Syntax colouring",
      description: "A plain server log with no ANSI colour. `syntax` colours level words, times, URLs, numbers with units and ids.",
      controls: [control.boolean("syntax", "Syntax", true, { description: "Opt-in pattern colouring for plain logs.", propType: "boolean" })],
      render: (p) => (
        <div className={FRAME}>
          <LogViewer
            key={String(p.syntax)}
            text={SERVER_LOG}
            label="Server log"
            locale="en-US"
            defaultLayout="compact"
            syntax={p.syntax}
          />
        </div>
      ),
      code: (p) => jsx("LogViewer", { text: expr("serverLog"), syntax: p.syntax, className: "h-96" }),
    }),
    defineScenario({
      id: "embedded",
      name: "Embedded in a step card",
      description: "`height=\"content\"` with `maxHeight`, no toolbar: a CI step that grows with its output up to a limit.",
      controls: [],
      render: () => (
        <div className="w-full max-w-2xl rounded-lg border bg-card text-card-foreground">
          <div className="flex items-center justify-between px-3 py-2 text-sm">
            <span className="font-medium">Run pnpm test</span>
            <span className="text-muted-foreground">12.4s</span>
          </div>
          <div className="px-2 pb-2">
            <LogViewer
              text={STEP_LOG}
              label="Run pnpm test"
              locale="en-US"
              height="content"
              maxHeight="14rem"
              defaultLayout="compact"
            >
              <LogViewerContent />
            </LogViewer>
          </div>
        </div>
      ),
      code: () =>
        [
          jsx("LogViewer", { text: expr("stepOutput"), label: "Run pnpm test", height: "content", maxHeight: "14rem" }, [
            jsx("LogViewerContent", {}),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "streaming",
      name: "Streaming",
      description: "Pushes lines into a store. Nothing runs until you press Start stream. Scroll up to pause follow, press `f` to resume.",
      controls: [],
      render: () => <StreamingDemo />,
      code: () =>
        [
          `const store = useLogStore()`,
          ``,
          `// From a WebSocket, SSE handler or timer:`,
          `store.append(chunk)`,
          ``,
          jsx("LogViewer", { store: expr("store"), className: "h-80" }),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: KEYBOARD,
    aria: [
      "The log is one `role=\"grid\"` with an accessible name (`label`), `aria-rowcount` set to the number of lines in the view, and one tab stop. Each rendered row is `role=\"row\"` with `aria-rowindex` and a `gridcell`, so a screen reader says \"line 48,213 of 5,000,000\" although only about a hundred rows are in the DOM.",
      "The active line is tracked with `aria-activedescendant` on the grid, so focus never sits on a row that gets virtualized away. A row reads as \"Line 1919, error, build failed\", then its time and message: the line number, the level, and the problem kind when it says more than the level. Problems list options read \"Build failed, line 1,919: <text>\".",
      "One polite `role=\"status\"` region announces search results (\"4,381 matches\", \"No matches\"), jumps between problems (\"Error 3 of 12, line 48,213\") and loading progress. Streamed lines are not announced one by one; while follow is paused it says \"1,204 new lines\" at most every five seconds.",
      "The same region says what a level filter, \"Show only matching lines\" or a context change leaves (\"1,204 lines shown\", \"No lines match the filter\"; translate it with `filterStatusLabel`) and when follow pauses or resumes on a live log. A stream error goes to a separate `role=\"alert\"`, so it is read at once.",
      "The search input is named \"Search log\" and linked to its count with `aria-describedby`. An invalid regex sets `aria-invalid` and links the error text. Match case, whole word, regex and filter are buttons with `aria-pressed`. The current match has `aria-current=\"true\"`.",
      "With `columns`, the grid keeps `role=\"grid\"`: the header row has `columnheader` cells and each row has one `gridcell` per column. The left and right arrows move between cells and scroll the active one into view.",
      "`lineActions` buttons sit in a `gridcell` of a row with the active line's `aria-rowindex`. If that line scrolls away or is filtered out while a button has focus, focus returns to the log.",
      "The overview ruler is `aria-hidden`. The problems list is a real `listbox`, and every pointer action has a key.",
      "In a narrow default toolbar the \"More log tools\" button has `aria-haspopup=\"menu\"` and `aria-expanded`. Its menu has checkbox items for the levels (with counts) and for Compact rows and Follow new lines, radio items for Wrap lines, and a Keyboard shortcuts item (on touch screens also Copy selected lines, which the toolbar then hides). While a level is filtered out the button is named \"More log tools, levels filtered\" and shows a dot. Enter, Space or the arrow keys open it on the first item; Escape closes it and returns focus to the button, and so does closing the shortcuts dialog opened from it.",
    ],
    notes: [
      "WCAG 2.1.1 Keyboard and 2.1.4 Character Key Shortcuts: single-letter keys (`j`, `k`, `n`, `]`, `f`, `z`, …) only work while the log itself has focus, never in an input or with a modifier held. `keyboardShortcuts={false}` turns them off and `keymap` remaps them. The arrows, Page Up/Down, Home and End always work.",
      "Tab leaves the log: there is no focus trap. Escape in search closes it and returns focus to the log on the same line.",
      "WCAG 1.4.1 Use of Color: error and warning rows have an icon as well as a coloured bar, also when the level comes from `parseLine`, the current search match has an outline as well as a fill, and each problem kind has its own icon shape. ANSI colours map to tokens that reach 4.5:1 on the log background and on the error, warning, active and selected row tints in both themes. Text on an ANSI background takes the log background colour, which reaches 4.5:1 on every fill, so its own text colour is dropped; coloured dim text is not faded. `ansi=\"raw\"` keeps the exact colours and makes contrast your job.",
      "WCAG 1.4.11 Non-text Contrast: the active row has a bar beside the level bar and a selected row has one beside its text, both at least 3:1 and both shown when a row is active and selected. The active option in the problems list has the same bar.",
      "WCAG 1.4.4 Resize Text and 1.4.10 Reflow: row heights are in `rem` and recomputed when the font size changes. Under 480 px the viewer wraps by character and hides the time column, so nothing scrolls in two directions at 320 px. Users can still turn wrap off. Below 40rem of its width the default toolbar is one row (problems, search, copy and a \"More log tools\" menu for the level filter, wrap, density, follow and shortcuts), so a page of logs in cards does not repeat a four-row toolbar. Composed toolbars wrap their controls onto more rows.",
      "WCAG 1.4.12 Text Spacing: row heights and column widths follow letter and word spacing set in CSS, also when it changes later, so lines do not overlap and cells are not cut.",
      "WCAG 2.5.8 Target Size: toolbar and search controls are at least 24 by 24 px.",
      "WCAG 2.3.3 Animation from Interactions: with reduced motion all programmatic scrolling is instant.",
      "Forced colors (Windows High Contrast): matches use `Mark`, the active row and focus use `Highlight` or `CanvasText`, and ANSI colours give way to system colours.",
      "Copy (⌘C) puts plain text on the clipboard with ANSI codes removed. Line selection works across rows that are not rendered.",
    ],
  },
})
