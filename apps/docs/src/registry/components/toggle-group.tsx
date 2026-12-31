import { useId, useState } from "react"
import {
  BoldIcon,
  ItalicIcon,
  LayoutGridIcon,
  ListIcon,
  TextAlignCenterIcon,
  TextAlignEndIcon,
  TextAlignJustifyIcon,
  TextAlignStartIcon,
  UnderlineIcon,
} from "lucide-react"

import { Field, FieldTitle } from "@ctrl-k/lapis-react/components/field"
import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const VARIANTS = ["default", "outline"] as const
const SIZES = ["sm", "default", "lg"] as const

const VIEWS = [
  { value: "list", label: "List", icon: ListIcon, iconName: "ListIcon" },
  { value: "grid", label: "Grid", icon: LayoutGridIcon, iconName: "LayoutGridIcon" },
] as const

function SingleDemo(p: { variant: (typeof VARIANTS)[number]; size: (typeof SIZES)[number]; spacing: string }) {
  const id = useId()
  return (
    <Field orientation="horizontal" className="w-fit">
      <FieldTitle id={id}>View</FieldTitle>
      <ToggleGroup
        variant={p.variant}
        size={p.size}
        spacing={Number(p.spacing)}
        defaultValue={["list"]}
        aria-labelledby={id}
      >
        {VIEWS.map(({ value, label, icon: Icon }) => (
          <ToggleGroupItem key={value} value={value}>
            <Icon data-icon="inline-start" />
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Field>
  )
}

const ALIGNMENTS = [
  { value: "start", label: "Align start", icon: TextAlignStartIcon, iconName: "TextAlignStartIcon" },
  { value: "center", label: "Align center", icon: TextAlignCenterIcon, iconName: "TextAlignCenterIcon" },
  { value: "end", label: "Align end", icon: TextAlignEndIcon, iconName: "TextAlignEndIcon" },
  { value: "justify", label: "Justify", icon: TextAlignJustifyIcon, iconName: "TextAlignJustifyIcon" },
] as const

const DAYS = [
  { value: "mon", short: "M", label: "Monday" },
  { value: "tue", short: "T", label: "Tuesday" },
  { value: "wed", short: "W", label: "Wednesday" },
  { value: "thu", short: "T", label: "Thursday" },
  { value: "fri", short: "F", label: "Friday" },
  { value: "sat", short: "S", label: "Saturday" },
  { value: "sun", short: "S", label: "Sunday" },
] as const

function DaysDemo(p: { spacing: string; disabled: boolean }) {
  const id = useId()
  return (
    <Field data-disabled={p.disabled || undefined} className="w-fit">
      <FieldTitle id={id}>Repeat on</FieldTitle>
      <ToggleGroup
        multiple
        variant="outline"
        spacing={Number(p.spacing)}
        defaultValue={["mon", "wed", "fri"]}
        disabled={p.disabled}
        aria-labelledby={id}
      >
        {DAYS.map((d) => (
          <ToggleGroupItem key={d.value} value={d.value} aria-label={d.label}>
            {d.short}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Field>
  )
}

const RELEASES = [
  { id: "r42", number: 42, tone: 4, age: "5h" },
  { id: "r41", number: 41, tone: 1, age: "1d" },
  { id: "r40", number: 40, tone: 3, age: "3d" },
  { id: "r39", number: 39, tone: 5, age: "6d" },
] as const

function TonesDemo(p: { picked: string }) {
  const [picked, setPicked] = useState<string[]>(p.picked === "none" ? [] : [p.picked])
  return (
    <ToggleGroup variant="outline" className="flex-wrap" aria-label="Releases in the pipeline" value={picked} onValueChange={setPicked}>
      {RELEASES.map((r) => (
        <ToggleGroupItem key={r.id} value={r.id} tone={r.tone}>
          R{r.number}
          <span className="font-normal">{r.age}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export const toggleGroupDoc = defineComponent({
  slug: "toggle-group",
  name: "Toggle Group",
  description: "A set of toggle buttons where one or several options can be pressed.",
  category: "Actions",
  tags: ["segmented control", "button group", "toolbar", "formatting", "toggle", "options"],
  importPath: "@ctrl-k/lapis",
  subpath: "toggle-group",
  imports: ["ToggleGroup", "ToggleGroupItem"],
  usage: [
    "Use for a small set of related options, such as text formatting or view modes (list / grid).",
    "Single selection is the default. Set `multiple` to allow several pressed items.",
    "Each item needs a `value`. `value` / `defaultValue` on the group are always arrays, even in single mode.",
    "`variant` and `size` set on the group apply to every item. Use `spacing={0}` for a joined, segmented look.",
    "Give icon-only items an `aria-label`, which they also show in a tooltip on hover and keyboard focus, and the group an `aria-label` describing the set.",
    "With a visible caption, render it as `FieldTitle` with an `id` and point the group's `aria-labelledby` at it (ToggleGroup isn't labelable, so FieldLabel's `htmlFor` won't work).",
    "Set `orientation=\"vertical\"` to stack items; arrow-key navigation switches to Up/Down. Combine with `spacing={0}` for a vertical segmented control.",
    "In single mode, clicking the pressed item un-presses it, leaving no value. Guard against an empty array in `onValueChange` if a value is required.",
    "Items that stand for categories (releases, teams) can take a categorical `tone` (1–5): with `variant=\"outline\"` the border takes the tone and a pressed item fills with it. A `data-tone` on a wrapper tones every item inside. Don't color items through `className`.",
  ],
  anatomy: [
    { name: "ToggleGroup", description: "Root. Manages pressed values, roving focus, variant, size and spacing." },
    { name: "ToggleGroupItem", description: "A Toggle with a `value`, styled by the group." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Toggle Group",
      description: "Text-formatting toggles.",
      controls: [
        control.select("variant", "Variant", ["default", "outline"] as const, "outline", {
          description: "Visual style applied to every item.",
          propType: `"default" | "outline"`,
        }),
        control.select("size", "Size", ["sm", "default", "lg"] as const, "default", {
          description: "Size applied to every item.",
          propType: `"sm" | "default" | "lg"`,
        }),
        control.boolean("multiple", "Multiple", true, {
          description: "Allows more than one item to be pressed at once.",
        }),
        control.select("spacing", "Spacing", ["0", "1", "2"] as const, "2", {
          description: "Gap between items in spacing units. `0` joins them into one segmented control.",
          propType: "number",
        }),
        control.select("orientation", "Orientation", ["horizontal", "vertical"] as const, "horizontal", {
          description: "Stacks the items vertically and switches arrow-key navigation to Up/Down.",
          propType: `"horizontal" | "vertical"`,
        }),
      ],
      render: (p) => (
        <ToggleGroup
          key={String(p.multiple)}
          variant={p.variant}
          size={p.size}
          multiple={p.multiple}
          spacing={Number(p.spacing)}
          orientation={p.orientation}
          defaultValue={["bold"]}
          aria-label="Text formatting"
        >
          <ToggleGroupItem value="bold" aria-label="Toggle bold">
            <BoldIcon />
          </ToggleGroupItem>
          <ToggleGroupItem value="italic" aria-label="Toggle italic">
            <ItalicIcon />
          </ToggleGroupItem>
          <ToggleGroupItem value="underline" aria-label="Toggle underline">
            <UnderlineIcon />
          </ToggleGroupItem>
        </ToggleGroup>
      ),
      code: (p) =>
        jsx(
          "ToggleGroup",
          {
            variant: nd(p.variant, "default"),
            size: nd(p.size, "default"),
            multiple: p.multiple,
            spacing: p.spacing === "2" ? undefined : expr(p.spacing),
            orientation: nd(p.orientation, "horizontal"),
            defaultValue: expr(`["bold"]`),
            "aria-label": "Text formatting",
          },
          [
            jsx("ToggleGroupItem", { value: "bold", "aria-label": "Toggle bold" }, "<BoldIcon />"),
            jsx("ToggleGroupItem", { value: "italic", "aria-label": "Toggle italic" }, "<ItalicIcon />"),
            jsx(
              "ToggleGroupItem",
              { value: "underline", "aria-label": "Toggle underline" },
              "<UnderlineIcon />"
            ),
          ]
        ),
    }),
    defineScenario({
      id: "single",
      name: "Single selection",
      description: "A view switcher with text items, labelled by a FieldTitle.",
      controls: [
        control.select("variant", "Variant", VARIANTS, "outline", {
          description: "Visual style applied to every item.",
        }),
        control.select("size", "Size", SIZES, "default", {
          description: "Size applied to every item.",
        }),
        control.select("spacing", "Spacing", ["0", "1", "2"] as const, "0", {
          description: "Gap between items. `0` joins them into one segmented control.",
          propType: "number",
        }),
      ],
      render: (p) => <SingleDemo {...p} />,
      code: (p) =>
        jsx("Field", { orientation: "horizontal" }, [
          jsx("FieldTitle", { id: "view-label" }, "View"),
          jsx(
            "ToggleGroup",
            {
              variant: nd(p.variant, "default"),
              size: nd(p.size, "default"),
              spacing: p.spacing === "2" ? undefined : expr(p.spacing),
              defaultValue: expr(`["list"]`),
              "aria-labelledby": "view-label",
            },
            VIEWS.map((v) =>
              jsx("ToggleGroupItem", { value: v.value }, [`<${v.iconName} data-icon="inline-start" />`, v.label])
            )
          ),
        ]),
    }),
    defineScenario({
      id: "vertical",
      name: "Vertical",
      description: "Text alignment options stacked vertically and joined with `spacing={0}`.",
      controls: [
        control.select("orientation", "Orientation", ["horizontal", "vertical"] as const, "vertical", {
          description: "Stacks the items and switches arrow-key navigation to Up/Down.",
          propType: `"horizontal" | "vertical"`,
        }),
        control.select("spacing", "Spacing", ["0", "1", "2"] as const, "0", {
          description: "Gap between items. `0` joins them.",
          propType: "number",
        }),
        control.select("size", "Size", SIZES, "default", {
          description: "Size applied to every item.",
        }),
      ],
      render: (p) => (
        <ToggleGroup
          variant="outline"
          size={p.size}
          spacing={Number(p.spacing)}
          orientation={p.orientation}
          defaultValue={["start"]}
          aria-label="Text alignment"
        >
          {ALIGNMENTS.map(({ value, label, icon: Icon }) => (
            <ToggleGroupItem key={value} value={value} aria-label={label}>
              <Icon />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ),
      code: (p) =>
        jsx(
          "ToggleGroup",
          {
            variant: "outline",
            size: nd(p.size, "default"),
            spacing: p.spacing === "2" ? undefined : expr(p.spacing),
            orientation: nd(p.orientation, "horizontal"),
            defaultValue: expr(`["start"]`),
            "aria-label": "Text alignment",
          },
          ALIGNMENTS.map((a) => jsx("ToggleGroupItem", { value: a.value, "aria-label": a.label }, `<${a.iconName} />`))
        ),
    }),
    defineScenario({
      id: "tones",
      name: "Categorical tones",
      description: "One pill per release, each in its own tone: single, clearable, one Tab stop. The pressed pill fills with its tone.",
      controls: [
        control.select("picked", "Pressed", ["none", "r42", "r41", "r40", "r39"] as const, "r41", {
          description: "Not a prop: the initial `value` (single selection; press it again to clear).",
          propType: "—",
        }),
      ],
      render: (p) => <TonesDemo key={p.picked} {...p} />,
      code: (p) =>
        [
          `const [picked, setPicked] = useState<string[]>(${p.picked === "none" ? "[]" : `["${p.picked}"]`})`,
          "",
          jsx(
            "ToggleGroup",
            {
              variant: "outline",
              className: "flex-wrap",
              "aria-label": "Releases in the pipeline",
              value: expr("picked"),
              onValueChange: expr("setPicked"),
            },
            RELEASES.map((r) =>
              jsx("ToggleGroupItem", { value: r.id, tone: r.tone }, [
                `R${r.number}`,
                `<span className="font-normal">${r.age}</span>`,
              ])
            )
          ),
        ].join("\n"),
    }),
    defineScenario({
      id: "multiple",
      name: "Multiple selection",
      description: "Pick several weekdays. Single-letter items each carry a full-name `aria-label`.",
      controls: [
        control.select("spacing", "Spacing", ["0", "1", "2"] as const, "1", {
          description: "Gap between items.",
          propType: "number",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables every item in the group.",
        }),
      ],
      render: (p) => <DaysDemo {...p} />,
      code: (p) =>
        jsx("Field", { "data-disabled": p.disabled }, [
          jsx("FieldTitle", { id: "repeat-label" }, "Repeat on"),
          jsx(
            "ToggleGroup",
            {
              multiple: true,
              variant: "outline",
              spacing: p.spacing === "2" ? undefined : expr(p.spacing),
              defaultValue: expr(`["mon", "wed", "fri"]`),
              disabled: p.disabled,
              "aria-labelledby": "repeat-label",
            },
            DAYS.map((d) => jsx("ToggleGroupItem", { value: d.value, "aria-label": d.label }, d.short))
          ),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus into the group (to the pressed or first item) and then out of it." },
      { key: "Arrow Right / Arrow Left", action: "Horizontal groups: moves focus to the next or previous item, wrapping at the ends." },
      { key: "Arrow Down / Arrow Up", action: "Vertical groups (`orientation=\"vertical\"`): moves focus to the next or previous item." },
      { key: "Home / End", action: "Moves focus to the first or last item." },
      { key: "Space / Enter", action: "Toggles the focused item." },
    ],
    aria: [
      "The root renders `role=\"group\"`; label it with `aria-label` or `aria-labelledby`.",
      "Each item is a native `<button>` with `aria-pressed`, in both single and multiple mode.",
      "Roving `tabIndex` keeps only one item in the tab order, so the group is a single Tab stop.",
      "`orientation` makes arrow-key navigation follow the layout, and the root gets `data-orientation` for styling.",
    ],
    notes: [
      "WCAG 4.1.2 Name, Role, Value: icon-only items need an `aria-label` each; the icon itself is decorative.",
      "WCAG 2.5.3 Label in Name: abbreviated items (\"M\" for Monday) get the full name as `aria-label`. Speech-input users may say the visible letter, so keep abbreviations predictable.",
      "WCAG 1.4.11 Non-text Contrast: pressed items have a `bg-muted` fill and a 1px `foreground` outline. The fill alone is about 1.1:1; the outline reaches 3:1 in both variants, also when items are joined with `spacing={0}`.",
      "WCAG 1.4.1 Use of Color: a tone tells items apart but never alone: keep the name (\"R42\") in the item. Pressed toned items fill with the tone and switch to `tone-foreground` text (4.5:1 in both themes); the tone border reaches 3:1 against the page.",
      "WCAG 2.1.1 Keyboard: arrow keys move focus but don't change the pressed state; users press Space or Enter. Explain this pattern if the group behaves like a radio set.",
      "WCAG 2.5.8 Target Size: with `size=\"sm\"` and `spacing={0}` items are at least 32px wide and touch each other. Keep the default size on touch layouts.",
    ],
  },
})
