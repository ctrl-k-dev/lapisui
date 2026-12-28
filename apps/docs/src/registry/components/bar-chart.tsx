import { BarChart } from "@ctrl-k/lapis-react/components/bar-chart"

import {
  LANGUAGES,
  LEGEND_OPTIONS,
  LEGEND_TYPE,
  QUERIES,
  QUERY_STATES,
  SHARED_ARIA,
  VISITORS,
  dataCode,
  legendProp,
  legendValue,
} from "../chart-data"
import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const LEGEND_DESCRIPTION = "Where the legend goes, or `false` for none. By default it is at the bottom when there are two or more series."

export const barChartDoc = defineComponent({
  slug: "bar-chart",
  name: "Bar chart",
  description: "Compares amounts across categories. Give it rows and the names of the columns.",
  category: "Data display",
  tags: ["chart", "bar", "column", "graph", "data visualization", "dataviz", "stacked", "horizontal", "query", "recharts"],
  importPath: "@ctrl-k/lapis",
  subpath: "bar-chart",
  imports: ["BarChart"],
  usage: [
    "Use a bar chart to compare amounts across categories. For change over time use `LineChart`; for a total split into parts over time use `AreaChart`.",
    "Pass `data`, the `category` column and the `series` columns to draw. A series is a key, or `{ key, label, tone }` when it needs a label or a fixed color. Labels default to the key in sentence case.",
    "Colors follow the series in order, from `--chart-1` to `--chart-5`. Pin `tone` when a filter can remove a series, so the others keep their colors. With more than five series the extra ones are gray: group them or split the chart.",
    "Pass `title` and `description`: the title names the chart, and the description states the takeaway. In a Card that already has a title, pass `aria-label` or `aria-labelledby` instead.",
    "Use `orientation=\"horizontal\"` for long category names or a ranking. Names past 24 characters are shortened on the axis; the tooltip and the table have them in full.",
    "Use `stacked` to show a total split into parts. Use `valueLabels` to write each bar's value, or the total of each stack, and leave it off when the axis is enough.",
    "Turn on `patterns` when the chart is printed in grayscale or read by people who can't tell the colors apart.",
    "To draw from a request, pass `query={useQuery(...)}` in place of `data`. The chart draws the loading, error and empty states at the same size, so the page doesn't jump. Lapis reads the result and does not fetch.",
    "Pass Recharts elements, such as a `ReferenceLine`, as children. They share the axes but not the rows: position them by category and value. For any other chart, compose `Chart` yourself.",
  ],
  anatomy: [
    { name: "BarChart", description: "A `<figure>` with the title, description, legend and a hidden data table around a Recharts bar chart. It is one component: there are no parts to compose." },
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
      id: "query",
      name: "From a query",
      description: "Pass a query result in place of data. Pick a state to see what the chart draws: a skeleton, a message with Retry, an empty message, the last rows with a failed refresh, or the rows.",
      controls: [
        control.select("query", "Query state", QUERY_STATES, "stale", {
          description:
            "A query result in place of `data`, such as `useQuery(...)` from TanStack Query: `{ data, isPending, error, isFetching, refetch }`. Here a fixed result for each state. With rows and an error, the chart keeps the rows and shows the message and Retry below them.",
          propType: "ChartQuery<T>",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-xl">
          <BarChart
            title="Monthly visitors"
            description="New visitors rose from 1,240 in January to 2,050 in June."
            query={QUERIES[p.query]}
            category="month"
            series={["new", "returning"]}
          />
        </div>
      ),
      code: () =>
        [
          "// useQuery is your data layer's hook, such as TanStack Query's.",
          jsx("BarChart", {
            title: "Monthly visitors",
            description: "New visitors rose from 1,240 in January to 2,050 in June.",
            query: expr("useQuery(visitorsQuery)"),
            category: "month",
            series: expr(`["new", "returning"]`),
          }),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [{ key: "Tab", action: "Moves to the Retry button when the chart shows an error with a `refetch`. The plot itself is not focusable." }],
    aria: [
      ...SHARED_ARIA,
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
