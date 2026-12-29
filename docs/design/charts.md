# Data-first charts

`BarChart`, `LineChart`, `AreaChart` and `DonutChart`: give a component rows (or a promise for them) and the names of the columns, and get a finished Lapis chart.

## Problem

Charts used to be assembled by hand from Recharts and a set of themed parts. Three things followed:

- **Setup was most of the code.** A two-series bar chart took a config, a container, a grid, two axes, a tooltip, a legend and the marks, mostly constants that are the same for every chart.
- **The rules lived in prose.** The docs asked for horizontal grid lines, 24px bars, colours in order, a second cue besides colour, and a text alternative. Nothing applied them, so each chart could differ.
- **Fetching was left out.** Every chart backed by a request also hand-wrote loading, error, retry and empty states, and had to keep the box the same size.

## Goals

1. A correct chart from `data`, `category` and `series`.
2. Accept a promise as `data` and draw its states.
3. A small, fixed set of options. If two Lapis charts look different, it is because the data or a documented option differs.
4. Accessibility on by default: a name, a data table for screen readers, and a cue besides colour.
5. The library that draws the charts is private, so that it can be replaced without a change for apps.

## Non-goals

- A grammar of graphics, or a prop for every option of the chart library.
- Scatter, radar, combo and dual-axis charts, and sparklines. For those, use a chart library directly with the `--chart-1` to `--chart-5` tokens, and give the chart a name and a data table.
- Pivoting long rows (`{ time, service, value }`) into series, and true time axes. Left out until an app needs them.
- Fetching, polling and subscriptions. The app owns the request and passes a promise or rows.
- Brushing, zooming, and toggling series from the legend.

## Assumptions to confirm

- `data` is an array, a promise for one, or `undefined` while there is nothing yet. `undefined` is there for hooks that return rows rather than a promise, such as TanStack Query's `useQuery`.
- `start` and `end` follow `DirectionProvider`, as the other Lapis components do. `dir="rtl"` alone does not move the legend. Lapis re-exports the provider from Base UI.

## API

```tsx
<BarChart
  title="Monthly visitors"
  data={visitors}
  category="month"
  series={["new", "returning"]}
/>

<LineChart
  title="p95 latency"
  data={latency} // a promise, from state or a loader
  onRetry={() => setLatency(fetchLatency())}
  category="day"
  series={["api", "search", "checkout"]}
  legend="top"
  valueFormat={{ style: "unit", unit: "millisecond" }}
  referenceLines={[{ value: 350, label: "Alert threshold" }]}
/>

<DonutChart title="Visitors by browser" data={browsers} category="browser" value="visitors" />
```

### Shared props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `data` | `readonly T[] \| PromiseLike<readonly T[]>` | | Rows, or a promise for them. Keep it stable between renders. |
| `onRetry` | `() => void` | | Called by the Retry button of a rejected promise. The button shows only with this prop. Pass a new promise in response. |
| `category` | string key of `T` | | The column that names each point, bar or slice. |
| `title` | `ReactNode` | | Shown above the chart and used as its name. In a Card with its own title, pass `aria-label` or `aria-labelledby` instead. A development warning fires when there is no name. |
| `description` | `ReactNode` | | The takeaway, under the title. |
| `legend` | `"top" \| "bottom" \| "start" \| "end" \| false` | `"bottom"` with two or more series, else `false` | `start` is on the right in a right-to-left page. |
| `valueFormat` | `Intl.NumberFormatOptions \| { style: "duration", unit } \| (value: number) => string` | locale number | Tooltip, labels and table. The axis uses the same format, with compact notation (three significant digits) when options are given or by default. See "Durations". |
| `categoryFormat` | `(value: T[category]) => string` | `String` | Axis, tooltip, legend (donut) and table. |
| `locale` | `Intl.LocalesArgument` | runtime locale | |
| `patterns` | `boolean` | `false` | Textured fills. Not on `LineChart`, which uses dashes and markers. |
| `labels` | `{ loading, empty, error, retry, category, referenceLines }`, each `ReactNode`, and `truncated: (shown, total) => ReactNode` | English | For translation. `truncated` is the caption of a table that was cut short, `category` the heading of its first column (by default the key in sentence case), and `referenceLines` the heading of their list. `DonutChart` also takes `other` and `value`, both strings. |
| `className` | `string` | | Layout of the root. |
| `chartClassName` | `string` | `h-64 w-full` | Size of the plot. Every state uses it, so nothing jumps. A legend of long names can make the chart higher. By default horizontal bars get more height when the rows need it, see "Mechanism". |

### `series` (bar, line, area)

`series` is an array of column keys, or objects where a key needs more: `{ key, label?, tone? }`.

- **Label:** the key in sentence case (`returningUsers` becomes "Returning users") unless given.
- **Colour:** `tone` 1–5, else the position in the array. It maps to `--chart-N`. Pin `tone` when a filter can remove series, so the others keep their colours. An unpinned series whose position is already pinned by another takes the first free colour.
- **More than five:** colours are never reused. Extra series are drawn in `--muted-foreground`, with a development warning that says to group them or split the chart.

### Durations

`valueFormat={{ style: "duration", unit: "second" }}` is for values that are lengths of time. `unit` is the unit of the data: `"millisecond"`, `"second"`, `"minute"`, `"hour"` or `"day"`. There are no other options.

- **Text:** at most the two largest units, without a part that is zero: "2h 44m", "1h", "3d 14h". The smaller one is rounded first, so 3,599.7 seconds are "1h". Under a minute there is one unit with three significant digits: "12.4s", "350ms". Days are the largest unit. One sign goes in front.
- **Axis:** steps of time, see "Value ticks". Zero has the unit of the step: "0h, 6h, 12h, 18h, 1d".
- **Total of a donut:** one unit, "2.7h", where two don't fit the hole.
- **Locale:** the units and how they join come from `Intl.NumberFormat` and `Intl.ListFormat`, as `Intl.DurationFormat` is specified. That one is too new to rely on. Text in Arabic or Hebrew script is isolated, because the plot is always left to right and would put the first number last.
- **Screen readers:** the table and the list of reference lines spell the units out ("2 hours, 44 minutes"), since "2h 44m" is read as letters.

It is a style of its own, rather than what `Intl`'s time units do. A latency chart may want "350 ms" and "1,200 ms" with `{ style: "unit", unit: "millisecond" }`, and charts that have it today shouldn't change.

### Per chart

| Component | Props |
|---|---|
| `BarChart` | `orientation="vertical" \| "horizontal"`, `stacked`, `valueLabels` (each bar's value, or the total of each stack; all or none, see "Mechanism") |
| `LineChart` | `curve="smooth" \| "linear" \| "step"`, `markers` (default: on up to 30 points) |
| `AreaChart` | `curve`, `stacked` (default `true`) |
| `DonutChart` | `value` (instead of `series`), `variant="donut" \| "pie"`, `sliceLabels` (default `true`), `total` (`string` caption under the summed value, by default `labels.value`, else the `value` key in sentence case; `false` hides both) |

`DonutChart` draws at most five slices. With more rows it keeps the four largest, in data order, and sums the rest into "Other" (`labels.other`, a string), drawn in `--muted-foreground` so it never takes a real category's colour. Up to five rows, a slice's colour follows its row. Rows without a value above zero get no slice; if none has one, the chart is empty. Its legend defaults to `"bottom"` with two or more slices. Slices under 3% have their name and value in the legend rather than a label and a leader line, and so do all slices when the plot is too narrow to show the values uncut. With the legend off, every slice keeps its label. The total turns compact when it does not fit the hole. `labels.value` translates the heading of the value column in the table, and the caption with it.

### `referenceLines` (bar, line, area)

Lines across the plot that mark a target, a limit or an event. Each is `{ value, label? }`, across the value axis, or `{ category, label? }`, at a category.

```tsx
referenceLines={[{ value: 350, label: "Alert threshold" }, { category: "Wed", label: "Release" }]}
```

- **Style** is fixed: a 1.5px line in `--muted-foreground` with a 12px label at its end. The label goes on the side of the line that has room, and wraps when it is long.
- **Values** outside the data extend the axis, so the line always shows. A value that is not finite is ignored.
- **Categories** are given as they are in the rows. Dates match by time. Where rows share a category, the line is at the first one. A category that no row has draws nothing, with a development warning.
- **Screen readers** get a list before the table, with the label and the formatted value or category of each line. The label in the plot is hidden from them, so it is not read twice.

The charts take no `children`.

### Promises

| `data` | Chart |
|---|---|
| pending, nothing drawn before | Skeleton at the plot's size, with a `role="status"` label |
| `undefined` | Skeleton, also after rows |
| resolved with rows | The chart |
| no rows | Empty message |
| rejected, nothing drawn before | Message, and a Retry button if `onRetry` is given |
| a new promise is pending | The last rows, with `aria-busy` on the figure |
| the new promise is rejected | The last rows, and the message with Retry below them |

- **Last rows** are what the chart drew last, from a promise or a plain array. An empty array counts: the empty message stays while the next promise is pending. To start again with a skeleton, such as for another project, give the chart a new `key`.
- **`undefined` is loading.** `data={query.data}` shows the skeleton, then the rows, and redraws on each refetch. It carries no error, so without a check of `query.isError` a failed first request stays a skeleton. It clears the last rows; TanStack's `placeholderData: keepPreviousData` keeps them.
- **Keep the promise stable.** Hold it in state or `useMemo`, or get it from a loader or a Server Component. `data={fetchRows()}` starts a request on every render of the parent.
- **Order does not matter.** Only the current promise counts. One that was replaced is ignored, whenever it settles.
- **Retry.** A promise can't run again, so the caller passes a new one from `onRetry`. Focus moves to the figure, because the button goes away.
- **Errors** are shown, not reported. To log them, add a `catch` to the promise yourself.

```tsx
const [visitors, setVisitors] = useState(fetchVisitors)

<BarChart
  title="Monthly visitors"
  data={visitors}
  category="month"
  series={["new", "returning"]}
  onRetry={() => setVisitors(fetchVisitors())}
/>
```

### Live updates

The app owns the subscription or the polling, and decides how many rows to keep. It passes a new array (or promise) each time, and the chart redraws.

```tsx
const WINDOW = 60
const [rows, setRows] = useState<Sample[]>([])

useEffect(
  () => subscribe((sample) => setRows((rows) => [...rows, sample].slice(-WINDOW))),
  []
)

<LineChart title="Requests per second" data={rows} category="time" series={["api", "search"]} />
```

- **New array, every time.** `rows.push(sample)` changes the same array, so nothing is redrawn.
- **Only the chart that changed.** The other charts on the page keep their rows, so they are skipped. See "Performance".
- **Axes** fit the new values and labels.
- **An open tooltip** shows the current row at its position. When the number of rows changes, it keeps its row number until the pointer moves.
- **Colours** follow `series`, so they don't change with the rows. In a donut they follow the row, up to five rows. With more, the four largest can change and take each other's colours, so group the rows first.
- **Markers** on a line go away past 30 rows. Set `markers` if the window crosses that.
- **Focus and screen readers.** An update moves no focus and announces nothing. The table has the new rows.
- **Cost.** One `LineChart` with three series, production build, sliding window, from the update to the painted frame: 17 ms at 100 rows (one frame), 23 ms at 500 and 35 ms at 1,000 (median, busy Apple silicon laptop, headless Chromium). At 1,000 rows, update a few times per second at most, or draw fewer rows.

## Mechanism

- **Files:** `components/{bar,line,area,donut}-chart.tsx`, over the private modules in `lib/chart/`: `frame.tsx` (figure, promise and its states, table), `data.ts` (pure: series, formats, extent, reference lines, donut folding), `scale.ts` (pure: ticks of the value axis), `duration.ts` (pure: durations as text), `names.ts` (pure: estimated text widths, and line breaks of names beside horizontal bars), `plot.tsx` (everything drawn with Recharts that the charts share: axes, reference lines, tooltip, legend, patterns, markers) and `types.ts` (the public types).
- **Internal keys:** series and slices are `s0`, `s1`…, and the rows are copied into `{ category, s0, s1… }` for Recharts. The ids name CSS variables, so a column called `p95 (ms)` would break and a category from user data must never get there. Copying the rows, rather than reading the caller's through accessor functions, also keeps Recharts from reading dots in a column name as a path, and from spreading a column called `fill` or `style` into the marks, which it does with every row it draws.
- **Promises:** the chart calls `then(onOk, onError)` once, in a layout effect, and never chains it, because `then` on a promise from a Server Component returns nothing. The answer is drawn with `flushSync`, so rows that are already there replace the skeleton before the first paint. On the server the skeleton is rendered. `use()` is not used, because an error would then need the caller's error boundary.
- **Repeated categories:** Recharts looks up the hovered row by its category, so the tooltip would show the first "Mon" for every "Mon". The axis switches to row indexes when values repeat.
- **Tooltip of a pie:** Recharts closes it when the pointer leaves the slice, so nobody could move onto it (WCAG 1.4.13). `ChartSliceTooltip` makes it part of the slice: it holds back the slice's `mouseout` while the pointer is on the tooltip, and sends it once the pointer leaves the tooltip. An invisible edge covers the 10px between the two. While the pointer is on the tooltip, the slices below it don't react. Touch is unchanged.
- **Width of the tooltip:** it never leaves the chart. Recharts puts a tooltip that is wider than the plot at the plot's left edge, so it may be as wide as the rest of the chart from there. Beside a wide legend or long names that can be too little, so it always gets 256px, or the whole chart if that is narrower, and then starts further left. Names wrap, inside a word if they must. The value stays on one line, unless it alone needs more than 60% of the tooltip.
- **Names in the legend:** they wrap, inside a word if they must, and the swatch stays beside the first line. A value follows the last word, or goes below it in one piece. A legend beside the plot is at most 144px wide. If one of its names is too long for that, so that it wraps anyway, the legend is also at most 40% of the chart, which leaves a narrow chart room for its plot. Names that fit are never squeezed.
- **A high legend makes the chart higher:** a legend above or below the plot takes at most half of the chart's height, and one beside it is never higher than the chart. Past that, the chart grows, even if the caller set a height. This only happens with long names, or many. The skeleton doesn't know the names in a donut, or how they wrap, so the chart can grow when a promise resolves. The size of the legend depends on its names and the chart's width, never on the plot or the chart's height, so the two can't keep changing each other.
- **Measuring the legend:** Recharts measures it when its items change, but not when they wrap onto more lines in a narrower chart or in a font that loads late, and it would then cover the plot. So `ChartKey` watches its size, and gives Recharts a new sorter that keeps the order, which makes it measure again. Recharts first draws in a made-up size, before it knows the chart's; that one is not used.
- **Axis width:** Recharts' `width="auto"`, so callers don't measure labels. It is measured again when the ticks change, and when the font of the labels loads.
- **Names beside horizontal bars:** a name takes the width it needs, up to a third of the chart, and wraps at spaces onto as many lines as its row has room for, three at most. One that still doesn't fit is cut in the middle, because names in a ranking often share their start or their end; the tooltip and table have it in full. Lines break by an estimate of the text's width (`names.ts`), not a measurement, so a server and a browser agree. Recharts then measures the lines as drawn, so an estimate that is off cuts nothing off. The share is of the chart's width, not the plot's, which depends on the names.
- **Every horizontal bar has a name:** a bar without one can't be read. By default the plot is as high as other charts, or higher when the rows need it: 24px for each, and more for several bars side by side, so that their value labels fit too. A legend above or below adds its real height, on however many lines it is. There is no upper limit, so sum up a long tail or set a height. The skeleton doesn't know the number of rows, so the chart can grow when a promise with many rows resolves; a height in `chartClassName` avoids that. That height counts, unless the legend needs more, see "A high legend makes the chart higher". Where a row in it is lower than a line of text (14px), every second or third name is drawn.
- **Value ticks:** Lapis picks them (`scale.ts`) and gives Recharts the ticks and the domain, with `niceTicks="none"`. The axis includes zero, uses the smallest step of 1, 2, 2.5 or 5 times a power of ten that needs at most five intervals, and ends at the first tick at or past the data on each side. Recharts picks a step and then fills up to a fixed number of ticks, which left up to half of the plot empty. Durations have steps of 1, 2, 5, 10, 15 and 30 seconds or minutes, then 1, 2, 3, 6 and 12 hours. Below a second and from a day they are 1, 2 or 5 times a power of ten. The extent matches the marks: stacked bars sum values above and below zero apart, stacked areas add up in series order, and reference lines count.
- **Tick labels that don't fit:** only every second or third one is drawn, so the rest stay evenly spaced. On the value axis below horizontal bars they count from the end, because the last label says how far the scale goes; zero can lose its label, but that is where the bars start. Every tick keeps its grid line. Category names below a plot count from the first one. Line and area charts have a margin for half of the last name, up to 40px, since a point is at the very end of the plot.
- **Value labels that don't fit:** the chart draws all of them or none. Leaving out only those that collide would look like missing data, and would change with each update. They are drawn if the widest one fits in the distance between two bars, or a line of text does for horizontal bars. The lengths of the bars don't count. The tooltip and the table always have the values.
- **Room for value labels:** a bar can end at the end of the axis, so its label is past it. A margin holds the labels above zero, and padding on the axis the ones below, which would otherwise cover the category names.
- **Direction:** the plot is always drawn left to right, and only the legend and the text around it follow the page. SVG text anchors flip in a right-to-left page, which would put the axis labels over the plot.
- **Arrow keys in horizontal bars:** Recharts moves the tooltip with Left and Right only, and where rows run down the chart it has the two backwards. It has no option for either, so `ChartPlot` holds back the key and sends Recharts the one it takes for the same move. The app hears neither, so an arrow key in this chart doesn't also move a carousel around it. A key with Ctrl, Alt or Cmd is left alone.
- **Donut size:** the radius comes from the container's width and height, not Recharts' plot area. The plot area depends on the legend's size, and the legend re-renders with the pie, so reading it there loops forever.

## Accessibility

- The root is a `<figure>`, named by `title`, `aria-label` or `aria-labelledby`.
- The same rows are rendered as a visually hidden `<table>` with formatted values. It is capped at 100 rows and its caption says when it is cut short. This replaces a job the docs could only ask for.
- Lines always differ by dash and, up to 30 points, by marker. The legend shows the marker, or a piece of the dashed line when there are no markers. Slices are labelled directly.
- Retry is a Lapis `Button`. Loading is announced politely; an error uses `role="alert"`.
- A chart with axes is one tab stop, and the tooltip opens on its first row. Right and Left move it to the next and previous row, also in a right-to-left page, because the plot is drawn left to right there too. In horizontal bars, Down and Up do the same, and none of the four scrolls the page. Escape hides the tooltip.
- No entry animation.

## Performance

A chart redraws only when its props change, so a render of its parent costs almost nothing.

| Prop | Compared | Written inline |
|---|---|---|
| `series`, `referenceLines`, `labels`, `style`, and options for `valueFormat` and `locale` | by value; a `Date` by its time | Fine |
| `onRetry` | not at all; Retry calls the latest one | Fine |
| `data` | by identity | Redraws. Keep rows in state or `useMemo` |
| `valueFormat` or `categoryFormat` as a function, any other function, also in `labels` | by identity | Redraws |
| Elements in `title`, `description` or `labels` | by identity | Redraws |

An inline function or element is new on every render, and the chart can't tell whether it does the same, so it redraws rather than show something stale. To avoid that, define it outside the component, use `useCallback` or `useMemo`, or use React Compiler. A promise that settles and a new direction from `DirectionProvider` still redraw the chart.

An axis is measured again when the font of its labels loads, but not for other fonts. The first tooltip on a page loads the monospace font, and that used to measure every axis on the page again.

CPU time on the main thread for a page with 100 charts (25 of each kind, 30 rows, three series), production build, busy Apple silicon laptop, headless Chromium, median of five runs:

| | Before | After |
|---|---|---|
| Parent renders, nothing changed | 806 ms | 1 ms |
| Parent renders, with inline `series`, `valueFormat` options and `onRetry` | 1,290 ms | 1 ms |
| Parent renders, with an inline `valueFormat` function on the 75 charts with axes | 1,238 ms | 1,186 ms |
| One chart gets new rows | 779 ms | 15 ms |
| All charts get new rows | 882 ms | 892 ms |
| First tooltip | 1,156 ms | 86 ms |

About 70 ms of the first tooltip is the browser laying out the page again for the new font. It is the same without any font listener.

Each chart does one pass over the rows for each new `data`. "Live updates" has the cost of a redraw. Above that, the cost is Recharts'. Importing one chart must not pull in the others, and `Button` alone must still not pull in Recharts; `bundle-check.mjs` covers both.

## Replacing the chart library

Recharts is a private detail. Apps can't import it through Lapis, and no public type mentions it. A replacement keeps these:

- the props, and what they do
- the accessible name, the data table and the data states
- on charts with axes, one tab stop, with Left and Right moving the tooltip, and also Up and Down in horizontal bars
- the content of the tooltip and the legend
- a gap for `null`
- the colour of each series and slice
- Lapis' own `data-slot` attributes: the figure's parts, `chart`, `chart-tooltip`, `chart-legend`, `chart-legend-item`, `chart-legend-value`, `chart-reference-line`, `chart-reference-label`, `chart-reference-list`, `chart-table`, `chart-slice-label` and `chart-total`

These can change in any release: exact pixels, which ticks the axes show, the structure of the SVG, class names of the library (`recharts-*`), and the CSS variables inside the plot (`--color-s0`, `--pattern-s0`, `--plot-height`, `--legend-height`, `--legend-room`). Don't style or test against them.

What to rewrite: `lib/chart/plot.tsx` and the four chart components, which are the only files that may import Recharts (a lint rule in `.oxlintrc.json` checks it). `frame.tsx`, `data.ts`, `scale.ts`, `duration.ts`, `names.ts` and `types.ts` stay. The tests know the library's markup in two places: `packages/react/src/components/__tests__/chart-dom.ts` and `apps/docs/e2e/lib/chart-dom.ts`.

`bundle-check.mjs` keeps it private. It fails when `lib/chart/*` can be imported from the package, or when a public declaration file leads to Recharts.

## Open questions

1. **Growing windows.** While a live window fills up, a still pointer can end up over another row than the tooltip shows. Recharts only looks again when the pointer moves.
