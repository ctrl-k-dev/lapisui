import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@ctrl-k/lapis-react/components/progress"

import { control, defineComponent, defineScenario, expr, indent, jsx } from "../define"

const MB_FORMAT: Intl.NumberFormatOptions = { style: "unit", unit: "megabyte", maximumFractionDigits: 0 }

const UPLOADS = [
  { name: "quarterly-report.pdf", value: 100 },
  { name: "brand-assets.zip", value: 64 },
  { name: "onboarding-video.mp4", value: 28 },
  { name: "customer-export.csv", value: 5 },
] as const

export const progressDoc = defineComponent({
  slug: "progress",
  name: "Progress",
  description: "Shows the completion status of a task that takes a while, such as an upload.",
  category: "Feedback",
  tags: ["progress bar", "loading", "upload", "percentage", "status", "indicator"],
  importPath: "@ctrl-k/lapis",
  subpath: "progress",
  imports: ["Progress", "ProgressLabel", "ProgressValue"],
  usage: [
    "Use for determinate work where the percentage is known; pass `value={null}` for indeterminate progress, or use Spinner for short waits.",
    "Always include a `ProgressLabel` so the bar has an accessible name.",
    "Add `ProgressValue` to show the formatted percentage. Pass `format` (Intl.NumberFormat options) for other units.",
    "Track and indicator are rendered for you. Children (label and value) are laid out above the bar.",
    "To show a measurement that isn't task progress (disk usage, seats taken, targets on a release), use Meter (`role=\"meter\"`). Meter also draws several segments, such as solid and striped shares.",
    "For counts or sizes, set `max` to the total and render `ProgressValue` with a function child `(formattedValue, value) => …` that returns text such as \"3 of 10\". Pass a matching `getAriaValueText` so screen readers hear the same thing.",
    "Set `locale` when you need formatting that doesn't depend on the user's browser (e.g. in tests or screenshots).",
    "When stacking several bars, give each its own `ProgressLabel` naming the item (file name, step).",
  ],
  anatomy: [
    { name: "Progress", description: "Root. Takes `value`, `min` and `max`, and renders the track and indicator." },
    { name: "ProgressLabel", description: "Visible label, linked with `aria-labelledby`." },
    { name: "ProgressValue", description: "Formatted current value, right-aligned. Accepts a `(formattedValue, value) => ReactNode` child for custom text." },
    { name: "ProgressTrack / ProgressIndicator", description: "Bar parts. Exported for custom layouts, rendered automatically by `Progress`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Progress",
      description: "A labelled progress bar with its percentage.",
      controls: [
        control.range("value", "Value", 60, {
          min: 0,
          max: 100,
          description: "Current value between `min` and `max`. `null` means indeterminate.",
          propType: "number | null",
        }),
        control.text("label", "Label", "Uploading files", {
          description: "Content of `ProgressLabel`.",
          propType: "ReactNode",
        }),
        control.boolean("showValue", "Show value", true, {
          description: "Renders `ProgressValue` with the formatted percentage.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Progress value={p.value} className="w-60">
          <ProgressLabel>{p.label}</ProgressLabel>
          {p.showValue && <ProgressValue />}
        </Progress>
      ),
      code: (p) =>
        jsx("Progress", { value: p.value, className: "w-60" }, [
          jsx("ProgressLabel", {}, p.label),
          p.showValue ? "<ProgressValue />" : null,
        ]),
    }),
    defineScenario({
      id: "indeterminate",
      name: "Indeterminate",
      description: "`value={null}` when the total isn't known yet. The bar fills and pulses.",
      controls: [
        control.text("label", "Label", "Connecting to server", {
          description: "Content of `ProgressLabel`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Progress value={null} className="w-60">
          <ProgressLabel>{p.label}</ProgressLabel>
        </Progress>
      ),
      code: (p) =>
        jsx("Progress", { value: expr("null"), className: "w-60" }, jsx("ProgressLabel", {}, p.label)),
    }),
    defineScenario({
      id: "custom-format",
      name: "Custom format",
      description: "Show counts or sizes instead of a percentage with `max`, `format` and a `ProgressValue` render function.",
      controls: [
        control.select("unit", "Unit", ["count", "bytes"] as const, "count", {
          description: "Not a prop: `count` shows \"3 of 10\" with `max={10}`; `bytes` passes a unit `format` with `max={250}`.",
          propType: "—",
        }),
        control.range("percent", "Completion (%)", 30, {
          min: 0,
          max: 100,
          step: 10,
          description: "Not a prop: sets `value` as a share of `max`.",
          propType: "—",
        }),
      ],
      render: (p) => {
        if (p.unit === "count") {
          const value = Math.round(p.percent / 10)
          return (
            <Progress value={value} max={10} getAriaValueText={(_, v) => `${v} of 10 files`} className="w-60">
              <ProgressLabel>Files uploaded</ProgressLabel>
              <ProgressValue>{(_, v) => `${v} of 10`}</ProgressValue>
            </Progress>
          )
        }
        const value = Math.round(p.percent * 2.5)
        return (
          <Progress
            value={value}
            max={250}
            locale="en-US"
            format={MB_FORMAT}
            getAriaValueText={(formatted) => `${formatted} of 250 MB`}
            className="w-60"
          >
            <ProgressLabel>Downloading update</ProgressLabel>
            <ProgressValue>{(formatted) => `${formatted} of 250 MB`}</ProgressValue>
          </Progress>
        )
      },
      code: (p) =>
        p.unit === "count"
          ? jsx(
              "Progress",
              {
                value: Math.round(p.percent / 10),
                max: 10,
                getAriaValueText: expr("(_, value) => `${value} of 10 files`"),
                className: "w-60",
              },
              [jsx("ProgressLabel", {}, "Files uploaded"), jsx("ProgressValue", {}, "{(_, value) => `${value} of 10`}")]
            )
          : jsx(
              "Progress",
              {
                value: Math.round(p.percent * 2.5),
                max: 250,
                locale: "en-US",
                format: expr(`{ style: "unit", unit: "megabyte", maximumFractionDigits: 0 }`),
                getAriaValueText: expr("(formatted) => `${formatted} of 250 MB`"),
                className: "w-60",
              },
              [
                jsx("ProgressLabel", {}, "Downloading update"),
                jsx("ProgressValue", {}, "{(formatted) => `${formatted} of 250 MB`}"),
              ]
            ),
    }),
    defineScenario({
      id: "list",
      name: "Stacked list",
      description: "Several labelled bars for parallel uploads, stacked with `gap-*`.",
      controls: [
        control.range("count", "Items", 3, {
          min: 2,
          max: 4,
          description: "Not a prop: number of uploads in the list.",
          propType: "—",
        }),
        control.boolean("showValue", "Show values", true, {
          description: "Renders `ProgressValue` on each bar.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <div className="flex w-72 flex-col gap-4">
          {UPLOADS.slice(0, p.count).map((file) => (
            <Progress key={file.name} value={file.value}>
              <ProgressLabel className="truncate font-normal">{file.name}</ProgressLabel>
              {p.showValue && <ProgressValue />}
            </Progress>
          ))}
        </div>
      ),
      code: (p) =>
        [
          "const uploads = [",
          ...UPLOADS.slice(0, p.count).map((f) => `  { name: "${f.name}", value: ${f.value} },`),
          "]",
          "",
          jsx("div", { className: "flex w-72 flex-col gap-4" }, [
            "{uploads.map((file) => (",
            indent(
              jsx("Progress", { key: expr("file.name"), value: expr("file.value") }, [
                jsx("ProgressLabel", { className: "truncate font-normal" }, "{file.name}"),
                p.showValue ? "<ProgressValue />" : null,
              ])
            ),
            "))}",
          ]),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [],
    aria: [
      "The root renders `role=\"progressbar\"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and a formatted `aria-valuetext`.",
      "`ProgressLabel` is wired to the root with `aria-labelledby`.",
      "With `value={null}` `aria-valuenow` is omitted, which screen readers announce as indeterminate. Visually the indicator fills the track and pulses (`data-indeterminate`).",
      "`getAriaValueText` sets `aria-valuetext`. Without it, the text is the formatted value (a percentage by default, or the `format` output).",
    ],
    notes: [
      "WCAG 1.1.1 / 4.1.2 Name, Role, Value: without `ProgressLabel` (or `aria-label`) the progressbar has no name. Always label it.",
      "WCAG 1.4.11 Non-text Contrast: the `bg-primary` indicator must reach 3:1 against the `bg-muted` track. Check after re-theming.",
      "WCAG 4.1.3 Status Messages: screen readers don't reliably announce every value change. Announce completion or failure separately, e.g. with a toast.",
      "WCAG 1.4.1 Use of Color: the fill is the only visual signal, so keep `ProgressValue` (or other text) for users who can't judge length.",
    ],
  },
})
