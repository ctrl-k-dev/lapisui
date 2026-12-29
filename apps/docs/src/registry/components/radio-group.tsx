import { useId } from "react"

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@ctrl-k/lapis-react/components/field"
import { RadioGroup, RadioGroupItem } from "@ctrl-k/lapis-react/components/radio-group"

import { control, defineComponent, defineScenario, jsx } from "../define"

const DENSITY = [
  { value: "default", label: "Default" },
  { value: "comfortable", label: "Comfortable" },
  { value: "compact", label: "Compact" },
] as const

const PLANS = [
  { value: "starter", label: "Starter", description: "For individuals. 1 project, community support." },
  { value: "pro", label: "Pro", description: "For small teams. Unlimited projects, email support." },
  { value: "enterprise", label: "Enterprise", description: "SSO, audit logs and a dedicated contact." },
] as const

type Density = (typeof DENSITY)[number]["value"]
type Plan = (typeof PLANS)[number]["value"]

function RadioGroupDemo(p: { legend: string; defaultValue: Density; disabled: boolean; disableCompact: boolean }) {
  const id = useId()
  return (
    <FieldSet className="w-full max-w-sm">
      <FieldLegend variant="label">{p.legend}</FieldLegend>
      <RadioGroup key={p.defaultValue} name="density" defaultValue={p.defaultValue} disabled={p.disabled}>
        {DENSITY.map((d) => {
          const itemDisabled = p.disabled || (p.disableCompact && d.value === "compact")
          return (
            <Field key={d.value} orientation="horizontal" data-disabled={itemDisabled || undefined}>
              <RadioGroupItem
                id={`${id}-${d.value}`}
                value={d.value}
                disabled={p.disableCompact && d.value === "compact" ? true : undefined}
              />
              <FieldLabel htmlFor={`${id}-${d.value}`} className="font-normal">
                {d.label}
              </FieldLabel>
            </Field>
          )
        })}
      </RadioGroup>
    </FieldSet>
  )
}

function RadioWithDescriptions(p: { defaultValue: Plan; disabled: boolean }) {
  const id = useId()
  return (
    <FieldSet className="w-full max-w-sm">
      <FieldLegend variant="label">Plan</FieldLegend>
      <FieldDescription>You can change your plan at any time.</FieldDescription>
      <RadioGroup key={p.defaultValue} name="plan" defaultValue={p.defaultValue} disabled={p.disabled}>
        {PLANS.map((plan) => (
          <Field key={plan.value} orientation="horizontal" data-disabled={p.disabled || undefined}>
            <RadioGroupItem
              id={`${id}-${plan.value}`}
              value={plan.value}
              aria-describedby={`${id}-${plan.value}-description`}
            />
            <FieldContent>
              <FieldLabel htmlFor={`${id}-${plan.value}`}>{plan.label}</FieldLabel>
              <FieldDescription id={`${id}-${plan.value}-description`}>{plan.description}</FieldDescription>
            </FieldContent>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  )
}

function RadioChoiceCards(p: { defaultValue: Plan }) {
  const id = useId()
  return (
    <FieldSet className="w-full max-w-sm">
      <FieldLegend variant="label">Plan</FieldLegend>
      <RadioGroup key={p.defaultValue} name="plan" defaultValue={p.defaultValue}>
        {PLANS.map((plan) => (
          <FieldLabel key={plan.value} htmlFor={`${id}-${plan.value}`}>
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>{plan.label}</FieldTitle>
                <FieldDescription>{plan.description}</FieldDescription>
              </FieldContent>
              <RadioGroupItem id={`${id}-${plan.value}`} value={plan.value} />
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
    </FieldSet>
  )
}

function InvalidRadioGroup(p: { invalid: boolean; error: string }) {
  const id = useId()
  return (
    <FieldSet data-invalid={p.invalid || undefined} className="w-full max-w-sm">
      <FieldLegend variant="label">Delivery speed</FieldLegend>
      <RadioGroup
        name="delivery"
        required
        aria-invalid={p.invalid || undefined}
        aria-describedby={p.invalid ? `${id}-error` : undefined}
      >
        {["Standard", "Express"].map((label) => (
          <Field key={label} orientation="horizontal" data-invalid={p.invalid || undefined}>
            <RadioGroupItem
              id={`${id}-${label}`}
              value={label.toLowerCase()}
              aria-invalid={p.invalid || undefined}
            />
            <FieldLabel htmlFor={`${id}-${label}`} className="font-normal">
              {label}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
      {p.invalid && <FieldError id={`${id}-error`}>{p.error}</FieldError>}
    </FieldSet>
  )
}

export const radioGroupDoc = defineComponent({
  slug: "radio-group",
  name: "Radio Group",
  description: "Lets the user pick exactly one option from a short list.",
  category: "Forms",
  tags: ["radio", "option", "single select", "choice", "exclusive", "form"],
  importPath: "@ctrl-k/lapis",
  subpath: "radio-group",
  imports: ["RadioGroup", "RadioGroupItem"],
  usage: [
    "Use for 2–7 mutually exclusive options that should all be visible. For longer lists use `Select`; for toggling a view or mode inline, use `ToggleGroup`.",
    "Wrap the group in `FieldSet` with a `FieldLegend` that names the question; each option is a horizontal `Field` with `RadioGroupItem` and `FieldLabel`.",
    "Pre-select a sensible default with `defaultValue` unless choosing nothing is meaningful (e.g. a required survey answer).",
    "Order options logically (by size, frequency or price) and keep labels short; put details in a `FieldDescription` per option.",
    "For larger tap targets, use choice cards: wrap each `Field` in a `FieldLabel` so the whole card selects the option.",
    "Use `value` with `onValueChange(value)` to control it. Disable a single option with `disabled` on its `RadioGroupItem`, or the whole group on `RadioGroup` or the `FieldSet` around it.",
  ],
  anatomy: [
    { name: "RadioGroup", description: "Base UI RadioGroup: `role=\"radiogroup\"` container that holds the value and roving focus." },
    { name: "RadioGroupItem", description: "A single radio: `<span role=\"radio\">` plus a hidden input. Needs a unique `value`." },
    { name: "FieldLabel", description: "Visible label for each option, linked with `htmlFor`/`id`." },
    { name: "FieldSet / FieldLegend", description: "Names the whole question." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Radio group",
      description: "Labelled options in a FieldSet.",
      controls: [
        control.text("legend", "Legend", "Density", {
          description: "Content of `FieldLegend`, the name of the question.",
          propType: "ReactNode",
        }),
        control.select("defaultValue", "Default value", ["default", "comfortable", "compact"] as const, "comfortable", {
          description: "Value selected initially (uncontrolled). Use `value` + `onValueChange` to control it.",
          propType: "unknown",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables every item in the group.",
        }),
        control.boolean("disableCompact", "Disable one item", false, {
          description: "Sets `disabled` on the \"Compact\" `RadioGroupItem` only.",
          propType: "—",
        }),
      ],
      render: (p) => <RadioGroupDemo {...p} />,
      code: (p) =>
        jsx("FieldSet", {}, [
          jsx("FieldLegend", { variant: "label" }, p.legend),
          jsx(
            "RadioGroup",
            { name: "density", defaultValue: p.defaultValue, disabled: p.disabled },
            DENSITY.map((d) => {
              const itemDisabled = p.disableCompact && d.value === "compact"
              return jsx("Field", { orientation: "horizontal", "data-disabled": p.disabled || itemDisabled }, [
                jsx("RadioGroupItem", { id: d.value, value: d.value, disabled: itemDisabled }),
                jsx("FieldLabel", { htmlFor: d.value, className: "font-normal" }, d.label),
              ])
            })
          ),
        ]),
    }),
    defineScenario({
      id: "with-descriptions",
      name: "With descriptions",
      description: "Each option has a label and a description in `FieldContent`.",
      controls: [
        control.select("defaultValue", "Default value", ["starter", "pro", "enterprise"] as const, "pro", {
          description: "Value selected initially.",
          propType: "unknown",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables every item in the group.",
        }),
      ],
      render: (p) => <RadioWithDescriptions {...p} />,
      code: (p) =>
        jsx("FieldSet", {}, [
          `<FieldLegend variant="label">Plan</FieldLegend>`,
          "<FieldDescription>You can change your plan at any time.</FieldDescription>",
          jsx(
            "RadioGroup",
            { name: "plan", defaultValue: p.defaultValue, disabled: p.disabled },
            PLANS.map((plan) =>
              jsx("Field", { orientation: "horizontal", "data-disabled": p.disabled }, [
                jsx("RadioGroupItem", {
                  id: plan.value,
                  value: plan.value,
                  "aria-describedby": `${plan.value}-description`,
                }),
                jsx("FieldContent", {}, [
                  jsx("FieldLabel", { htmlFor: plan.value }, plan.label),
                  jsx("FieldDescription", { id: `${plan.value}-description` }, plan.description),
                ]),
              ])
            )
          ),
        ]),
    }),
    defineScenario({
      id: "choice-cards",
      name: "Choice cards",
      description: "Each option is a bordered card. The whole card is the label and click target.",
      controls: [
        control.select("defaultValue", "Default value", ["starter", "pro", "enterprise"] as const, "pro", {
          description: "Value selected initially. The selected card gets a tinted background.",
          propType: "unknown",
        }),
      ],
      render: (p) => <RadioChoiceCards {...p} />,
      code: (p) =>
        jsx("FieldSet", {}, [
          `<FieldLegend variant="label">Plan</FieldLegend>`,
          jsx(
            "RadioGroup",
            { name: "plan", defaultValue: p.defaultValue },
            PLANS.map((plan) =>
              jsx(
                "FieldLabel",
                { htmlFor: plan.value },
                jsx("Field", { orientation: "horizontal" }, [
                  jsx("FieldContent", {}, [
                    jsx("FieldTitle", {}, plan.label),
                    jsx("FieldDescription", {}, plan.description),
                  ]),
                  jsx("RadioGroupItem", { id: plan.value, value: plan.value }),
                ])
              )
            )
          ),
        ]),
    }),
    defineScenario({
      id: "invalid",
      name: "Invalid",
      description: "A required question with no answer after submit.",
      controls: [
        control.boolean("invalid", "Invalid", true, {
          description: "Sets `data-invalid` on the Fields and `aria-invalid` on the group and items.",
          propType: "boolean",
        }),
        control.text("error", "Error", "Choose a delivery speed.", {
          description: "Content of `FieldError`, rendered with `role=\"alert\"`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => <InvalidRadioGroup {...p} />,
      code: (p) =>
        jsx("FieldSet", { "data-invalid": p.invalid }, [
          `<FieldLegend variant="label">Delivery speed</FieldLegend>`,
          jsx(
            "RadioGroup",
            {
              name: "delivery",
              required: true,
              "aria-invalid": p.invalid,
              "aria-describedby": p.invalid ? "delivery-error" : undefined,
            },
            ["Standard", "Express"].map((label) =>
              jsx("Field", { orientation: "horizontal", "data-invalid": p.invalid }, [
                jsx("RadioGroupItem", {
                  id: label.toLowerCase(),
                  value: label.toLowerCase(),
                  "aria-invalid": p.invalid,
                }),
                jsx("FieldLabel", { htmlFor: label.toLowerCase(), className: "font-normal" }, label),
              ])
            )
          ),
          p.invalid ? jsx("FieldError", { id: "delivery-error" }, p.error) : null,
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus into the group, landing on the checked radio (or the first enabled one if none is checked). Tab again leaves the group." },
      { key: "Arrow Down / Arrow Right", action: "Moves focus to the next radio and selects it, wrapping at the end." },
      { key: "Arrow Up / Arrow Left", action: "Moves focus to the previous radio and selects it, wrapping at the start." },
      { key: "Space", action: "Selects the focused radio if it isn't already selected." },
    ],
    aria: [
      "`RadioGroup` renders `role=\"radiogroup\"` with `aria-required`, `aria-disabled` and `aria-readonly` reflecting its props.",
      "Each `RadioGroupItem` is a `<span role=\"radio\">` with `aria-checked`, plus a hidden `<input type=\"radio\">` that carries the `id` and submits the value.",
      "Roving `tabIndex`: only one radio is in the tab order at a time, so the group is a single tab stop. A disabled group leaves the tab order.",
      "`FieldSet`/`FieldLegend` render `<fieldset>`/`<legend>`, which name the group. Alternatively pass `aria-labelledby` to `RadioGroup`.",
      "Disabled items are skipped by arrow-key navigation. If the checked item is the disabled one, Tab still lands on it, so the rest of the group stays reachable.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships: the question must be programmatically tied to the options, via `FieldLegend` or `aria-labelledby`.",
      "WCAG 2.5.8 Target Size (Minimum): the radio is 16px with an expanded `::after` hit area; labels and choice cards add more. Prefer choice cards on touch layouts.",
      "WCAG 1.4.11 Non-text Contrast: the unchecked ring and the selected fill must reach 3:1 against the background.",
      "WCAG 1.4.1 Use of Color: selection is shown by the filled dot, and in choice cards by the radio itself, not only by the card tint.",
      "WCAG 3.3.1 Error Identification: if a required group is left empty, say so in a `FieldError` next to the legend or options.",
      "WCAG 3.2.2 On Input: selecting an option must not trigger navigation or submit the form.",
    ],
  },
})
