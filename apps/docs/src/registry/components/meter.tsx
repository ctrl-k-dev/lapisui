import { Meter, MeterLabel, MeterValue } from "@ctrl-k/lapis-react/components/meter"

import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const GB_FORMAT: Intl.NumberFormatOptions = { style: "unit", unit: "gigabyte", maximumFractionDigits: 1 }

/** "15 of 20, 3 deploying": the text a screen reader hears for the segmented cell. */
function deployText(on: number, deploying: number, total: number) {
  const count = on + deploying
  return deploying > 0 ? `${count} of ${total}, ${deploying} deploying` : `${count} of ${total}`
}

export const meterDoc = defineComponent({
  slug: "meter",
  name: "Meter",
  description: "Shows a measurement against a known maximum, such as storage used or targets on a release, in one or more segments.",
  category: "Data display",
  tags: ["meter", "gauge", "quota", "usage", "capacity", "segmented bar", "stacked bar", "measurement"],
  importPath: "@ctrl-k/lapis",
  subpath: "meter",
  imports: ["Meter", "MeterLabel", "MeterValue"],
  usage: [
    "Use Meter for a value that sits somewhere in a known range and can go up or down: storage used, seats taken, targets on a release. Use Progress for a task that runs to completion.",
    "Pass `value` for one bar, or `segments` for several parts drawn left to right. Each segment has a `value` and a `pattern`: `solid` (done, in place) or `striped` (on its way).",
    "Segment values are amounts stacked on `min`, so `aria-valuenow` is `min` plus their sum and matches the filled length. With more than one segment, `aria-valuetext` is required (TypeScript enforces it, and development builds warn) and must name each part, such as \"15 of 20, 3 deploying\".",
    "Always give the meter a name: a `MeterLabel` child, or `aria-label` when the label is elsewhere (a table header).",
    "Show the numbers as text too, with `MeterValue` or next to the meter. The bar repeats them for the eye.",
    "Color it with a categorical `tone` (1–5), or let it pick up `data-tone` from an ancestor (a table row, a card), so the bar matches the rest of the item. Without a tone the fill is `primary`. Never color it through `className`.",
    "Set `locale` when the formatted value must not depend on the browser, such as in tests, screenshots or server rendering.",
  ],
  anatomy: [
    { name: "Meter", description: "Root (`role=\"meter\"`). Takes `value` or `segments`, `min`, `max`, `tone`, `format` and `locale`, and renders the track." },
    { name: "MeterLabel", description: "Visible label, linked with `aria-labelledby`." },
    { name: "MeterValue", description: "Formatted value, right-aligned. Accepts a `(formattedValue, value) => ReactNode` child for custom text." },
    { name: "MeterTrack / MeterIndicator", description: "Bar parts for a single value. Exported for custom layouts, rendered by `Meter`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Meter",
      description: "Storage used against a quota, with a unit format.",
      controls: [
        control.range("value", "Used (GB)", 6.4, {
          min: 0,
          max: 10,
          step: 0.1,
          description: "Current value between `min` and `max`.",
          propType: "number",
        }),
        control.text("label", "Label", "Storage", {
          description: "Content of `MeterLabel`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Meter
          value={p.value}
          max={10}
          locale="en-US"
          format={GB_FORMAT}
          getAriaValueText={(formatted) => `${formatted} of 10 GB`}
          className="w-60"
        >
          <MeterLabel>{p.label}</MeterLabel>
          <MeterValue>{(formatted) => `${formatted} of 10 GB`}</MeterValue>
        </Meter>
      ),
      code: (p) =>
        jsx(
          "Meter",
          {
            value: p.value,
            max: 10,
            locale: "en-US",
            format: expr(`{ style: "unit", unit: "gigabyte", maximumFractionDigits: 1 }`),
            getAriaValueText: expr("(formatted) => `${formatted} of 10 GB`"),
            className: "w-60",
          },
          [jsx("MeterLabel", {}, p.label), jsx("MeterValue", {}, "{(formatted) => `${formatted} of 10 GB`}")]
        ),
    }),
    defineScenario({
      id: "segments",
      name: "Segments",
      description: "Targets in a stage that run a release: solid for those it is on, striped for those it is being deployed to.",
      controls: [
        control.range("on", "On the release", 12, {
          min: 0,
          max: 20,
          description: "Not a prop: `value` of the solid segment.",
          propType: "—",
        }),
        control.range("deploying", "Deploying", 3, {
          min: 0,
          max: 8,
          description: "Not a prop: `value` of the striped segment.",
          propType: "—",
        }),
        control.select("tone", "Tone", ["none", "1", "2", "3", "4", "5"] as const, "4", {
          description: "Categorical tone of the fill. Without one, an ancestor's `data-tone`, else `primary`.",
          propType: "1 | 2 | 3 | 4 | 5",
        }),
      ],
      render: (p) => {
        const on = Math.min(p.on, 20)
        const deploying = Math.min(p.deploying, 20 - on)
        return (
          <Meter
            max={20}
            segments={[{ value: on }, { value: deploying, pattern: "striped" }]}
            aria-valuetext={deployText(on, deploying, 20)}
            tone={p.tone === "none" ? undefined : (Number(p.tone) as 1 | 2 | 3 | 4 | 5)}
            className="w-44"
          >
            <MeterLabel>Staging</MeterLabel>
            <MeterValue>{() => `${on + deploying} of 20`}</MeterValue>
          </Meter>
        )
      },
      code: (p) => {
        const on = Math.min(p.on, 20)
        const deploying = Math.min(p.deploying, 20 - on)
        return jsx(
          "Meter",
          {
            max: 20,
            segments: expr(`[{ value: ${on} }, { value: ${deploying}, pattern: "striped" }]`),
            "aria-valuetext": deployText(on, deploying, 20),
            tone: p.tone === "none" ? undefined : expr(p.tone),
            className: "w-44",
          },
          [jsx("MeterLabel", {}, "Staging"), jsx("MeterValue", {}, `{() => "${on + deploying} of 20"}`)]
        )
      },
    }),
    defineScenario({
      id: "in-table",
      name: "In a table",
      description: "A count over the bar, the striped share as text under it, the stage name from the column header, and the tone from the row's `data-tone`.",
      controls: [
        control.boolean("deploying", "Deploying", true, {
          description: "Not a prop: adds a striped segment and its line of text.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const deploying = p.deploying ? 3 : 0
        return (
          <table className="text-sm">
            <thead>
              <tr>
                <th scope="col" className="px-2 text-left font-medium text-muted-foreground">
                  Staging
                </th>
                <th scope="col" className="px-2 text-left font-medium text-muted-foreground">
                  Production
                </th>
              </tr>
            </thead>
            <tbody>
              <tr data-tone="1">
                <td className="w-36 px-2 py-1 align-top">
                  <span aria-hidden="true" className="mb-1 block font-semibold tabular-nums">
                    {12 + deploying} <span className="font-normal text-muted-foreground">of 20</span>
                  </span>
                  <Meter
                    max={20}
                    segments={[{ value: 12 }, { value: deploying, pattern: "striped" }]}
                    aria-label="Staging"
                    aria-valuetext={deployText(12, deploying, 20)}
                  />
                  {deploying > 0 && (
                    <span aria-hidden="true" className="mt-0.5 block text-xs text-muted-foreground">
                      {deploying} deploying
                    </span>
                  )}
                </td>
                <td className="w-36 px-2 py-1 align-top">
                  <span aria-hidden="true" className="mb-1 block font-semibold tabular-nums">
                    2 <span className="font-normal text-muted-foreground">of 8</span>
                  </span>
                  <Meter max={8} value={2} aria-label="Production" aria-valuetext="2 of 8" />
                </td>
              </tr>
            </tbody>
          </table>
        )
      },
      code: (p) => {
        const deploying = p.deploying ? 3 : 0
        return jsx("td", { "data-tone": "1" }, [
          jsx("span", { "aria-hidden": "true", className: "mb-1 block font-semibold tabular-nums" }, [
            `${12 + deploying} <span className="font-normal text-muted-foreground">of 20</span>`,
          ]),
          jsx("Meter", {
            max: 20,
            segments: expr(`[{ value: 12 }, { value: ${deploying}, pattern: "striped" }]`),
            "aria-label": "Staging",
            "aria-valuetext": deployText(12, deploying, 20),
          }),
          deploying > 0
            ? jsx("span", { "aria-hidden": "true", className: "mt-0.5 block text-xs text-muted-foreground" }, `${deploying} deploying`)
            : null,
        ])
      },
    }),
  ],
  a11y: {
    keyboard: [],
    aria: [
      "The root renders `role=\"meter\"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and `aria-valuetext`.",
      "With `segments`, `aria-valuenow` is `min` plus the sum of the segment values, clamped to `max`. The parts are only in `aria-valuetext`, which is required when there is more than one segment.",
      "`MeterLabel` is wired to the root with `aria-labelledby`. In a table, `aria-label` can repeat the column header.",
      "Visible numbers that only repeat `aria-valuetext` can be `aria-hidden`, so a screen reader hears them once.",
    ],
    notes: [
      "WCAG 1.1.1 / 4.1.2 Name, Role, Value: label every meter. A meter is a measurement, not task progress; use Progress (`role=\"progressbar\"`) for an upload or a job.",
      "WCAG 1.4.1 Use of Color: solid and striped segments differ by pattern, not only by color, and the numbers are also shown as text.",
      "WCAG 1.4.11 Non-text Contrast: the fill and the stripes reach 3:1 against the `muted` track and the page in both themes, for `primary` and all five tones (lowest: tone 1 on the dark track, 3.39:1). The docs contrast audit measures every segment.",
      "WCAG 2.3.3 Animation from Interactions: the stripes never move. A width change transitions, and not at all with reduced motion.",
      "Forced colors (Windows High Contrast): the track gets an outline, solid segments are drawn in `CanvasText` and stripes in `CanvasText` on `Canvas`, so both stay visible and distinct.",
    ],
  },
})
