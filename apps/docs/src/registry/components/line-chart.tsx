import { LineChart } from "@ctrl-k/lapis-react/components/line-chart"

import {
  LATENCY,
  LEGEND_OPTIONS,
  LEGEND_TYPE,
  SHARED_ARIA,
  SHARED_KEYBOARD,
  dataCode,
  legendProp,
  legendValue,
} from "../chart-data"
import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const MILLISECONDS = { style: "unit", unit: "millisecond" } as const
const SERIES = [{ key: "api", label: "API" }, "search", "checkout"] as const
const SERIES_CODE = `[{ key: "api", label: "API" }, "search", "checkout"]`
const TITLE = "p95 latency by service"
const DESCRIPTION = "Checkout is the slowest service every day. It peaked at 342 ms on Thursday."
const VALUE_FORMAT_CODE = `{ style: "unit", unit: "millisecond" }`

export const lineChartDoc = defineComponent({
  slug: "line-chart",
  name: "Line chart",
  description: "Shows change over time or another ordered category. Give it rows and the names of the columns.",
  category: "Data display",
  tags: ["chart", "line", "graph", "trend", "time series", "data visualization", "dataviz", "promise", "live"],
  importPath: "@ctrl-k/lapis",
  subpath: "line-chart",
  imports: ["LineChart"],
  usage: [
    "Use a line chart for change over time or another ordered category. To compare amounts across unordered categories use `BarChart`.",
    "Pass `data`, the `category` column and the `series` columns to draw. A series is a key, or `{ key, label, tone }` when it needs a label or a fixed color. Labels default to the key in sentence case.",
    "Lines never rely on color alone. Each series has its own dash and, up to 30 points, its own marker shape. The legend shows the marker, or a piece of the dashed line when there are no markers.",
    "Pass `title` and `description`: the title names the chart, and the description states the takeaway. In a Card that already has a title, pass `aria-label` or `aria-labelledby` instead.",
    "Use `valueFormat` for units. It formats the tooltip, the labels and the table, and the axis in compact notation. Use `{ style: \"duration\", unit: \"second\" }` for durations that range from seconds to days: they are written as \"2h 44m\", and the axis has steps of time.",
    "`category` is treated as evenly spaced labels. Dates that are far apart are drawn as evenly as dates that are close.",
    "Mark a target, a limit or an event with `referenceLines`: `{ value, label }` for a line across the value axis, `{ category, label }` for one at a category. A value outside the data extends the axis.",
    "To draw from a request, pass a promise for the rows as `data`. To update the chart, pass a new array. Both work as on `BarChart`.",
    "An inline formatter function redraws the chart on every render of the parent. Keep it stable with `useCallback`, or use React Compiler.",
    "For a chart that none of the four can draw, such as a radar chart, use a chart library directly: color it with `--chart-1` to `--chart-5`, and give it a name and a data table.",
  ],
  anatomy: [
    { name: "LineChart", description: "A `<figure>` with the title, description, legend and a hidden data table around the plot. It is one component: there are no parts to compose." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Line chart",
      description: "Three services' daily p95 latency over a week.",
      controls: [
        control.select("legend", "Legend", LEGEND_OPTIONS, "bottom", {
          description: "Where the legend goes, or `false` for none. `start` and `end` follow the direction set by `DirectionProvider`. By default it is at the bottom when there are two or more series.",
          propType: LEGEND_TYPE,
        }),
        control.select("curve", "Curve", ["smooth", "linear", "step"] as const, "smooth", {
          description: "`smooth` or `linear` for measures that vary continuously, `step` for values that change in jumps.",
          propType: `"smooth" | "linear" | "step"`,
        }),
        control.boolean("markers", "Markers", true, {
          description: "A marker on every point, in a different shape per series. By default on up to 30 points.",
          propType: "boolean",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-xl">
          <LineChart
            title={TITLE}
            description={DESCRIPTION}
            data={LATENCY}
            category="day"
            series={SERIES}
            valueFormat={MILLISECONDS}
            legend={legendValue(p.legend)}
            curve={p.curve}
            markers={p.markers}
          />
        </div>
      ),
      code: (p) =>
        [
          dataCode("latency", LATENCY),
          "",
          jsx("LineChart", {
            title: TITLE,
            description: DESCRIPTION,
            data: expr("latency"),
            category: "day",
            series: expr(SERIES_CODE),
            valueFormat: expr(VALUE_FORMAT_CODE),
            legend: legendProp(p.legend),
            curve: p.curve === "smooth" ? undefined : p.curve,
            markers: p.markers ? undefined : expr("false"),
          }),
        ].join("\n"),
    }),
    defineScenario({
      id: "reference-line",
      name: "Reference line",
      description: "referenceLines marks a threshold on the value axis.",
      controls: [
        control.range("target", "Alert at (ms)", 350, {
          min: 200,
          max: 400,
          step: 10,
          description: "Not a prop: `value` in `referenceLines`, in the units of the value axis.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-xl">
          <LineChart
            title={TITLE}
            description={`The gray line marks the alert threshold of ${p.target} ms.`}
            data={LATENCY}
            category="day"
            series={SERIES}
            valueFormat={MILLISECONDS}
            referenceLines={[{ value: p.target, label: "Alert threshold" }]}
          />
        </div>
      ),
      code: (p) =>
        [
          dataCode("latency", LATENCY),
          "",
          jsx("LineChart", {
            title: TITLE,
            description: `The gray line marks the alert threshold of ${p.target} ms.`,
            data: expr("latency"),
            category: "day",
            series: expr(SERIES_CODE),
            valueFormat: expr(VALUE_FORMAT_CODE),
            referenceLines: expr(`[{ value: ${p.target}, label: "Alert threshold" }]`),
          }),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: SHARED_KEYBOARD,
    aria: [
      ...SHARED_ARIA,
      "Reference lines are listed before the table, each with its label and its value or category. Set `labels.referenceLines` to translate the heading.",
      "The first column of the table is headed by the `category` key in sentence case. Set `labels.category` to translate it; the other headings are the series' labels.",
    ],
    notes: [
      "WCAG 1.1.1 Non-text Content: the hidden table gives the same rows as text. You still write the takeaway in `description`.",
      "WCAG 1.4.1 Use of Color: lines differ by dash, and by marker shape up to 30 points, as well as by color.",
      "WCAG 1.4.11 Non-text Contrast: the `--chart-1` to `--chart-5` colors reach 3:1 against the background in both themes.",
      "WCAG 2.3.3 Animation from Interactions: lines are not animated on entry.",
    ],
  },
})
