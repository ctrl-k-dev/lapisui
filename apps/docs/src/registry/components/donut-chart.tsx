import { DonutChart } from "@ctrl-k/lapis-react/components/donut-chart"

import {
  BROWSERS,
  BROWSERS_LONG,
  LEGEND_OPTIONS,
  LEGEND_TYPE,
  SHARED_ARIA,
  SHARED_KEYBOARD,
  dataCode,
  legendProp,
  legendValue,
} from "../chart-data"
import { control, defineComponent, defineScenario, expr, jsx } from "../define"

export const donutChartDoc = defineComponent({
  slug: "donut-chart",
  name: "Donut chart",
  description: "Shows the parts of a whole in at most five slices. Give it rows, the column that names each slice and the one that sizes it.",
  category: "Data display",
  tags: ["chart", "donut", "pie", "doughnut", "part to whole", "graph", "data visualization", "dataviz", "promise", "live"],
  importPath: "@ctrl-k/lapis",
  subpath: "donut-chart",
  imports: ["DonutChart"],
  usage: [
    "Use a donut for part-to-whole with a few parts. To compare the parts precisely, or with more than five, use `BarChart`.",
    "Pass `data`, the `category` column that names each slice and the `value` column that sizes it. There is no `series`.",
    "It draws at most five slices. With more rows it keeps the four largest, in data order, and sums the rest into \"Other\", drawn in gray so it never takes a real category's color. Set `labels.other` to translate it.",
    "Rows without a value above zero get no slice. A negative value is left out, with a development warning. If no row has a value, the chart is empty.",
    "`variant=\"donut\"` shows the sum in the center, with a caption from `total` (by default the `value` key in sentence case; `total={false}` hides both). `variant=\"pie\"` fills the center and has no total.",
    "Slices are named and valued next to them by default. Slices under 3% have their name and value in the legend instead, and so do all slices when the chart is too narrow for the values. Without a legend, every slice keeps its label, and a long name can be cut short.",
    "Pass `title` and `description`: the title names the chart, and the description states the takeaway. In a Card that already has a title, pass `aria-label` or `aria-labelledby` instead.",
    "Use `valueFormat` for units. For values that are durations, pass `{ style: \"duration\", unit: \"second\" }` with the unit of the data: they are written as \"2h 44m\".",
    "Turn on `patterns` when the chart is printed in grayscale or read by people who can't tell the colors apart.",
    "To draw from a request, pass a promise for the rows as `data`. To update the chart, pass a new array. Both work as on `BarChart`.",
    "An inline formatter function redraws the chart on every render of the parent. Keep it stable with `useCallback`, or use React Compiler.",
    "For a chart that none of the four can draw, such as a radar chart, use a chart library directly: color it with `--chart-1` to `--chart-5`, and give it a name and a data table.",
  ],
  anatomy: [
    { name: "DonutChart", description: "A `<figure>` with the title, description, legend and a hidden data table around the plot. It is one component: there are no parts to compose." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Donut chart",
      description: "Visitors by browser, as a donut or a pie.",
      controls: [
        control.select("variant", "Variant", ["donut", "pie"] as const, "donut", {
          description: "`pie` fills the center, and has no total.",
          propType: `"donut" | "pie"`,
        }),
        control.select("legend", "Legend", LEGEND_OPTIONS, "bottom", {
          description: "Where the legend goes, or `false` for none. `start` and `end` follow the direction set by `DirectionProvider`. By default it is at the bottom when there are two or more slices.",
          propType: LEGEND_TYPE,
        }),
        control.boolean("sliceLabels", "Slice labels", true, {
          description: "Write each slice's name and value beside it, or in the legend where there is no room.",
          propType: "boolean",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-xl">
          <DonutChart
            title="Visitors by browser"
            description="Chrome brings in 4,620 of 9,500 visitors, about half."
            data={BROWSERS}
            category="browser"
            value="visitors"
            variant={p.variant}
            legend={legendValue(p.legend)}
            sliceLabels={p.sliceLabels}
          />
        </div>
      ),
      code: (p) =>
        [
          dataCode("browsers", BROWSERS),
          "",
          jsx("DonutChart", {
            title: "Visitors by browser",
            description: "Chrome brings in 4,620 of 9,500 visitors, about half.",
            data: expr("browsers"),
            category: "browser",
            value: "visitors",
            variant: p.variant === "donut" ? undefined : p.variant,
            legend: legendProp(p.legend),
            sliceLabels: p.sliceLabels ? undefined : expr("false"),
          }),
        ].join("\n"),
    }),
    defineScenario({
      id: "other",
      name: "Folded into Other",
      description: "Seven browsers: the four largest get a slice, and the other three are summed into Other.",
      controls: [],
      render: () => (
        <div className="w-full max-w-xl">
          <DonutChart
            title="Visitors by browser"
            description="Seven browsers, drawn as four and Other. The three smallest add up to 450 visitors."
            data={BROWSERS_LONG}
            category="browser"
            value="visitors"
          />
        </div>
      ),
      code: () =>
        [
          dataCode("browsers", BROWSERS_LONG),
          "",
          jsx("DonutChart", {
            title: "Visitors by browser",
            description: "Seven browsers, drawn as four and Other. The three smallest add up to 450 visitors.",
            data: expr("browsers"),
            category: "browser",
            value: "visitors",
          }),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: SHARED_KEYBOARD.filter((item) => !item.key.startsWith("Arrow")),
    aria: [
      ...SHARED_ARIA,
      "The table lists every row, including those folded into Other, up to 100 rows.",
      "The columns of the table are headed by the `category` and `value` keys in sentence case. Set `labels.category` and `labels.value` to translate them. `labels.value` is also the caption in the center, unless you set `total`.",
    ],
    notes: [
      "WCAG 1.1.1 Non-text Content: the hidden table gives the same rows as text. You still write the takeaway in `description`.",
      "WCAG 1.4.1 Use of Color: slices are named and valued directly, and `patterns` adds a texture to each.",
      "WCAG 1.4.10 Reflow: no name or value is lost in a narrow chart, as long as it has a legend. A name that is cut short beside its slice is in the legend in full.",
      "WCAG 1.4.13 Content on Hover or Focus: the tooltip stays open while the pointer is on it, and Escape closes it.",
      "WCAG 1.4.11 Non-text Contrast: the `--chart-1` to `--chart-5` colors reach 3:1 against the background in both themes. Other uses `--muted-foreground`.",
    ],
  },
})
