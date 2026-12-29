import { useId, useState } from "react"

import { Field, FieldLabel } from "@ctrl-k/lapis-react/components/field"
import { Slider } from "@ctrl-k/lapis-react/components/slider"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

function VolumeSlider(p: {
  defaultValue: number
  orientation: "horizontal" | "vertical"
  disabled: boolean
}) {
  const id = useId()
  const [value, setValue] = useState(p.defaultValue)
  const horizontal = p.orientation === "horizontal"
  return (
    <Field data-disabled={p.disabled || undefined} className={horizontal ? "w-full max-w-sm" : "w-fit"}>
      <div className="flex items-center justify-between gap-4">
        <FieldLabel htmlFor={id}>Volume</FieldLabel>
        <span className="text-sm text-muted-foreground tabular-nums">{value}</span>
      </div>
      <div className={horizontal ? undefined : "h-40"}>
        <Slider
          value={value}
          onValueChange={(v) => setValue(v as number)}
          orientation={p.orientation}
          disabled={p.disabled}
          id={id}
        />
      </div>
    </Field>
  )
}

function PriceRangeSlider(p: { step: number; minStepsBetweenValues: number; disabled: boolean }) {
  const id = useId()
  const [value, setValue] = useState([25, 75])
  return (
    <Field data-disabled={p.disabled || undefined} className="w-full max-w-sm">
      <div className="flex items-center justify-between gap-4">
        <FieldLabel htmlFor={id}>Price range</FieldLabel>
        <span className="text-sm text-muted-foreground tabular-nums">
          ${value[0]} – ${value[1]}
        </span>
      </div>
      <Slider
        value={value}
        onValueChange={(v) => setValue(v as number[])}
        step={p.step}
        minStepsBetweenValues={p.minStepsBetweenValues}
        disabled={p.disabled}
        id={id}
      />
    </Field>
  )
}

const TICKS = [0, 25, 50, 75, 100]

function SteppedSlider(p: { step: number; largeStep: number; showTicks: boolean }) {
  const labelId = useId()
  const [value, setValue] = useState(75)
  return (
    <Field className="w-full max-w-sm">
      <div className="flex items-center justify-between gap-4">
        <FieldLabel id={labelId}>Opacity</FieldLabel>
        <span className="text-sm text-muted-foreground tabular-nums">{value}%</span>
      </div>
      <Slider
        value={value}
        onValueChange={(v) => setValue(v as number)}
        step={p.step}
        largeStep={p.largeStep}
        format={{ style: "unit", unit: "percent" }}
        aria-labelledby={labelId}
      />
      {p.showTicks && (
        <div aria-hidden="true" className="flex justify-between text-xs text-muted-foreground tabular-nums">
          {TICKS.map((t) => (
            <span key={t}>{t}%</span>
          ))}
        </div>
      )}
    </Field>
  )
}

export const sliderDoc = defineComponent({
  slug: "slider",
  name: "Slider",
  description: "Lets users pick a value or range by dragging a thumb along a track.",
  category: "Forms",
  tags: ["range", "input", "volume", "range slider", "form", "number"],
  importPath: "@ctrl-k/lapis",
  subpath: "slider",
  imports: ["Slider"],
  usage: [
    "Use for approximate values where the relative position matters (volume, opacity, price range). For exact numbers, use an Input or NumberField.",
    "Pass a number to `defaultValue` / `value` for a single thumb, or an array of two numbers for a range. A thumb is rendered per value.",
    "Set `min`, `max` and `step` to match the domain. Defaults are 0, 100 and 1.",
    "Every slider needs an accessible name. Prefer a visible `FieldLabel`: pair its `htmlFor` with the Slider's `id`, or give the label an `id` and reference it with `aria-labelledby`. Use `aria-label` only when the purpose is visually obvious. Show the current value next to the label.",
    "Range thumbs are named \"Minimum\" and \"Maximum\" by default (inside the labelled group); with `htmlFor` + `id` they read \"<label> minimum\" / \"<label> maximum\". Override with `getAriaLabel(index)`.",
    "Vertical sliders need a height on their container; the control has a `min-h-40` floor.",
    "Use `format` (Intl.NumberFormat options) so screen readers hear \"75%\" rather than \"75\". Scale labels under the track are visual only; mark them `aria-hidden`.",
    "In a range, `minStepsBetweenValues` keeps the thumbs a minimum number of steps apart.",
  ],
  anatomy: [
    { name: "Slider", description: "Base UI Slider.Root (`role=\"group\"`). Renders the control, track, range indicator and one thumb per value." },
    { name: "Track / range", description: "The `bg-muted` track and the `bg-primary` filled part between `min` (or the first thumb) and the value." },
    { name: "Thumb", description: "Draggable handle containing a visually hidden `<input type=\"range\">`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Slider",
      description: "A single-thumb slider.",
      controls: [
        control.range("defaultValue", "Default value", 50, {
          min: 0,
          max: 100,
          description: "Initial value (uncontrolled). Pass an array: one item per thumb.",
          propType: "number[]",
        }),
        control.select("orientation", "Orientation", ["horizontal", "vertical"] as const, "horizontal", {
          description: "Direction of the track. Also changes which arrow keys move the thumb.",
          propType: `"horizontal" | "vertical"`,
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Prevents interaction and dims the control.",
        }),
      ],
      render: (p) => <VolumeSlider key={p.defaultValue} {...p} />,
      code: (p) =>
        [
          `const [value, setValue] = useState(${p.defaultValue})`,
          "",
          jsx("Field", { "data-disabled": p.disabled, className: p.orientation === "horizontal" ? "max-w-sm" : undefined }, [
            jsx("div", { className: "flex items-center justify-between gap-4" }, [
              jsx("FieldLabel", { htmlFor: "volume" }, "Volume"),
              jsx("span", { className: "text-sm text-muted-foreground tabular-nums" }, "{value}"),
            ]),
            jsx("Slider", {
              value: expr("value"),
              onValueChange: expr("(v) => setValue(v as number)"),
              orientation: nd(p.orientation, "horizontal"),
              disabled: p.disabled,
              id: "volume",
            }),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "range",
      name: "Range",
      description: "Two thumbs selecting a minimum and maximum.",
      controls: [
        control.range("step", "Step", 5, {
          min: 1,
          max: 25,
          description: "Increment between values, also the arrow-key step.",
          propType: "number",
        }),
        control.number("minStepsBetweenValues", "Min steps between", 0, {
          min: 0,
          max: 10,
          description: "Minimum number of `step`s the two thumbs must stay apart.",
          propType: "number",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Prevents interaction and dims the control.",
        }),
      ],
      render: (p) => <PriceRangeSlider {...p} />,
      code: (p) =>
        [
          "const [value, setValue] = useState([25, 75])",
          "",
          jsx("Field", { "data-disabled": p.disabled, className: "max-w-sm" }, [
            jsx("div", { className: "flex items-center justify-between gap-4" }, [
              jsx("FieldLabel", { htmlFor: "price" }, "Price range"),
              jsx("span", { className: "text-sm text-muted-foreground tabular-nums" }, "${value[0]} – ${value[1]}"),
            ]),
            jsx("Slider", {
              value: expr("value"),
              onValueChange: expr("(v) => setValue(v as number[])"),
              step: nd(p.step, 1),
              minStepsBetweenValues: nd(p.minStepsBetweenValues, 0),
              disabled: p.disabled,
              id: "price",
            }),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "stepped",
      name: "Steps and scale",
      description: "A percentage slider with a coarse step, formatted value and a scale under the track.",
      controls: [
        control.select("step", "Step", ["1", "5", "25"] as const, "25", {
          description: "Increment between values, also the arrow-key step.",
          propType: "number",
        }),
        control.select("largeStep", "Large step", ["10", "25", "50"] as const, "25", {
          description: "Amount for Page Up/Down and Shift + Arrow.",
          propType: "number",
        }),
        control.boolean("showTicks", "Show scale", true, {
          description: "Demo only: `aria-hidden` labels under the track.",
          propType: "—",
        }),
      ],
      render: (p) => <SteppedSlider step={Number(p.step)} largeStep={Number(p.largeStep)} showTicks={p.showTicks} />,
      code: (p) =>
        [
          "const [value, setValue] = useState(75)",
          "",
          jsx("Field", { className: "max-w-sm" }, [
            jsx("div", { className: "flex items-center justify-between gap-4" }, [
              jsx("FieldLabel", { id: "opacity-label" }, "Opacity"),
              jsx("span", { className: "text-sm text-muted-foreground tabular-nums" }, "{value}%"),
            ]),
            jsx("Slider", {
              value: expr("value"),
              onValueChange: expr("(v) => setValue(v as number)"),
              step: nd(Number(p.step), 1),
              largeStep: nd(Number(p.largeStep), 10),
              format: expr(`{ style: "unit", unit: "percent" }`),
              "aria-labelledby": "opacity-label",
            }),
            p.showTicks
              ? jsx(
                  "div",
                  { "aria-hidden": "true", className: "flex justify-between text-xs text-muted-foreground tabular-nums" },
                  TICKS.map((t) => jsx("span", {}, `${t}%`))
                )
              : null,
          ]),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Arrow Right / Arrow Up", action: "Increases the focused thumb by one `step`." },
      { key: "Arrow Left / Arrow Down", action: "Decreases the focused thumb by one `step`." },
      { key: "Shift + Arrow", action: "Changes the value by `largeStep` (default 10)." },
      { key: "Page Up / Page Down", action: "Increases or decreases the value by `largeStep`." },
      { key: "Home / End", action: "Sets the thumb to `min` / `max` (bounded by the other thumb in a range)." },
      { key: "Tab", action: "Moves focus between thumbs, then out of the slider." },
    ],
    aria: [
      "Each thumb contains a visually hidden `<input type=\"range\">`, which exposes the `slider` role with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and `aria-orientation`.",
      "In a range slider, each thumb's default `aria-valuetext` reads \"25 start range\" / \"75 end range\".",
      "The root renders `role=\"group\"`. `aria-labelledby` on `Slider` labels the group and is forwarded by Base UI to every thumb input; `aria-label` is applied to the group and passed to the thumb by Lapis.",
      "`id` on `Slider` is set on the first thumb's input (not the root), so `<FieldLabel htmlFor>` names it and clicking the label focuses it. In a range, Lapis also points every thumb and the group at that label with `aria-labelledby`. `aria-label`, `aria-labelledby` and `getAriaLabel` take precedence.",
      "Range thumbs get `aria-label` \"Minimum\" / \"Maximum\" (or \"<aria-label> minimum\" / \"... maximum\" when `aria-label` is set), so each input has a distinct name inside the labelled group. Override with `getAriaLabel(index)`; add units with `getAriaValueText`.",
      "`aria-describedby` and `aria-invalid` on `Slider` are set on every thumb input, the element that takes focus.",
      "When `disabled`, the inputs are disabled and the root gets `data-disabled`.",
      "`format` also sets each thumb's `aria-valuetext` (e.g. \"75%\"), unless `getAriaValueText` overrides it.",
    ],
    notes: [
      "WCAG 4.1.2 Name, Role, Value / 1.3.1: a slider without a name fails axe `label` on the hidden range input. Always pair a visible label (`htmlFor` + `id`, or `aria-labelledby`), or pass `aria-label`.",
      "WCAG 1.4.11 Non-text Contrast: the white thumb relies on its `border-ring` outline, and the `bg-primary` range on the `bg-muted` track. Both need 3:1 against adjacent colours, especially in dark mode.",
      "WCAG 2.5.7 Dragging Movements: clicking the track jumps the thumb there, which provides a single-pointer alternative to dragging.",
      "WCAG 2.5.8 Target Size: the thumb is 12px but has an invisible `after:-inset-2` hit area (28px). Keep at least 24px of spacing around it.",
      "WCAG 1.3.1 Info and Relationships: show the current value as text (e.g. next to the label). The thumb position alone doesn't convey a precise value.",
    ],
  },
})
