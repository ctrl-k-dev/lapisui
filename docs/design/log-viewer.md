# LogViewer: design and implementation plan

Status: accepted, in implementation (one PR). Written 2026-12-17 against `@tanstack/react-virtual@3.15.3` / `@tanstack/virtual-core@3.22.1`. Numbers marked *measured* come from a Node benchmark of `virtual-core` (section 9). Numbers marked *verify* still need a browser check.

---

## 1. Goals

A log viewer for build output, server logs and agent traces that:

1. Stays fast at **millions of lines** (target: 5M lines / ~600 MB) with no long tasks while scrolling, and keeps up with **streamed** output.
2. Renders only visible rows with **TanStack Virtual**.
3. Has two layouts, **compact** and **inline**, and **line wrapping** that works in either, with exact row heights known before a row is rendered (section 3).
4. Has **search** that finds every match, not only the rendered rows, since the browser's ⌘F only sees what is in the DOM.
5. Marks **problems** worth jumping to — errors, warnings, exceptions, failed tests, failed builds — and lets people jump between them. Simple, not an IDE: no bookmarks, no annotations.
6. Is fully usable from the **keyboard**.
7. **Colours** ANSI escapes, log levels, search matches and app-defined patterns, within Lapis contrast rules.

Non-goals for v1: a full terminal emulator (cursor movement, `\r` progress-bar rewriting beyond the last segment), editing, log querying languages, server-side search.

### Assumption to confirm

"Compact/inline" is read here as two densities: **compact** (tight rows, short timestamps, no entry grouping) and **inline** (roomier rows, multi-line entries such as stack traces grouped in place). Wrapping is a separate setting that works in both (section 3.3). If "inline" meant "embedded in a page at its content height, not full-panel", that is covered by the `height="content"` mode in section 3.3 and the plan barely changes.

---

## 2. Architecture

The main thread does one job: render the ~60–120 visible rows and answer input. Everything that scales with log size runs in a **dedicated worker, the log engine**.

```
             ┌───────────────── worker: LogEngine ─────────────────┐
 stream ────▶│ ingest: split lines, index, sniff levels, columns   │
 (transfer)  │ chunks: Uint8Array ≤1 MiB + per-chunk index arrays  │
             │ search · filters → view index · marker rules        │
             │ word-wrap refinement (Pretext) · overview buckets   │
             └───────┬─────────────────────────────────▲───────────┘
   sealed chunks +   │ (copy, or shared memory           │ commands: query, filter,
   index arrays,     │  when crossOriginIsolated)        │ viewport range, width,
   view index, marks │                                   │ columns
             ┌───────▼─────────────── main thread ───────┴───────────┐
             │ LogMirror: read-only chunks + index, getLine(i)        │
             │ useVirtualizer (count = view size, scaled scrolling)   │
             │ Row: decode → ANSI → rules → matches → spans (LRU)     │
             │ overview: draws pre-bucketed marks                     │
             └────────────────────────────────────────────────────────┘
```

Layers:

| Layer | Module | Thread | Purpose |
| --- | --- | --- | --- |
| Engine | `lib/log-engine.ts` (pure core), `lib/log-engine.worker.ts` (worker shell) | worker | Ingestion, index, search, filters, markers, wrap refinement, overview buckets. |
| Mirror | `lib/log-mirror.ts`, `hooks/use-log-store.ts` | main | Read-only copy of chunks and index, so visible rows decode synchronously. Subscribes React with `useSyncExternalStore`. |
| Helpers | `lib/log-ansi.ts`, `lib/log-tokenize.ts`, `lib/log-scroll.ts`, `lib/log-wrap.ts`, `lib/log-search.ts` | either | Pure functions, unit-tested in jsdom, imported by whichever thread needs them. |
| UI | `components/log-viewer.tsx` | main | Compound component in the usual Lapis shape (`data-slot`, `cn`, Base UI). |

Files sit flat in `lib/`: `packages/react/vite.config.ts` only turns top-level files in `components/`, `lib/` and `hooks/` into entries.

### 2.1 What runs where

| Work | Thread | Why |
| --- | --- | --- |
| Splitting lines, building the index, level sniff, column counts | worker | Linear in log size; 600 MB is seconds of CPU. |
| Search, rule markers, "show only matches" and level filters | worker | Linear in log size, rerun on every keystroke. |
| Building the view index (`Int32Array`) | worker | Linear; transferred to main (zero-copy, the worker keeps no copy). |
| Word-wrap row counts beyond the viewport | worker | ≈ 12 µs per line with Pretext. |
| Overview ruler buckets (marks per pixel row) | worker | Linear in markers (can be 1M matches); main receives a few hundred bytes. |
| Building a download `Blob` from chunks | worker | Avoids touching 600 MB on main. |
| Decoding, tokenizing and rendering visible rows | main | Must be synchronous: an async round trip per row shows blank rows during fast scrolls. ~100 lines × a few µs, cached. |
| Word-wrap heights for lines near the viewport | main | Must be exact before those rows paint; ≤ 2,000 lines, sliced across frames. |
| Virtualizer, scrolling, keyboard, focus, clipboard | main | DOM and user-activation APIs only exist there. |

Main-thread budget: viewer work stays under ~4 ms per frame while scrolling and streaming, and no task over 50 ms ever (section 9 checks both).

**Data sharing.** When `crossOriginIsolated` is true, chunks and index arrays live in `SharedArrayBuffer`s: the engine writes, the mirror reads, nothing is copied. Otherwise each **sealed** chunk and its index arrays are copied to main once (structured clone, ~0.3 ms per MiB), and the growing tail chunk is re-sent at most once per frame. Sealed chunks never change, so the copies never go stale.

**Streams.** A `ReadableStream` source is transferred straight to the worker (`postMessage(stream, [stream])`), so network bytes never pass through main. Where transferable streams are unsupported (*verify* support in WebKit), main reads the stream and posts each `Uint8Array` with its buffer transferred.

**Fallback.** With no `Worker` (SSR, jsdom tests, a CSP that blocks workers), the same `log-engine.ts` core runs on main in 8 ms slices behind the same message interface. Slower, never wrong.

### 2.2 Why bytes, not strings

5M lines held as JS strings cost roughly 2× the UTF-8 size plus a header per string. Instead:

- Input is appended as `string | Uint8Array | ReadableStream<Uint8Array>`. Strings are encoded once with `TextEncoder`.
- Bytes go into 1 MiB chunks. A chunk is **sealed** (immutable) when full. Only the tail chunk grows.
- The engine scans for `\n` with `Uint8Array.indexOf(10)` and records each line start in the chunk's `Uint32Array`. A line that crosses a chunk boundary is copied whole into the next chunk, so every line lives in exactly one chunk.
- `getLine(i)` on the mirror binary-searches the chunk, then `TextDecoder.decode(subarray)`. Only visible rows are ever decoded.
- A 1-byte-per-line `levels` array is filled during the same scan by a cheap level sniff (section 6.1), so level filters and error markers never decode text.
- The same scan fills a `Uint32Array` of **display columns** per line (tabs expanded to 8, ANSI escapes skipped, a flag bit set if the line has any non-ASCII byte). Character wrapping (section 3.3) needs nothing else.

Memory: raw bytes + ~9 bytes per line in the engine, the same again in the mirror (zero extra with `SharedArrayBuffer`), plus ~8 bytes per line inside TanStack (*measured*, section 9).

### 2.3 Ingestion and streaming

- The engine indexes in 4 MiB slices and reports progress, so a 600 MB load shows "Loading… 41%" and is scrollable over what is already indexed. Main never blocks on it.
- The engine posts updates **at most once per animation frame**: new sealed chunks, the tail, new line count, new markers. The mirror applies them and bumps `version`.
- TanStack rebuilds its measurements from the first changed index on every `count` change. Appends are cheap per row but the rebuild is O(new rows) plus fixed overhead that grows with `count` (*measured*: 1k appended rows cost 3 ms at 100k lines, 10 ms at 1M, 33 ms at 5M). That is main-thread work the worker can't take over, so the view throttles `count` updates by size: every frame under 250k lines, every 100 ms under 1M, every 250 ms above. The engine keeps every line; only the virtualizer sees batches.
- **Retention:** `maxLines` / `maxBytes` evict whole sealed chunks from the head in both engine and mirror. `firstLineNumber` keeps line numbers and markers absolute. When rows leave the head while the user is not following, the scroll offset is reduced by the evicted height so the visible text does not move.

### 2.4 View index

What the virtualizer counts is the **view**, not the store:

- No filter: identity mapping, no array allocated.
- Level filter or "show only matches": the engine builds an `Int32Array` of store line indices and transfers it. Appends extend it incrementally. Optional context lines (`grep -C n`) are merged in as it is built.
- Collapsed sections (phase 6) remove ranges from the view the same way.

---

## 3. Layouts

### 3.1 Compact

- Visual row height from `--log-row-height` (20 px at 12 px JetBrains Mono).
- Timestamps render short (`HH:mm:ss.SSS`) in a fixed-width column, or hidden.
- No entry grouping. The default above 1M lines.

### 3.2 Inline

- Visual row height 22 px at 12 px, or 24 px at 14 px.
- Multi-line entries (stack traces, pretty JSON) group under their first line: continuation lines (indented, `at …`, `Caused by:`) get no line-number emphasis and share the parent's level colour.

Both layouts share the gutter (line number, problem mark), pinned with `position: sticky; left: 0`. Switching layout or wrap mode keeps the **active line** at the same viewport position (`scrollToIndex(active, { align: "start" })` after the switch, with the saved pixel offset re-applied).

### 3.3 Line wrapping

`wrap="off" | "char" | "word"`, in either layout. `z` cycles it.

The rule that makes wrapping cheap at scale: **a line's height is computed from its text, never measured from the DOM.** Every height is `visualRows × rowHeight`, so `estimateSize(i)` returns the exact size, `measureElement` is not used, nothing jumps when a row first renders, and scaled scrolling (3.5) stays exact with wrapping on.

**`off`.** One visual row per line. The content scrolls horizontally. Lines longer than `maxRenderedLineLength` (default 10,000 characters) render truncated with a "+2.4 MB" chip that expands the line in place (it becomes a wrapped row). This keeps one minified-JSON line from stalling layout.

**`char`** (terminal-style, the default when wrapping is on). CSS `white-space: break-spaces; line-break: anywhere` (`word-break: break-all` still keeps closing punctuation off the start of a row, which can add a row the arithmetic does not count), so a line breaks at whatever column hits the edge, like a terminal. In a monospace font the row count is arithmetic:

```
visualRows = max(1, ceil(displayColumns ÷ columnsPerRow))
columnsPerRow = floor(contentWidth ÷ advanceWidth)   // advance measured once per font
```

`displayColumns` comes from the index built at ingest (2.2), so this costs O(1) per line, needs no decoding and covers all 5M lines instantly. On resize only `columnsPerRow` changes. Lines flagged non-ASCII get their columns from a small East Asian Width table (CJK and emoji count 2), computed when the line is first decoded, and fall back to word mode's measuring if they contain anything that table can't size (combining marks, bidi text).

**`word`** (wraps at spaces and punctuation, nicer for prose-like logs). CSS `white-space: pre-wrap; overflow-wrap: break-word`. Here column arithmetic isn't enough, because where words break depends on the browser's line-breaking rules. The viewer uses **[Pretext](https://github.com/chenglou/pretext)** (`@chenglou/pretext`, MIT, v1.0.0): it reproduces the browser's line breaking from canvas text measurements, without DOM layout. `prepare(text, font, { whiteSpace: "pre-wrap" })` splits and measures once; `layout(prepared, maxWidth, lineHeight)` returns `{ lineCount, height }` with arithmetic only.

*Measured* in Node (stubbed monospace `measureText`, 20k log lines averaging 362 characters): `prepare` ≈ 12 µs per line, `layout` ≈ 1 µs per line, relayout at a new width ≈ 0.6 µs per line. That is too slow to prepare 5M lines up front (≈ 60 s), so:

- `estimateSize` starts with the `char` formula, which is a close lower bound for word wrapping.
- Lines in and near the viewport (±2,000 lines) are prepared and laid out right away on the main thread (≈ 25 ms at most, spread over frames), so whatever is on screen always has an exact height.
- A background pass in the log engine worker (Pretext runs in workers; call `setLocale(document.documentElement.lang)` there) prepares the rest in batches, nearest the viewport first, and posts back exact row counts as a `Uint16Array`. The virtualizer receives them in batches through `resizeItem`, with the visible line pinned so the content never shifts.
- Only row counts are kept for the whole log. `PreparedText` objects live in an LRU of ~20k lines, so a resize relayouts recent lines instantly and recomputes the rest in the background.
- Pretext is about **40 kB min+gzip** (*measured* with esbuild; most of it is line-breaking data). It is loaded with a dynamic `import()` the first time someone picks word wrap, and only in the worker for the background pass. Viewers that never use word wrap never download it.

**Rules that keep predicted heights correct** (all enforced in the component's CSS, and checked by a test that compares predicted and rendered heights for a fixture in each browser):

- Log text uses one named font (`JetBrains Mono`, never `system-ui` or `monospace`), with `font-variant-ligatures: none` and `tab-size: 8`.
- Wrapping waits for `document.fonts.load('12px "JetBrains Mono"')`. When fonts or zoom change, `clearCache()` runs, `advanceWidth` is re-measured and heights are recomputed.
- **Letter and word spacing count** (WCAG 1.4.12). The canvas ignores both, so `advanceWidth` adds the computed `letter-spacing`, and Pretext gets it as an option. Fixed column widths (`ch`) also add `word-spacing` per character. A hidden probe in the grid, watched by the grid's `ResizeObserver`, notices spacing that changes later. Word spacing makes columns uneven, so while it is not zero the rows on screen are read from the DOM, once per line and width. That is the one exception to "never measured"; without word spacing nothing is read.
- **Inline decorations never change width.** ANSI bold, search marks and highlight rules style colour, background, `box-shadow`, `outline` and font weight (JetBrains Mono keeps the same advance width in every weight) only: no padding, margin, border or font-size changes inside a line. (The mockup's padded highlight chips break this and must not ship.)
- `maxWidth` is the content width as a CSS number (viewport width minus gutter and timestamp columns), not a rounded `getBoundingClientRect` read-back.
- `\r` is resolved before measuring (2.2), since Pretext treats a lone `\r` as a break and browsers don't.
- Line numbers and the level bar align to the first visual row; continuation rows show an empty gutter.

### 3.4 Height

- `height="fill"` (default): fills its parent; the parent sets the size.
- `height="content"` with `maxHeight`: grows with content up to `maxHeight`, then scrolls. For a CI step shown inside a card.

### 3.5 Scaled scrolling (huge logs)

Browsers cap element height: about 33.5M px in Chromium and WebKit, about 17.9M px in Firefox (*verify*). At 20 px rows that is ~1.67M or ~0.89M lines. 5M lines need 100M px (*measured*: `getTotalSize()` = 100,020,000).

TanStack Virtual has no built-in fix, but its scroll plumbing is pluggable. `lib/log-scroll.ts` supplies:

- `observeElementOffset`: reports `realScrollTop × ratio` as the virtual offset.
- `scrollToFn`: writes `virtualOffset ÷ ratio` to `scrollTop`.
- The spacer is `min(totalSize, 15_000_000)` px; `ratio = (total − viewport) ÷ (spacer − viewport)`, which is 1 below the cap.
- Rows are positioned at `item.start − virtualOffset + realScrollTop`, so they sit in the real viewport.
- `onScroll`: tells the user's scrolling from the viewer's by position. An event that finds the element where the last write left it is the viewer's own, however late it arrives; anything else is the user's, and pauses follow or stops keeping a jump target centred.
- `flush`: handles a scroll before its event arrives. Follow and row height updates call it first, so they don't overwrite what the user just did or work from an old offset.

For keyboard, search and problem jumps, LogViewer aligns the target row in virtual coordinates and writes through the same scroll adapter. This keeps the browser’s physical scroll limit out of jump calculations and avoids overriding TanStack Virtual methods. Row height updates preserve the visible anchor once per batch. Only wheel and scrollbar drag get coarser (at 5M lines, 1 px of wheel ≈ 6.7 px of content, which still feels smooth). Because heights are computed, not measured (3.3), wrapping works under a ratio too; the only movement is word mode's background refinement, which is pinned to the visible line.

---

## 4. Search

The viewer owns search because most rows are not in the DOM.

### 4.1 Engine

- Runs in the log engine worker (2.1), over the chunks it already holds. Nothing extra is copied for search, and a scan never touches the main thread.
- Modes: literal (case-sensitive or not), whole word, regex (JS syntax, `u` flag). Literal case-sensitive search runs on bytes; the others decode a chunk to a string once and run the pattern over it, then map match offsets to lines with a binary search on `lineStarts`.
- Results stream back progressively as `Int32Array` runs of `[line, startCol, endCol]`, the first batch within ~50 ms so "1 of 2,000+" shows while the rest is found. Each query has a generation id; a new keystroke cancels the old scan.
- New lines are searched incrementally on each flush, so a live tail keeps its match count current.
- A cap (`maxMatches`, default 1,000,000) keeps memory bounded; the count reads "1,000,000+".
- Without a worker, the engine's main-thread fallback (2.1) runs the same `lib/log-search.ts` core in 8 ms slices.
- Shipping the worker: `new Worker(new URL("./log-engine.worker.js", import.meta.url), { type: "module" })`. The current build uses rolldown lib mode with `preserveModules`. **Spike first** (phase 1, step 1) to confirm the worker is emitted as a file and resolves in Vite and webpack consumers. Escape hatch: the `engine` prop (8.1) lets an app supply its own worker.

### 4.2 UI

- `LogViewerSearch` is a floating bar at the top right of the content (like an editor's find widget): `InputGroup` with the query, a count ("12 of 4,381", or "Searching… 43%"), previous/next buttons, and toggles for **Aa** (match case), **ab** (whole word), **.\*** (regex) and **Filter** (show only matching lines, with a context-lines stepper).
- Debounced 120 ms. An invalid regex shows the parser's message under the input and keeps the last good results.
- The current match scrolls into view with `align: "center"` (only if it is off screen) and becomes the active line.
- Matches are painted with the CSS Custom Highlight API; the current match is a real `<mark aria-current="true">` with a stronger fill and an outline (6.5).
- The count is announced through a polite `role="status"` region, throttled to once per second while a scan runs.

### 4.3 ⌘F

- ⌘F / Ctrl+F while **focus is inside the viewer** opens viewer search and `preventDefault`s.
- ⌘F again while the viewer's search input is focused **falls through** to the browser's own find. This is the escape hatch people already know from code hosts.
- `captureFind="page"` opts in to taking ⌘F anywhere on the page, for apps where the log is the whole screen. Off by default: hijacking a page-wide shortcut from a component is surprising.
- `/` also opens search (when focus is in the viewer and not in a text field).

---

## 5. Problems (points of interest)

The things people scan a log for: something failed. One marker model feeds the gutter, the overview ruler, the problems list and navigation.

```ts
type LogMarkerKind = "error" | "warning" | "exception" | "test-failed" | "build-failed" | "custom"
type LogMarker = { line: number; kind: LogMarkerKind; label: string }
```

**Built-in detectors** run in the engine at ingest, on bytes where possible, so they cost nothing per render. Each is one case-sensitive or anchored pattern, deliberately conservative to avoid noise:

| Kind | Label | Detects (examples) |
| --- | --- | --- |
| `build-failed` | "Build failed" | `BUILD FAILED`, `Build failed`, `error: build failed`, `Compilation failed`, `ERR_PNPM_…`, `npm ERR!`, `make: *** … Error`, `##[error]Process completed with exit code N` (N ≠ 0), `exited with code N` (N ≠ 0) |
| `test-failed` | "Test failed" | `FAIL ` at line start (Jest/Vitest), `✗`/`✕`/`×` before a test name, `--- FAIL:` (Go), `FAILED` (pytest), `not ok N` (TAP), `N failed` in a summary line |
| `exception` | "Exception" | `Traceback (most recent call last):`, `Exception in thread`, `panic:`, `Unhandled exception`, `Uncaught …Error`, a `SomethingError:` / `SomethingException:` line followed by an `at …` / `File "…"` frame |
| `error` | "Error" | lines sniffed as level `error`/`fatal` (6.1), GitHub Actions `::error::` |
| `warning` | "Warning" | lines sniffed as level `warn`, `::warning::` |

A line gets one marker, the most specific kind (`build-failed` > `test-failed` > `exception` > `error` > `warning`). Continuation frames of a stack trace don't get their own marker.

**App rules**, for project-specific events: `markers={[{ match: /Deploy (\S+) failed/, kind: "custom", label: "Deploy failed" }]}`. Plain data, evaluated in the engine alongside the built-ins. `detectors={false}` or `detectors={["error", "test-failed"]}` narrows the built-ins.

Search matches are shown in the ruler while search is open but aren't problems.

Markers are kept per kind as sorted `Int32Array`s, so "next problem after line N" is a binary search.

### 5.1 Overview ruler

`LogViewerOverview` is a 10 px canvas strip beside the scrollbar, like an editor's overview ruler:

- Draws markers bucketed to device pixels (O(markers) per redraw, redrawn at most once per frame, and only when markers, view or size change). Failures, exceptions and errors use `destructive`, warnings the warning colour, custom markers `primary`, search matches the highlight colour.
- A translucent band shows the viewport.
- Click or drag jumps to that position. It is `aria-hidden`: the same navigation is on the keyboard and in the toolbar, so the canvas adds nothing for screen readers.

### 5.2 Problems list

`LogViewerProblems` is a popover from the toolbar's "Problems" button ("3 problems"), listing each marker: kind icon, label, the line's text truncated, and line number, grouped by kind with counts ("Test failed 2", "Exception 1", "Warnings 340"). Selecting an entry jumps to the line and closes the popover. The list is virtualized, so 340 warnings cost the same as 3.

It's also the accessible version of the overview ruler: a real `listbox` that screen readers can browse, where the canvas is hidden from them.

### 5.3 Toolbar

`LogViewerToolbar` holds the level filter (a `ToggleGroup` with live counts: "Errors 12 · Warnings 340 · Info · Debug"), previous/next error buttons, the layout toggle, wrap, follow, copy, download and a shortcuts button. Each part is optional; apps compose what they need.

**Narrow containers.** The full default set needs about 770 px for one row. Wrapped, it took four rows (183 px) at 320 px in a card, once per log on the page. The default toolbar (no children) is a size container (`@container/log-toolbar`). Below 40rem of content width (the toolbar minus its padding, so about 41rem rendered) it keeps the problem count with previous and next, Search and Copy in one row and adds a "More log tools" menu button. The menu holds the level filter (checkbox items with counts; the last level left on can't be turned off), Wrap lines (radio items Off, Character, Word), Compact rows, Follow new lines and Keyboard shortcuts. At 40rem and up the menu button is hidden and the toolbar is unchanged.

- A size container adds nothing to its parents' width. The default composition has a zero-height sizer (up to 48rem, shrinkable) so a viewer in a flex row or `w-fit` parent doesn't collapse to the narrow toolbar. A composed `<LogViewerToolbar />` in such a parent needs a width from the app.
- Container queries, not width measurement. The server render is already right, and nothing shifts on hydration. The width is the toolbar's, not the viewport's, so a viewer in a narrow card or sidebar on a wide screen gets the narrow toolbar.
- Each control renders once and is hidden with `display: none`, so hidden controls leave the tab order and the accessibility tree. The menu renders its own items only while it is open.
- Below 40rem the buttons are 28 px (from 32 px), still above the 24 px minimum. Below 18rem the word "problems" goes and counts from 10,000 shorten ("25K"). The button's accessible name keeps the full text ("24,950 problems"). At 240 px of toolbar a count in the thousands still fits in one row.
- On coarse pointers Lapis grows icon buttons to 44 px (`globals.css`), so five of them and a count don't fit in a phone-width card. There the narrow toolbar also moves Copy into the menu, drops the word "problems" below 22rem and shortens counts from 1,000 ("2.5K"). Below 16rem the buttons settle for 40 px, and below 14.5rem the problems icon goes. If a count still doesn't fit, the problems button gives way (its label truncates) before the buttons after it, so the menu button is never pushed out of the row.
- When a level is filtered out the menu button shows a dot and its name becomes "More log tools, levels filtered", so the state isn't hidden behind the menu.
- The menu is built on Lapis `DropdownMenu` and loads on first open, preloaded on pointer or focus, like the problems popover (bundle check guards it). The button is a plain button in the main chunk, so the menu anchors to it and returns focus to it. Enter, Space and the arrow keys open the menu on its first item. Keyboard shortcuts opens the dialog after the menu has closed, so closing the dialog returns focus to the menu button.
- Composed toolbars (`<LogViewerToolbar>` with children) are not a container and keep their layout and wrapping. The container classes on `LogViewerProblems` and the level filter match only inside the default toolbar.

---

## 6. Colour highlighting

Each visible line goes through one pipeline, and the result is cached (LRU, ~4k entries, keyed by store line + a config version that changes when rules or theme change):

```
bytes ─decode─▶ text ─ANSI─▶ styled runs ─rules─▶ + tone runs ─▶ <span>s        (cached with the row)
                                    search matches ─▶ CSS Custom Highlight ranges (painted over, no re-render)
```

Search is kept out of the row cache on purpose: matches change on every keystroke and every "next match", and they shouldn't re-render rows (6.5).

### 6.1 Levels

`parseLine` (overridable) detects the level from common shapes: `ERROR`/`WARN`/`INFO`/`DEBUG`/`TRACE` tokens near the start, bracketed (`[error]`), logfmt (`level=warn`), JSON lines (`"level":"error"`), and GitHub Actions commands (`::error::`). It also pulls a leading ISO-8601 or epoch timestamp into the timestamp column.

Lowercase and capitalised words count only where they're used as a level: `error:` or `Warning:` at the start of the message (after any timestamp), and right after a compiler-style location, as in `coalesce.go:286: warning: …` (Helm), `src/a.c:3:5: error: …` and `a.c:1:10: fatal error: …` (gcc, clang). The location is a file token with a path separator or an extension, then `:line:` or `:line:col:`, at the start of the message or after other prefixes (`10:11:12`, `[tag]`). So `localhost:8080: warning:` and `step:3` aren't locations, and prose such as "see the warning: below" or `foo.go:12: this is not a warning` stays unflagged. A bare `Makefile:12: warning:` isn't matched either (no extension or path). The check is a byte scan of the first token, with no allocation.

The level shows as a 3 px gutter bar and, for errors and warnings, a faint row tint. Colour is never the only signal: the gutter bar has an accessible name on the row, and error and warning rows carry an icon. The icon is the marker's (section 5); a row with a level but no marker (a `parseLine` level, or detectors turned off) shows the level's icon instead. Continuation lines share the bar and tint but not the icon.

### 6.2 ANSI

- Parses SGR sequences: bold, dim, italic, underline, inverse, the 16 basic colours, 256-colour and truecolor. Other escape sequences are stripped. A `\r` keeps only the text after the last one, which handles most progress bars.
- `ansi="theme"` (default) maps the 16 basic colours to **new tokens** `--log-ansi-{black…white}` and their bright forms. They are added to `@ctrl-k/lapis-tokens` with the same contrast tests as the chart and tone colours (4.5:1 as text on the log background, both themes). 256-colour and truecolor values snap to the nearest of those 16, so contrast holds. The tokens also hold 4.5:1 on each row tint (10.5). On an ANSI background or in inverse, the text is always `--log-background`: a token that reaches 4.5:1 on it as text reaches it as a fill, and arbitrary pairs (red on black) do not. Dim turns default text to `--log-muted` and leaves coloured text at full strength, since the tokens have no contrast to spare for an opacity.
- `ansi="raw"` uses the exact colours and fades dim text (for apps that own their theme and its contrast). `ansi="strip"` removes styling.
- State resets at each line. Carrying state across lines would force a sequential scan from the top to render any row, which defeats virtualization. This is a documented limitation; nearly all tools reset per line in practice.

### 6.3 Rules

```tsx
<LogViewer highlights={[
  { match: /\b\d{3}\b(?= ms)/, tone: 3 },          // latencies
  { match: "deploy-7f3a", tone: 1 },               // a release id
  { match: /\b(?:GET|POST|PUT|DELETE)\b/, className: "font-semibold" },
]} />
```

- Colours come from the existing categorical **tones** (`data-tone` 1–5), mixed with 15% `--log-foreground` (`text-log-tone`) so they meet text contrast on row tints in both themes. No raw colours through `className` (the Lapis lint rule applies).
- Rules run only on visible lines, inside the tokenizer, so cost does not grow with log size.
- Overlaps resolve by priority: search match over rule over ANSI.

### 6.4 Which parser: measured

There is no published speed comparison of the JS ANSI libraries, so I measured them (Node, 200k realistic log lines, warm, per line):

| Parser | Output | Size (min+gz) | 30% of lines coloured | 100% coloured |
| --- | --- | --- | --- | --- |
| **Own tokenizer** (prototype of `lib/log-ansi.ts`) | token runs with numeric colour codes | ~0.6 kB (est.) | **0.15 µs** | **0.26 µs** |
| `fancy-ansi` 0.3.0 | HTML string | 3.6 kB | 0.40 µs | 0.62 µs |
| `anser` 2.4.0 (`ansiToJson`) | token objects | 2.8 kB | 0.48 µs | 1.20 µs |
| `ansi-sequence-parser` 1.1.3 (from Shiki) | token objects | 1.4 kB | 0.50 µs | 1.04 µs |
| `ansi_up` 6.0.6 | HTML string | 2.9 kB | 0.93 µs | 2.54 µs |
| Prism `log` grammar | syntax tokens (no ANSI) | 7.5 kB + grammar | 6.3 µs | — |
| Shiki `log` grammar (JS regex engine) | syntax tokens (no ANSI) | 40 kB core + grammar + theme | 11.3 µs | — |

Decision: **write our own** (`lib/log-ansi.ts`, ~150 lines, fuzz-tested against `anser` output):

- It's 2.5–10× faster than the libraries, mainly from a fast path: `indexOf("\x1b")` returns the whole line as one run when there's no escape, which is most lines.
- Speed matters less for rendering than it looks. ~100 visible lines × even 2.5 µs is 0.25 ms per frame, and rows are cached. It matters at **ingest**: the engine strips escapes from every line to count display columns for wrapping (2.2), so 5M lines × 0.15 µs ≈ 0.75 s in the worker, against 2.5–6 s with the libraries.
- The output fits: numeric colour codes map straight to `--log-ansi-*` classes and merge with rule runs. The two HTML-string libraries would need `dangerouslySetInnerHTML` and can't be merged with rules or themed with tokens.
- It's the smallest option.

Syntax-highlighting grammars (Shiki, Prism) are 40–75× slower per line, much bigger, and don't parse ANSI. The level sniff (6.1) and highlight rules (6.3) cover what a log grammar would add (timestamps, levels, URLs, numbers). Ruled out.

### 6.5 How highlights are painted

Parsing is cheap; **DOM work is the real cost** of highlighting, so the design limits it:

- **ANSI and rule runs → `<span>`s**, built once per row and cached with it. Adjacent runs with identical style merge, so a plain line is one text node and a typical coloured line is 3–6 spans.
- **Search matches → the CSS Custom Highlight API** (`CSS.highlights`, `::highlight(log-match)`), Baseline since Firefox 140 (June 2025). For the ~100 visible rows the viewer creates `Range`s over the existing text nodes and registers them in one `Highlight`. Typing a query or pressing "next" re-registers ranges only; no row re-renders and no layout runs. Registration cost grows with the number of ranges (a WebKit bug report says so), and visible-only ranges keep that small.
- `::highlight()` can only set colour, background, text decoration and text shadow. That suits the "decorations never change width" rule (3.3), but there's no outline and no element to put `aria-current` on. So the **current match alone is a real `<mark aria-current="true">`** with background plus outline, and every other match is a highlight range.
- Without `CSS.highlights` (older browsers), matches fall back to `<mark>` spans inside the row, at the cost of re-rendering affected rows.
- Forced colours: `::highlight(log-match)` uses `Mark`/`MarkText` system colours (10.5).
- To check in the browser during phase 2 (*verify*): frame time while typing a query that matches every visible row, Highlight API against `<mark>` spans, in all three engines.

### 6.6 Pattern colouring (opt-in `syntax`)

`syntax` turns on colouring of common log patterns, for plain logs that have no ANSI colour of their own:

| Pattern | Colour |
| --- | --- |
| Level words: `ERROR`, `ERR`, `FATAL`, `CRITICAL`, `FAIL`, `FAILED`, `panic` | `destructive`, bold |
| `WARN`, `WARNING`, `DEPRECATED` | warning colour, bold |
| `INFO`, `NOTICE`, `DEBUG`, `TRACE`, `VERBOSE` | muted |
| `error:`, `Warning:`, `info:` where the level sniff reads them (6.1): at the start of the message or after a `file.go:12:` location | as the uppercase word |
| `PASS`, `OK`, `✓`, `SUCCESS` | success colour |
| ISO-8601 / `HH:mm:ss` timestamps | muted |
| URLs, file paths with `:line:col` | `--log-ansi-cyan`, underlined |
| Quoted strings | tone 4 |
| Numbers with units (`143 ms`, `2.4 MB`, `30s`) | tone 3 |
| UUIDs, long hex hashes, IPs | tone 1 |
| `key=` in logfmt, `"key":` in JSON | muted |
| HTTP methods and status codes (4xx/5xx in `destructive`) | bold / status colour |

It's the same job as Prism's `log` grammar, built into `lib/log-syntax.ts` as one combined, sticky (`y`-flag) regex pass per visible line instead of a grammar engine. Prism measured 6.3 µs per line (6.4). The built-in pass should be about 1 µs (verify in tests), adds about 1 kB instead of 7.5 kB, and uses Lapis tokens. It runs only on visible rows, its runs are cached with the row, and ANSI colour and highlight rules win over it where they overlap. It's off by default because logs that already carry ANSI colour would get double colouring.

### 6.7 JSON lines as a grid

For JSON-lines logs, `columns` turns each line into a row of cells:

```tsx
<LogViewer
  text={jsonl}
  format="jsonl"
  columns={[
    { path: "ts", header: "Time", format: "time", width: "12ch" },
    { path: "level", header: "Level", width: "7ch" },
    { path: "req.method", header: "Method", width: "7ch" },
    { path: "req.path", header: "Path", width: "28ch" },
    { path: "status", header: "Status", width: "6ch", align: "end" },
    { path: "msg", header: "Message" },            // last column takes the rest
  ]}
/>
```

- `path` is a dotted path with array indexes (`user.id`, `items[0].sku`). A missing value renders as an empty cell.
- `format`: `"text"` (default), `"time"`, `"number"`, `"json"` (compact JSON for objects).
- Widths are fixed (`ch` or `px`), so row heights stay computable. The last column without a width fills the rest, and only it wraps when wrapping is on.
- The header row is sticky. The grid keeps `role="grid"`: the header row has `role="row"` with `columnheader` cells, and each row has one `gridcell` per column. Arrow keys still move by row. ←/→ move between cells only when `columns` is set, and scroll the active cell into view, clear of the sticky gutter. The offset comes from the column widths, so no cell is measured. Rows are as wide as their columns (`w-max`), so the gutter stays pinned while scrolling sideways.
- Parsing happens on the main thread for visible rows only (`JSON.parse` of one line, cached with the row). The engine (in the worker) parses only what filtering, the level sniff and search need. Lines that aren't valid JSON render as plain text spanning all columns.
- `columns` also works with `format="logfmt"` (paths are key names).
- Search runs over the raw line text, so it finds values in any field, not just the visible columns.

---

## 7. Keyboard and focus

The scroll container is one tab stop. It uses `role="grid"` with `aria-rowcount` set to the view size, each rendered row is `role="row"` with `aria-rowindex`, and the active row is tracked with `aria-activedescendant`, so focus never moves onto a row that can be virtualized away.

| Keys | Action |
| --- | --- |
| ↑ ↓ / `j` `k` | Previous / next line |
| PgUp PgDn / Space ⇧Space | Page up / down |
| Home End / `g g` `G` | First / last line |
| ⌘F / Ctrl+F, `/` | Open search (section 4.3) |
| Enter, ⇧Enter (in search) / `n` `N` | Next / previous match |
| Esc | Close search, else clear selection |
| `]` `[` | Next / previous problem (failure, exception or error) |
| `w` `W` | Next / previous warning |
| `f` | Toggle follow (tail) |
| `c` | Toggle compact / inline |
| `z` | Cycle wrap: off → char → word |
| ⇧↑ ⇧↓, ⇧-click | Extend line selection |
| ⌘C / Ctrl+C | Copy selected lines (from the store, so it works across virtualized rows) |
| ⌘A / Ctrl+A | Select all lines in the view |
| `?` | Shortcuts dialog |

- Single-letter keys only fire when focus is on the grid itself, never in an input, and never with ⌘/Ctrl/Alt held, which satisfies WCAG 2.1.4 (character key shortcuts). `keyboardShortcuts={false}` turns them off; `keymap` overrides or adds bindings.
- The shortcuts dialog lists the active keymap with `Kbd`, generated from the same table, so docs and behaviour can't drift.
- Native text selection still works inside visible rows. Line selection (gutter clicks, ⇧ keys) is the reliable way to copy large ranges.

### 7.1 Follow mode

- On by default for streamed sources. While the bottom is in view, new lines keep it in view (TanStack 3.22 has `anchorTo: "end"` and `followOnAppend`; use them if they behave with scaled scrolling, else drive `scrollToIndex(last)` per flush).
- Scrolling up pauses follow. A "↓ 1,204 new lines" pill appears; clicking it or pressing `f`/End resumes.
- New lines are **not** announced row by row (a `role="log"` live region on a fast stream floods screen readers). The status region announces "1,204 new lines" at most every 5 seconds while follow is paused. On a live log it also announces every follow change ("Follow paused", "Following new lines"), whatever caused it.

---

## 8. API sketch

Simple case:

```tsx
import { LogViewer } from "@ctrl-k/lapis"

<LogViewer text={buildOutput} className="h-96" />
```

Streaming, composed:

```tsx
import {
  LogViewer, LogViewerToolbar, LogViewerLevelFilter, LogViewerSearch,
  LogViewerContent, LogViewerOverview, LogViewerStatus, useLogStore,
} from "@ctrl-k/lapis"

function DeployLog({ stream }: { stream: ReadableStream<Uint8Array> }) {
  const store = useLogStore({ source: stream, maxLines: 2_000_000 })
  return (
    <LogViewer store={store} layout="compact" highlights={rules} markers={markerRules}>
      <LogViewerToolbar>
        <LogViewerLevelFilter />
      </LogViewerToolbar>
      <div className="relative flex min-h-0 flex-1">
        <LogViewerContent />
        <LogViewerOverview />
        <LogViewerSearch />
      </div>
      <LogViewerStatus />
    </LogViewer>
  )
}
```

`LogViewer` with no children renders the default composition (toolbar, content, overview, search, status), so the one-liner above is the full viewer.

Imperative handle (`ref`): `scrollToLine(n, align?)`, `search(query, options)`, `nextMarker(kind?)`, `getSelection()`, `copySelection()`.

Key props on `LogViewer`:

| Prop | Type | Default |
| --- | --- | --- |
| `store` / `text` / `lines` | `LogStore` / `string` / `string[]` | — |
| `layout`, `defaultLayout`, `onLayoutChange` | `"compact" \| "inline"` | `"inline"` (≤1M lines), `"compact"` above |
| `wrap`, `defaultWrap`, `onWrapChange` | `"off" \| "char" \| "word"` | `"off"` |
| `height`, `maxHeight` | `"fill" \| "content"`, CSS length | `"fill"` |
| `showLineNumbers`, `showTimestamps` | `boolean` | `true`, auto |
| `follow`, `onFollowChange` | `boolean` | `true` for streams |
| `highlights` | `HighlightRule[]` | `[]` |
| `markers`, `markerLines` | `MarkerRule[]`, `LogMarker[]` | `[]` |
| `detectors` | `boolean \| LogMarkerKind[]` | `true` |
| `syntax` | `boolean` | `false` |
| `columns` | `LogColumn[]` (JSON grid, 6.7) | — |
| `activeLine`, `defaultActiveLine`, `onActiveLineChange` | `number` | — |
| `ansi` | `"theme" \| "raw" \| "strip"` | `"theme"` |
| `parseLine` | `(text) => { level?, timestamp?, message? }` | built-in |
| `captureFind` | `"viewer" \| "page" \| false` | `"viewer"` |
| `keyboardShortcuts`, `keymap` | `boolean`, `Partial<Keymap>` | `true` |
| `maxRenderedLineLength` | `number` | `10_000` |
| `format`, `fields`, `levelPattern` | `"auto" \| "text" \| "jsonl" \| "logfmt"`, field map, `RegExp` | `"auto"` |
| `engine` | `() => Worker` | shipped worker |
| `lineActions`, `renderGutter` | render props | — |
| `onError` | `(error) => void` | — |
| `filterStatusLabel` | `(shown, contextLines?) => string` | "1,204 lines shown" |

### 8.1 Developer experience

The aim: the one-liner is right for most apps, and every step beyond it is a prop, not a rewrite.

**Inputs that match where logs come from.** `text` and `lines` for data already in memory. For everything else, `useLogStore({ source })`, where `source` is a `ReadableStream`, `Response` (`fetch(url)`), `Blob`/`File` (drag-and-drop) or an async iterable. Push sources (WebSocket, SSE) call `store.append(chunk)`. Docs recipes cover each: CI step log, live tail over SSE, file drop, paginated history (`store.prepend`).

**Structured logs without code.** `format="auto" | "text" | "jsonl" | "logfmt"`. `auto` sniffs the first lines. For JSON lines, `fields={{ level: "severity", timestamp: "ts", message: "msg" }}` maps field names; the row shows the message and the other fields render as dim `key=value` pairs.

**Config that can cross into the worker.** Highlight rules, marker rules, `format` and `fields` are plain data (strings, `RegExp`), so they're sent to the engine as is. Rules are compared by value, so inline arrays (`highlights={[...]}`) don't restart work on every render, and no `useMemo` is needed. Functions can't cross a worker boundary, so:
- `parseLine` (a function) still works, but runs on the main thread for visible rows only (timestamp, message). Level detection for filters and markers then uses `levelPattern` (a `RegExp`) or the built-in sniff. TypeScript docs and a dev warning say so.
- For full custom parsing over the whole log, the `engine` prop takes a worker factory: `engine={() => new Worker(new URL("./log-worker.ts", import.meta.url), { type: "module" })}`, where that file calls `createLogEngine({ parseLine })` from `@ctrl-k/lapis/log-engine`. The same prop is the escape hatch if an app's bundler can't load the shipped worker.

**Types that steer.**
- Exactly one of `text`, `lines`, `store` (a union type; passing two is a type error).
- Controlled and uncontrolled pairs follow the Lapis pattern everywhere: `wrap`/`defaultWrap`/`onWrapChange`, same for `layout`, `follow`, `activeLine`.
- `keymap` keys are a string union of action names (`"nextProblem" | "toggleFollow" | ...`), so typos fail to compile.
- `LogViewerHandle` types the ref.
- Line numbers in every API are the absolute, 1-based numbers people see, never internal indices.

**Customizing without forking.**
- Every part has a `data-slot` and every row has `data-line`, `data-level`, `data-active`, so apps style with Tailwind and tests query with `[data-line="1204"]`.
- `lineActions={(line) => <MessageActions … />}` renders a hover/focus toolbar for the active row only ("Copy link", "Open trace"). The buttons sit in their own `row`/`gridcell` with the active row's index. When the row leaves the DOM while a button has focus, focus goes to the grid.
- `renderGutter` adds a column (a status icon, a step number) with a declared fixed width, so wrap maths stays exact.
- Theming through the `--log-*` tokens; no colours in `className` (the lint rule applies).

**Dev-mode warnings** (stripped from production builds):
- The viewport has zero height (the most common "it renders nothing" mistake), with the fix: give the parent a height or use `height="content"`.
- The worker failed to load, with the likely cause (CSP `worker-src`, bundler) and a link to the `engine` prop.
- A visible row's rendered height differs from its predicted height, naming the line and the CSS that likely caused it (padding or font changes inside a line, section 3.3).
- `text` is a new multi-megabyte string on each render; suggests `useLogStore`.
- `parseLine` was passed without `levelPattern` while level filters are shown.

**Testing.** In jsdom the main-thread fallback runs automatically. `await logViewerIdle(store)` (from `@ctrl-k/lapis/log-viewer/testing`) resolves when indexing, search and filters have settled, so tests are deterministic without timers. The virtualizer renders a fixed window in jsdom (`initialRect`), so row queries work.

**SSR.** The server renders the first `initialLines` (default 100) as plain rows with no worker; the client hydrates them and then starts the engine, so there's no layout shift and no flash of empty content.

**Errors are visible.** Stream errors, worker crashes and invalid regexes go to `onError` and show in the status bar (and, for the regex, under the search input), never just the console.

---

## 9. Performance budget

| Scenario | Target | How it's checked |
| --- | --- | --- |
| Rendered rows | viewport + overscan (≤ ~120 DOM rows) at any size | unit test on `getVirtualItems()` length |
| Scroll 5M lines, compact | 60 fps, no long task > 50 ms | Playwright + `PerformanceObserver("longtask")` |
| Load 1M lines (~120 MB) | indexed ≤ 1.5 s, no task > 50 ms | same |
| Stream 10k lines/s for 60 s | no long task > 50 ms, follow stays pinned | same, synthetic stream |
| Literal search, 1M lines | first match ≤ 100 ms, full ≤ 500 ms | worker timing in e2e |
| Memory, 1M lines | ≤ 2.2× raw bytes + 20 MB | `performance.measureUserAgentSpecificMemory` where available, else heap snapshot by hand |
| Wrap, resize at 5M lines (`char`) | new heights in one frame (≤ 16 ms) | unit test on `log-wrap.ts` |
| Wrap, predicted vs rendered height | identical for the wrap fixture (ASCII, tabs, CJK, emoji, long URLs) | Playwright, chromium + firefox + webkit |
| Bundle | ≤ ~14 kB min+gzip without the worker (TanStack ~5 kB + viewer); Pretext (~40 kB) only in a lazy chunk | `scripts/bundle-check.mjs` budget, plus a `forbidden` check that the main entry never pulls in `@chenglou/pretext` |

*Measured* in Node with `virtual-core@3.22.1`, fixed 20 px rows:

| count | first build | heap | +1k rows | total size |
| --- | --- | --- | --- | --- |
| 100k | 5 ms | ~1 MB | 2.8 ms | 2.0M px |
| 1M | 10 ms | ~8 MB | 9.8 ms | 20M px |
| 5M | 34 ms | ~40 MB | 33 ms | 100M px |

Takeaways: TanStack's per-row memory is fine. Its O(n) work on each `count` change is why `count` updates are throttled (2.3), and the total sizes are why scaled scrolling (3.5) is required.

Other rules:

- Rows are `React.memo` components keyed by store line. Active, selected and match state reach them as primitive props so one change re-renders one or two rows, not all of them.
- `content-visibility` is not used on rows: the virtualizer already removes off-screen rows.
- The viewport has `contain: strict` and rows use `transform: translateY()`.

---

## 10. Accessibility

Target: WCAG 2.2 AA, checked with axe in CI and a manual screen reader pass per release.

### 10.1 Structure and reading

- The content is `role="grid"` with `aria-rowcount` set to the view size and an accessible name ("Deploy log"). Each rendered row is `role="row"` with `aria-rowindex` and one `role="gridcell"`. Screen readers report "line 48,213 of 5,000,000" even though only ~100 rows exist in the DOM.
- **Why a grid.** Browse-mode reading (a screen reader's virtual cursor) can only reach rendered rows, so a virtualized list can't be read top to bottom that way. A grid puts screen readers in focus mode, where the arrow keys go to the viewer, it scrolls, and the next line is rendered before it's announced.
- The active line is tracked with `aria-activedescendant` on the grid, so focus never sits on a row that gets virtualized away.
- Each row's accessible text is "line number, level, timestamp, message" ("1,204,332, Error, 14:02:34, Health check failed…"). The level is spoken as a word even when it's drawn as a bar. ANSI styling and highlights are not announced; search matches are ("match 3 of 4,381").
- A wrapped line is still one row and is read as one line.
- Lines are plain text to assistive tech. Copy (⌘C) puts plain text on the clipboard with ANSI codes removed.

### 10.2 Keyboard and focus

- One tab stop for the grid; Tab moves on to the next control (no trap). Esc in search closes it and returns focus to the grid on the same line.
- Every pointer action has a key: overview ruler and problems list → `]`/`[`/`w`, "new lines" pill → `f`/End, line-number click → ⇧↑/⇧↓.
- Single-letter shortcuts only work while the grid has focus, which meets WCAG 2.1.4. `keyboardShortcuts={false}` and `keymap` let users and apps turn them off or remap them.
- The focus indicator is a 2 px ring on the grid plus a 2 px bar on the active row; both meet 3:1 (WCAG 2.4.11 / 1.4.11). The bar is drawn inside the gutter, right of the level bar, because the sticky gutter is opaque and covers anything the row paints there. Selected rows have their own 2 px bar at the text side of the gutter, so an active selected row shows both.

### 10.3 Announcements

One polite `role="status"` region, shared and throttled, so it never floods, plus an empty `role="alert"` for errors:

- Search: "4,381 matches" when a scan finishes, "No matches", or the regex error. While a long scan runs, at most once per second.
- Navigation: "Error 3 of 12, line 48,213" when jumping between problems ("Test failed 1 of 2, line 9,031").
- Streaming: no per-line announcements (no `role="log"`). With follow paused: "1,204 new lines", at most every 5 seconds. `announceNewLines={false}` silences it.
- Filters: "1,204 lines shown" or "No lines match the filter" after the user changes a level, "show only matches" or its context ("14 lines shown, 2 context lines"). Said once, when the engine has rebuilt the view; lines that stream in later do not repeat it. `filterStatusLabel` translates it.
- Follow: "Follow paused" and "Following new lines" on a live log.
- Errors: a stream or worker error, in the `role="alert"` region. An invalid regex stays with search.
- Loading: "Loading 41%" every 10%, then "Loaded 5,000,000 lines".

### 10.4 Search controls

- The input has an accessible name ("Search log") and `aria-describedby` for the count. An invalid regex sets `aria-invalid` and links the error text.
- Toggles (Match case, Whole word, Regex, Filter) are buttons with full names and `aria-pressed`, not just "Aa" and ".*" glyphs. Tooltips show the shortcut.
- The current match has `aria-current="true"`.

### 10.5 Vision

- Contrast: log text, ANSI tokens and highlight tones meet 4.5:1 on the log background in both themes (tokens contrast tests). Gutter level bars meet 3:1 as graphics.
- Row tints (error, warning, active, selected) never stack: selected wins over active, active over the level. Each stays faint enough for every text colour to reach 4.5:1, so the tint supports the bars and icons and does not replace them.
- Colour is never the only signal: levels are words in the text, the current match has an outline as well as a fill, each problem kind has its own icon shape.
- **Forced colours** (Windows High Contrast): matches use the system `Mark`/`Highlight` colours, level bars and focus use `CanvasText`/`Highlight`, and ANSI colours give way to system colours.
- **Text zoom to 200%**: row height is in `rem`, so heights are recomputed when the font size changes (3.3).
- **Reflow** (1.4.10): below 480 px wide the viewer turns `char` wrap on by default and hides the timestamp column, so nothing scrolls in two directions at 320 px. Users can still turn wrap off. Below 40rem the default toolbar keeps problems, search and copy in one row and moves the other controls into the "More log tools" menu (5.3). Composed toolbars wrap onto more rows.

### 10.6 Motion and pointer

- `prefers-reduced-motion`: all programmatic scrolling is instant.
- Toolbar and search controls are at least 24×24 px (WCAG 2.5.8).

### 10.7 Testing

- The docs registry scenario puts LogViewer into the existing e2e axe and contrast suites in both themes.
- Unit tests check `aria-rowcount`, `aria-rowindex`, `aria-activedescendant` and the status messages.
- Manual checklist each release: VoiceOver + Safari, NVDA + Firefox, NVDA + Chrome. Read a line, move through lines, jump to an error, search, and follow a stream.

---

## 11. Implementation plan

The feature ships as **one PR**. The phases below are the order of work inside it, one or more commits each, so the PR can be reviewed commit by commit. Phase 6 is out of scope for that PR.

Every phase ends with its tests passing, so the branch is always in a working state even though nothing merges until the end.

### Phase 1: engine and mirror (no UI)
- Step 1 spike: worker emission in the rolldown lib build and resolution in a Vite and a webpack consumer, plus a lazy chunk for Pretext. Decide between the shipped worker file and an inlined Blob worker (which needs `worker-src blob:` in CSP; document it in the theming guide's CSP section either way).
- Add `@tanstack/react-virtual` to `packages/react` (exact `3.15.x`).
- `lib/log-engine.ts` (pure core: chunked bytes, line index, level sniff, column counts, retention, view index) and `lib/log-engine.worker.ts` (message shell), with the main-thread sliced fallback behind the same interface.
- `lib/log-mirror.ts` (read-only chunks + index, `getLine`, `SharedArrayBuffer` when isolated, else copies of sealed chunks) and `hooks/use-log-store.ts` (`source`: stream, `Response`, `Blob`, async iterable; `append`, `prepend`, `subscribe`/`version`).
- `lib/log-ansi.ts` (own SGR tokenizer with the no-escape fast path, fuzz-tested against `anser`), `lib/log-parse.ts` (levels, timestamps), `lib/log-tokenize.ts` (pipeline + LRU).
- `lib/log-wrap.ts`: display-column counting at ingest, East Asian Width table, `char` row arithmetic. Pure functions, unit-tested.
- Tokens: `--log-ansi-*` (16 + bright), `--log-background`, `--log-highlight`, `--log-highlight-current`, contrast tests in `packages/tokens/test`.
- Unit tests: line splitting across chunk boundaries, CRLF, `\r` handling, UTF-8 split across chunks, eviction keeps absolute numbers, ANSI fixtures, engine/mirror stay in sync with and without shared memory.
- `logViewerIdle(store)` test helper, so later phases' tests are deterministic.

### Phase 2: viewer core
- `components/log-viewer.tsx`: root/context, `LogViewerContent`, gutter, compact and inline layouts, `height` modes, long-line truncation.
- Wrapping: `off` and `char`, with computed heights and the predicted-vs-rendered height test.
- Word wrap: lazy-loaded Pretext for lines near the viewport on main, background refinement in the engine worker.
- `lib/log-scroll.ts`: scaled scrolling, with tests that drive `scrollToIndex` past the cap.
- Follow mode, active line, line selection and copy, grid semantics and the status region (10.1–10.3).
- `format`/`fields` for JSON lines and logfmt, the JSON grid (`columns`, 6.7), opt-in pattern colouring (`syntax`, `lib/log-syntax.ts`, 6.6), SSR first rows, dev warnings (zero height, worker failed, height mismatch).
- Docs registry entry (`apps/docs/src/registry/components/log-viewer.tsx`) with scenarios: default, compact, streaming, inline height. A seeded fixture generator in docs produces 10k/1M/5M lines on demand (never committed).
- Bundle budget case in `scripts/bundle-check.mjs`.

### Phase 3: search
- `lib/log-search.ts` core, wired into the engine (worker and fallback).
- `LogViewerSearch` UI, ⌘F / `/` handling, match painting with the Custom Highlight API and `<mark>` fallback, filter mode with context lines, incremental search on append.

### Phase 4: points of interest
- Marker model and sources (built-in detectors, app rules, search matches).
- `LogViewerOverview` canvas, `LogViewerProblems` popover, `LogViewerToolbar`, `LogViewerLevelFilter`, marker navigation.

### Phase 5: keyboard, polish, perf gates
- Full keymap, `keymap` override, shortcuts dialog.
- `engine` prop with `createLogEngine` for custom parsing, `lineActions`, `renderGutter`.
- Forced-colours and reflow behaviour (10.5); manual screen reader pass (10.7).
- Docs recipes: CI step log, live tail over SSE, file drop, custom engine.
- Playwright perf spec (section 9) on the generated fixtures in chromium and firefox (Firefox for the lower height cap). Visual scenarios in both themes.
- Regenerate the MCP index; add usage rules ("don't wrap LogViewer in ScrollArea", "use tones for highlight colours").

### Phase 6 (later): structure
- Collapsible sections (`::group::`/`::endgroup::`, or app-defined start/end rules) feeding the view index.
- JSON-line rows that expand to a formatted tree inline.
- Permalinks (`#L120-L140`) and "copy link to line".

---

## 12. Risks and open questions

1. **Worker packaging** in a `preserveModules` library build (phase 1 spike). Everything heavy depends on the worker now, so this is the first thing to prove. The main-thread fallback exists, so a failure costs speed, not correctness.
2. **Word-wrap accuracy**: Pretext matches browser line breaking only if the CSS rules in 3.3 hold, and its docs list gaps (no kerning, `word-spacing`, `hyphens`, `text-wrap: pretty`, bidi reordering). The cross-browser height test is the gate; if a browser disagrees, that browser falls back to `measureElement` for word mode. Its 40 kB is kept out of the main bundle by the lazy import; confirm that chunk splits cleanly in the rolldown lib build alongside the worker spike. Pretext's homepage (pretextjs.net) is an unofficial community page; trust the repository README over its numbers.
3. **TanStack `followOnAppend` / `anchorTo`** are recent options; check they cooperate with the custom `scrollToFn` before relying on them.
4. **Memory without `SharedArrayBuffer`**: the main-thread mirror's copy doubles raw bytes. For apps that can't be cross-origin isolated, an option to let the worker own the bytes and serve rows asynchronously is possible later, at the cost of blank rows during fast scrolls.
5. **"Inline" meaning** (section 1): confirm before phase 2.
6. **One large PR**: probably 3,000+ lines. Mitigation: one commit or more per phase, each with its own tests, and the PR description maps commits to sections of this doc.
