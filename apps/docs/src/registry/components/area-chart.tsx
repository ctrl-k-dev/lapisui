import { AreaChart } from "@ctrl-k/lapis-react/components/area-chart"

import {
  LEGEND_OPTIONS,
  LEGEND_TYPE,
  SHARED_ARIA,
  SHARED_KEYBOARD,
  STORAGE,
  dataCode,
  legendProp,
  legendValue,
} from "../chart-data"
import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const TITLE = "Storage used by file type"
const DESCRIPTION = "Total storage grew from 12.1 TB to 22.1 TB. Video is the largest share."
const VALUE_FORMAT = { style: "unit", unit: "terabyte", maximumFractionDigits: 1 } as const

export const areaChartDoc = defineComponent({
  slug: "area-chart",
  name: "Area chart",
  description: "Shows how a total and its parts change over time. Give it rows and the names of the columns.",
  category: "Data display",
  tags: ["chart", "area", "stacked", "graph", "trend", "time series", "data visualization", "dataviz", "promise", "live"],
  importPath: "@ctrl-k/lapis",
  subpath: "area-chart",
  imports: ["AreaChart"],
  usage: [
    "Use an area chart for a total split into parts over time. The top edge of a stacked chart is the total. For one series, or to compare series, use `LineChart`.",
    "Areas are stacked by default. Set `stacked={false}` to let them overlap, which hides the series behind the others. Do it only with two series or fewer.",
    "Pass `data`, the `category` column and the `series` columns to draw. A series is a key, or `{ key, label, tone }` when it needs a label or a fixed color. Labels default to the key in sentence case.",
    "Pass `title` and `description`: the title names the chart, and the description states the takeaway. In a Card that already has a title, pass `aria-label` or `aria-labelledby` instead.",
    "Use `valueFormat` for units. For values that are durations, pass `{ style: \"duration\", unit: \"second\" }` with the unit of the data: they are written as \"2h 44m\", and the axis has steps of time.",
    "Turn on `patterns` when the chart is printed in grayscale or read by people who can't tell the colors apart.",
    "Mark a target, a limit or an event with `referenceLines`: `{ value, label }` for a line across the value axis, `{ category, label }` for one at a category. A value outside the data extends the axis.",
    "To draw from a request, pass a promise for the rows as `data`. To update the chart, pass a new array. Both work as on `BarChart`.",
    "An inline formatter function redraws the chart on every render of the parent. Keep it stable with `useCallback`, or use React Compiler.",
    "For a chart that none of the four can draw, such as a radar chart, use a chart library directly: color it with `--chart-1` to `--chart-5`, and give it a name and a data table.",
  ],
  anatomy: [
    { name: "AreaChart", description: "A `<figure>` with the title, description, legend and a hidden data table around the plot. It is one component: there are no parts to compose." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Area chart",
      description: "Storage used by file type, stacked into a total.",
      controls: [
        control.select("legend", "Legend", LEGEND_OPTIONS, "bottom", {
          description: "Where the legend goes, or `false` for none. `start` and `end` follow the direction set by `DirectionProvider`. By default it is at the bottom when there are two or more series.",
          propType: LEGEND_TYPE,
        }),
        control.boolean("stacked", "Stacked", true, {
          description: "Stack the areas, so the top edge is the total. Unstacked areas overlap.",
          propType: "boolean",
        }),
        control.boolean("patterns", "Patterns", false, {
          description: "Fill each series with a texture as well as a color.",
          propType: "boolean",
        }),
        control.select("curve", "Curve", ["smooth", "linear", "step"] as const, "smooth", {
          description: "`smooth` or `linear` for measures that vary continuously, `step` for values that change in jumps.",
          propType: `"smooth" | "linear" | "step"`,
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-xl">
          <AreaChart
            title={TITLE}
            description={DESCRIPTION}
            data={STORAGE}
            category="quarter"
            series={["images", "video", "documents"]}
            valueFormat={VALUE_FORMAT}
            legend={legendValue(p.legend)}
            stacked={p.stacked}
            patterns={p.patterns}
            curve={p.curve}
          />
        </div>
      ),
      code: (p) =>
        [
          dataCode("storage", STORAGE),
          "",
          jsx("AreaChart", {
            title: TITLE,
            description: DESCRIPTION,
            data: expr("storage"),
            category: "quarter",
            series: expr(`["images", "video", "documents"]`),
            valueFormat: expr(`{ style: "unit", unit: "terabyte", maximumFractionDigits: 1 }`),
            legend: legendProp(p.legend),
            stacked: p.stacked ? undefined : expr("false"),
            patterns: p.patterns,
            curve: p.curve === "smooth" ? undefined : p.curve,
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
      "WCAG 1.4.1 Use of Color: set `patterns` to add a texture to each series. Each area also has a stroke on its top edge.",
      "WCAG 1.4.11 Non-text Contrast: the `--chart-1` to `--chart-5` colors reach 3:1 against the background in both themes.",
      "WCAG 2.3.3 Animation from Interactions: areas are not animated on entry.",
    ],
  },
})
