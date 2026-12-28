# Data-first charts

Status: proposal. `BarChart`, `LineChart`, `AreaChart` and `DonutChart`: give a component rows (or a query) and the names of the columns, and get a finished Lapis chart.

## Problem

`ChartContainer` is a theming wrapper around Recharts, so each chart is assembled by hand. For a two-series bar chart the caller writes a config with colour variables, a container, a Recharts chart with margins, a grid, two axes with four props each, a tooltip with its content, a legend with its content, and per-series marks that repeat the key, fill, radius and max size.

Three things follow:

- **Setup is most of the code.** The documented examples are mostly constants that are the same for every chart.
- **The rules live in prose.** The Chart page asks for horizontal grid lines, 24px bars, colours in order, a second cue besides colour, and a text alternative. Nothing applies them, so each chart can differ.
- **Fetching is left out.** Every chart backed by a request also hand-writes loading, error, retry and empty states, and has to keep the box the same size.

## Goals

1. A correct chart from `data`, `category` and `series`.
2. Accept a query result in place of `data` and draw its states.
3. A small, fixed set of options. If two Lapis charts look different, it is because the data or a documented option differs.
4. Accessibility on by default: a name, a data table for screen readers, and a cue besides colour.
5. No change to the existing `Chart*` parts. They stay as the way to build anything else.

## Non-goals

- A grammar of graphics, or a prop for every Recharts option.
- Scatter, radar, combo and dual-axis charts, and sparklines. Compose those with `ChartContainer`.
- Pivoting long rows (`{ time, service, value }`) into series. See open questions.
- Fetching. Lapis reads a query result; the app owns the request.
- Brushing, zooming, and toggling series from the legend.

## Assumptions to confirm

- "A query" means a TanStack Query result, the library our apps use. The prop is typed by shape, so Lapis takes no dependency on it.
- The names `BarChart`, `LineChart` and `AreaChart` match Recharts exports. That only matters in a file that imports both, where one needs an alias.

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
  query={useQuery(latencyQuery)}
  category="day"
  series={["api", "search", "checkout"]}
  legend="top"
  valueFormat={{ style: "unit", unit: "millisecond" }}
/>

<DonutChart title="Visitors by browser" data={browsers} category="browser" value="visitors" />
```

### Shared props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `data` or `query` | `readonly T[]` or `ChartQuery<T>` | | Exactly one, enforced by the types. |
| `category` | string key of `T` | | The column that names each point, bar or slice. |
| `title` | `ReactNode` | | Shown above the chart and used as its name. In a Card with its own title, pass `aria-label` or `aria-labelledby` instead. A development warning fires when there is no name. |
| `description` | `ReactNode` | | The takeaway, under the title. |
| `legend` | `"top" \| "right" \| "bottom" \| "left" \| false` | `"bottom"` with two or more series, else `false` | |
| `valueFormat` | `Intl.NumberFormatOptions \| (value: number) => string` | locale number | Tooltip, labels and table. The axis uses the same format, with compact notation (three significant digits) when options are given or by default. |
| `categoryFormat` | `(value: T[category]) => string` | `String` | Axis, tooltip, legend (donut) and table. |
| `locale` | `Intl.LocalesArgument` | runtime locale | |
| `patterns` | `boolean` | `false` | Textured fills. Not on `LineChart`, which uses dashes and markers. |
| `labels` | `{ loading, empty, error, retry }`, each `ReactNode`, and `truncated: (shown, total) => ReactNode` | English | For translation. `truncated` is the caption of a table that was cut short. |
| `className` | `string` | | Layout of the root. |
| `chartClassName` | `string` | `h-64 w-full` | Size of the plot. Every state uses it, so nothing jumps. |

### `series` (bar, line, area)

`series` is an array of column keys, or objects where a key needs more: `{ key, label?, tone? }`.

- **Label:** the key in sentence case (`returningUsers` becomes "Returning users") unless given.
- **Colour:** `tone` 1–5, else the position in the array. It maps to `--chart-N`. Pin `tone` when a filter can remove series, so the others keep their colours. An unpinned series whose position is already pinned by another takes the first free colour.
- **More than five:** colours are never reused. Extra series are drawn in `--muted-foreground`, with a development warning that says to group them or split the chart.

### Per chart

| Component | Props |
|---|---|
| `BarChart` | `orientation="vertical" \| "horizontal"`, `stacked`, `valueLabels` (each bar's value, or the total of each stack) |
| `LineChart` | `curve="smooth" \| "linear" \| "step"`, `markers` (default: on up to 30 points) |
| `AreaChart` | `curve`, `stacked` (default `true`) |
| `DonutChart` | `value` (instead of `series`), `variant="donut" \| "pie"`, `sliceLabels` (default `true`), `total` (`ReactNode` caption under the summed value, by default the `value` key in sentence case; `false` hides both) |

`DonutChart` draws at most five slices. With more rows it keeps the four largest, in data order, and sums the rest into "Other" (`labels.other`, a string), drawn in `--muted-foreground` so it never takes a real category's colour. Rows without a value above zero get no slice; if none has one, the chart is empty. Its legend defaults to `"bottom"` with two or more slices. Slices under 3% are named by the legend rather than a label, unless the legend is off, and the total turns compact when it does not fit the hole.

### Escape hatches

1. `children` on the bar, line and area charts: Recharts elements drawn in the same chart, such as a `ReferenceLine`. They share the axes but not the rows, so position them by category and value. When category values repeat or are not strings, numbers or dates, the category axis counts rows from 0; dates are positioned by timestamp.
2. `ChartContainer` and its parts, unchanged, for any other chart.

### `ChartQuery<T>`

```ts
type ChartQuery<T> = {
  data: readonly T[] | undefined
  isPending?: boolean
  error?: unknown
  isFetching?: boolean
  refetch?: () => unknown
}
```

| Query | Chart |
|---|---|
| pending, no data | Skeleton at the plot's size, with a `role="status"` label |
| error, no data | Message, and a Retry button if `refetch` exists |
| no rows | Empty message |
| rows | The chart |
| rows and an error (a failed refresh) | The chart with the last rows, and the message with Retry below it |
| rows, fetching again | The chart, with `aria-busy` on the figure |

If the response has another shape, use the query's own `select`.

## Mechanism

- **Files:** `components/{bar,line,area,donut}-chart.tsx`, over `lib/chart-frame.tsx` (figure, states, legend, table) and `lib/chart-data.ts` (pure: series, formats, donut folding). They render through the existing `ChartContainer`, `ChartTooltip` and `ChartLegend`.
- **Internal keys:** series and slices are `s0`, `s1`… in the `ChartConfig`, and the rows are copied into `{ category, s0, s1… }` for Recharts. `ChartContainer` writes config keys into a `<style>` element and CSS variable names, so a column called `p95 (ms)` would break and a category from user data must never get there. Copying the rows, rather than reading the caller's through accessor functions, also keeps Recharts from reading dots in a column name as a path, and from spreading a column called `fill` or `style` into the marks, which it does with every row it draws.
- **Repeated categories:** Recharts looks up the hovered row by its category, so the tooltip would show the first "Mon" for every "Mon". The axis switches to row indexes when values repeat.
- **Small additions to the parts:** `ChartTooltipContent` gets `valueFormatter`, and `ChartLegendContent` `orientation="vertical"` and `wrap`. Existing output is unchanged.
- **Axis width:** Recharts' `width="auto"`, so callers don't measure labels. Horizontal bars shorten category names past 24 characters on the axis; the tooltip and table have them in full. Value ticks use round steps (`niceTicks="snap125"`).
- **Donut size:** the radius comes from the container's width and height, not Recharts' plot area. The plot area depends on the legend's size, and the legend re-renders with the pie, so reading it there loops forever.

## Accessibility

- The root is a `<figure>`, named by `title`, `aria-label` or `aria-labelledby`.
- The same rows are rendered as a visually hidden `<table>` with formatted values. It is capped at 100 rows and its caption says when it is cut short. This replaces a job the docs could only ask for.
- Lines always differ by dash and, up to 30 points, by marker. The legend shows the marker, or a piece of the dashed line when there are no markers. Slices are labelled directly.
- Retry is a Lapis `Button`. Loading is announced politely; an error uses `role="alert"`.
- No entry animation.

## Performance

Each chart does one pass over the rows per render, memoised on `data`. Above that, cost is Recharts' and matches the composed version. Importing one chart must not pull in the others, and `Button` alone must still not pull in Recharts; `bundle-check.mjs` covers both.

## Open questions

1. **Long rows.** Metrics queries often return `{ time, service, value }`. A `seriesBy="service"` prop could pivot them. Left out until a consumer needs it.
2. **Time axes.** `category` is treated as evenly spaced labels, so uneven timestamps are drawn evenly.
3. **Chart page.** If this is accepted, the Chart page could shrink to "custom charts", and its bar, line, area and donut examples could go.
