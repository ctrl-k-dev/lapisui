import { BoldIcon, ItalicIcon, UnderlineIcon } from "lucide-react"

import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

export const toggleGroupDoc = defineComponent({
  slug: "toggle-group",
  name: "Toggle Group",
  description: "A set of toggle buttons where one or several options can be pressed.",
  category: "Actions",
  tags: ["segmented control", "button group", "toolbar", "formatting", "toggle", "options"],
  importPath: "@ctrl-k/lapis-react/components/toggle-group",
  imports: ["ToggleGroup", "ToggleGroupItem"],
  usage: [
    "Use for a small set of related options, such as text formatting or view modes (list / grid).",
    "Single selection is the default. Set `multiple` to allow several pressed items.",
    "Each item needs a `value`. `value` / `defaultValue` on the group are always arrays, even in single mode.",
    "`variant` and `size` set on the group apply to every item. Use `spacing={0}` for a joined, segmented look.",
    "Give icon-only items an `aria-label`, and the group an `aria-label` describing the set.",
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
      "`orientation` is passed to Base UI, so arrow-key navigation follows the layout, and the root gets `data-orientation` for styling.",
    ],
    notes: [
      "WCAG 4.1.2 Name, Role, Value: icon-only items need an `aria-label` each; the icon itself is decorative.",
      "WCAG 1.4.11 Non-text Contrast: pressed items use a `bg-muted` fill. Use the `outline` variant (or check 3:1) so pressed and unpressed items are distinguishable.",
      "WCAG 2.1.1 Keyboard: arrow keys move focus but don't change the pressed state; users press Space or Enter. Explain this pattern if the group behaves like a radio set.",
      "WCAG 2.5.8 Target Size: with `size=\"sm\"` and `spacing={0}` items are 28px wide and touch each other. Keep the default size on touch layouts.",
    ],
  },
})
