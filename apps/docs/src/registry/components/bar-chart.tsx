import { useEffect, useState } from "react"

import { BarChart } from "@ctrl-k/lapis-react/components/bar-chart"

import {
  CI_JOBS,
  LANGUAGES,
  LEGEND_OPTIONS,
  LEGEND_TYPE,
  PROMISES,
  PROMISE_STATES,
  SHARED_ARIA,
  SHARED_KEYBOARD,
  UPLOAD_FAILURES,
  VISITORS,
  dataCode,
  legendProp,
  legendValue,
  type PromiseState,
} from "../chart-data"
import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const LEGEND_DESCRIPTION = "Where the legend goes, or `false` for none. `start` and `end` follow the direction set by `DirectionProvider`. By default it is at the bottom when there are two or more series."

function PromiseDemo({ state, retry }: { state: PromiseState; retry: boolean }) {
  // `stale` starts from rows, then a refresh is rejected.
  const [data, setData] = useState(state === "stale" ? VISITORS : PROMISES[state])
  useEffect(() => {
    if (state === "stale") void Promise.resolve().then(() => setData(PROMISES.stale))
  }, [state])
  return (
    <div className="w-full max-w-xl">
      <BarChart
        title="Monthly visitors"
        description="New visitors rose from 1,240 in January to 2,050 in June."
        data={data}
        category="month"
        series={["new", "returning"]}
        onRetry={retry ? () => setData(Promise.resolve(VISITORS)) : undefined}
      />
    </div>
  )
}

export const barChartDoc = defineComponent({
  slug: "bar-chart",
  name: "Bar chart",
  description: "Compares amounts across categories. Give it rows and the names of the columns.",
  category: "Data display",
  tags: ["chart", "bar", "column", "graph", "data visualization", "dataviz", "stacked", "horizontal", "promise", "live"],
  importPath: "@ctrl-k/lapis",
  subpath: "bar-chart",
  imports: ["BarChart"],
  usage: [
    "Use a bar chart to compare amounts across categories. For change over time use `LineChart`; for a total split into parts over time use `AreaChart`.",
    "Pass `data`, the `category` column and the `series` columns to draw. A series is a key, or `{ key, label, tone }` when it needs a label or a fixed color. Labels default to the key in sentence case.",
    "Colors follow the series in order, from `--chart-1` to `--chart-5`. Pin `tone` when a filter can remove a series, so the others keep their colors. With more than five series the extra ones are gray: group them or split the chart.",
    "Pass `title` and `description`: the title names the chart, and the description states the takeaway. In a Card that already has a title, pass `aria-label` or `aria-labelledby` instead.",
    "Use `orientation=\"horizontal\"` for long category names or a ranking. Names wrap beside the bars, on up to a third of the chart's width. A name that still doesn't fit loses its middle; the tooltip and the table have it in full.",
    "Horizontal bars all get a name, so the chart grows with the number of rows. Sum up a long tail to keep it short. Set a height with `chartClassName` when the chart must not grow, such as while a promise loads; only a legend of long names can still make it higher. If that leaves less than a line of text per row, only every second or third name is drawn.",
    "Use `stacked` to show a total split into parts. Use `valueLabels` to write each bar's value, or the total of each stack, and leave it off when the axis is enough. A chart shows all value labels or none: where bars are too narrow for them, such as grouped bars on a phone, the values are in the tooltip and the table.",
    "Use `valueFormat` for units. For values that are durations, pass `{ style: \"duration\", unit: \"second\" }` with the unit of the data: 9,828 seconds are written \"2h 44m\" in the chart's locale, and the axis has steps of 15 minutes, 6 hours or a day. Don't divide the data first.",
    "Turn on `patterns` when the chart is printed in grayscale or read by people who can't tell the colors apart.",
    "To draw from a request, pass a promise for the rows as `data`. The chart draws the loading, error and empty states at the same size, so the page doesn't jump. A new promise keeps the last rows on screen until it settles.",
    "Keep the promise stable: hold it in state or `useMemo`, or get it from a loader or a Server Component. `data={fetchRows()}` would start a request on every render of the parent.",
    "A promise can't run again, so Retry shows only when you pass `onRetry`. Answer it by passing a new promise.",
    "With TanStack Query, pass `data={query.data}`. While it is `undefined` the chart shows its skeleton, and each refetch redraws it. It can't tell the chart about an error, so check `query.isError` yourself.",
    "In a right-to-left page, set `dir=\"rtl\"` and wrap the app in `<DirectionProvider direction=\"rtl\">`, so a legend at `start` is on the right.",
    "For live data, keep the rows in state and pass a new array for each update. The app owns the subscription and how many rows to keep. An array changed in place is not redrawn.",
    "Mark a target, a limit or an event with `referenceLines`: `{ value, label }` for a line across the value axis, `{ category, label }` for one at a category. A value outside the data extends the axis.",
    "A chart redraws only when its props change. `series`, `referenceLines` and other plain options can be written inline. An inline formatter function redraws the chart on every render of the parent: keep it stable with `useCallback`, or use React Compiler.",
    "For a chart that none of the four can draw, such as a radar chart, use a chart library directly: color it with `--chart-1` to `--chart-5`, and give it a name and a data table.",
  ],
  anatomy: [
    { name: "BarChart", description: "A `<figure>` with the title, description, legend and a hidden data table around the plot. It is one component: there are no parts to compose." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Bar chart",
      description: "Monthly visitors split into new and returning, grouped or stacked.",
      controls: [
        control.select("legend", "Legend", LEGEND_OPTIONS, "bottom", {
          description: LEGEND_DESCRIPTION,
          propType: LEGEND_TYPE,
        }),
        control.boolean("stacked", "Stacked", false, {
          description: "Stack the series into one bar per category.",
          propType: "boolean",
        }),
        control.boolean("patterns", "Patterns", false, {
          description: "Fill each series with a texture as well as a color.",
          propType: "boolean",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-xl">
          <BarChart
            title="Monthly visitors"
            description="New visitors rose from 1,240 in January to 2,050 in June."
            data={VISITORS}
            category="month"
            series={["new", "returning"]}
            legend={legendValue(p.legend)}
            stacked={p.stacked}
            patterns={p.patterns}
          />
        </div>
      ),
      code: (p) =>
        [
          dataCode("visitors", VISITORS),
          "",
          jsx("BarChart", {
            title: "Monthly visitors",
            description: "New visitors rose from 1,240 in January to 2,050 in June.",
            data: expr("visitors"),
            category: "month",
            series: expr(`["new", "returning"]`),
            legend: legendProp(p.legend),
            stacked: p.stacked,
            patterns: p.patterns,
          }),
        ].join("\n"),
    }),
    defineScenario({
      id: "horizontal",
      name: "Horizontal",
      description: "Categories ranked by value, one series, with the value at each bar's tip.",
      controls: [
        control.boolean("valueLabels", "Value labels", true, {
          description: "Write each bar's value at its end, or the total at the end of each stack.",
          propType: "boolean",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-xl">
          <BarChart
            title="Repositories by primary language"
            description="TypeScript leads with 412 repositories, then Python with 318."
            data={LANGUAGES}
            category="language"
            series={[{ key: "repos", label: "Repositories" }]}
            orientation="horizontal"
            valueLabels={p.valueLabels}
          />
        </div>
      ),
      code: (p) =>
        [
          dataCode("languages", LANGUAGES),
          "",
          jsx("BarChart", {
            title: "Repositories by primary language",
            description: "TypeScript leads with 412 repositories, then Python with 318.",
            data: expr("languages"),
            category: "language",
            series: expr(`[{ key: "repos", label: "Repositories" }]`),
            orientation: "horizontal",
            valueLabels: p.valueLabels,
          }),
        ].join("\n"),
    }),
    defineScenario({
      id: "long-names",
      name: "Long names",
      description: "Names wrap beside the bars and take at most a third of the chart. One that still doesn't fit loses its middle, so names that start the same stay different.",
      controls: [],
      render: () => (
        <div className="w-full max-w-xl">
          <BarChart
            title="Why uploads failed"
            description="File size and file type caused 315 of the 504 failed uploads."
            data={UPLOAD_FAILURES}
            category="reason"
            series={["uploads"]}
            orientation="horizontal"
          />
        </div>
      ),
      code: () =>
        [
          dataCode("failures", UPLOAD_FAILURES),
          "",
          jsx("BarChart", {
            title: "Why uploads failed",
            description: "File size and file type caused 315 of the 504 failed uploads.",
            data: expr("failures"),
            category: "reason",
            series: expr(`["uploads"]`),
            orientation: "horizontal",
          }),
        ].join("\n"),
    }),
    defineScenario({
      id: "durations",
      name: "Durations",
      description: "Rows in seconds, written in hours, minutes and seconds. The axis has steps of time, such as 30 minutes or an hour.",
      controls: [],
      render: () => (
        <div className="w-full max-w-xl">
          <BarChart
            title="Time per CI job"
            description="Browser tests spend 2h 6m testing, more than all other jobs together."
            data={CI_JOBS}
            category="job"
            series={["queued", "building", "testing"]}
            orientation="horizontal"
            valueFormat={{ style: "duration", unit: "second" }}
            chartClassName="h-80"
          />
        </div>
      ),
      code: () =>
        [
          dataCode("jobs", CI_JOBS),
          "",
          jsx("BarChart", {
            title: "Time per CI job",
            description: "Browser tests spend 2h 6m testing, more than all other jobs together.",
            data: expr("jobs"),
            category: "job",
            series: expr(`["queued", "building", "testing"]`),
            orientation: "horizontal",
            valueFormat: expr(`{ style: "duration", unit: "second" }`),
            chartClassName: "h-80",
          }),
        ].join("\n"),
    }),
    defineScenario({
      id: "promise",
      name: "From a promise",
      description: "Pass a promise for the rows. Pick a state to see what the chart draws: a skeleton, a message with Retry, an empty message, the last rows with a failed refresh, or the rows. Retry passes a promise that works.",
      controls: [
        control.select("data", "Promise", PROMISE_STATES, "stale", {
          description:
            "The rows, or a promise for them. Here a fixed promise for each state. When a new promise is rejected (stale), the chart keeps the last rows and shows the message below them.",
          propType: "readonly T[] | PromiseLike<readonly T[]>",
        }),
        control.boolean("onRetry", "On retry", true, {
          description: "Called by the Retry button, which shows only with this prop. Pass a new promise in response.",
          propType: "() => void",
        }),
      ],
      render: (p) => <PromiseDemo key={p.data} state={p.data} retry={p.onRetry} />,
      code: (p) =>
        [
          dataCode("rows", VISITORS),
          "// Your request. It returns a promise for the rows.",
          "const fetchVisitors = async () => rows",
          "// In state, so a render doesn't start another request.",
          "const [visitors, setVisitors] = useState(fetchVisitors)",
          "",
          jsx("BarChart", {
            title: "Monthly visitors",
            description: "New visitors rose from 1,240 in January to 2,050 in June.",
            data: expr("visitors"),
            category: "month",
            series: expr(`["new", "returning"]`),
            onRetry: p.onRetry ? expr("() => setVisitors(fetchVisitors())") : undefined,
          }),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: SHARED_KEYBOARD.flatMap((item) =>
      item.key.startsWith("Arrow")
        ? [item, { key: "ArrowUp / ArrowDown", action: "The same, in a chart with `orientation=\"horizontal\"`. The page doesn't scroll." }]
        : [item]
    ),
    aria: [
      ...SHARED_ARIA,
      "Reference lines are listed before the table, each with its label and its value or category. Set `labels.referenceLines` to translate the heading.",
      "The first column of the table is headed by the `category` key in sentence case. Set `labels.category` to translate it; the other headings are the series' labels.",
      "Bars carry no entry animation, so there is nothing to disable for reduced motion.",
    ],
    notes: [
      "WCAG 1.1.1 Non-text Content: the hidden table gives the same rows as text. You still write the takeaway in `description`.",
      "WCAG 1.4.1 Use of Color: set `patterns` to add a texture to each series. A single series needs no legend.",
      "WCAG 1.4.11 Non-text Contrast: the `--chart-1` to `--chart-5` colors reach 3:1 against the background in both themes. The extra series beyond five use `--muted-foreground`.",
      "WCAG 4.1.3 Status Messages: loading is announced politely and an error with `role=\"alert\"`.",
    ],
  },
})
