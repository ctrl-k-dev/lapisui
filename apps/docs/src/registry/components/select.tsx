import { useId, type ReactNode } from "react"

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@ctrl-k/lapis-react/components/field"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@ctrl-k/lapis-react/components/select"

import { control, defineComponent, defineScenario, expr, indent, jsx, nd } from "../define"

type Item = { label: string; value: string | null }

const FRUITS: Item[] = [
  { label: "Apple", value: "apple" },
  { label: "Banana", value: "banana" },
  { label: "Blueberry", value: "blueberry" },
  { label: "Grapes", value: "grapes" },
  { label: "Pineapple", value: "pineapple" },
]

const VEGETABLES: Item[] = [
  { label: "Aubergine", value: "aubergine" },
  { label: "Broccoli", value: "broccoli" },
  { label: "Carrot", value: "carrot" },
  { label: "Leek", value: "leek" },
]

const TIMEZONES: Item[] = [
  { label: "Pacific Time (PT)", value: "america-los_angeles" },
  { label: "Eastern Time (ET)", value: "america-new_york" },
  { label: "Greenwich Mean Time (GMT)", value: "europe-london" },
  { label: "Central European Time (CET)", value: "europe-berlin" },
  { label: "Japan Standard Time (JST)", value: "asia-tokyo" },
]

/** Formats an items array as a `const name = [...]` declaration. */
function itemsDecl(name: string, items: Item[]): string {
  const rows = items.map(
    (item) =>
      `  { label: ${JSON.stringify(item.label)}, value: ${
        item.value === null ? "null" : JSON.stringify(item.value)
      } },`
  )
  return `const ${name} = [\n${rows.join("\n")}\n]`
}

function itemsMap(source: string): string {
  return [
    `{${source}.map((item) => (`,
    indent(`<SelectItem key={item.label} value={item.value}>`),
    indent("{item.label}", 2),
    indent("</SelectItem>"),
    "))}",
  ].join("\n")
}

const size = control.select("size", "Size", ["sm", "default"] as const, "default", {
  description: "Height of the trigger. Set on `SelectTrigger`.",
})
const disabled = control.boolean("disabled", "Disabled", false, {
  description: "Disables the whole select. Set on the `Select` root.",
})
const placeholder = control.text("placeholder", "Placeholder", "Select a fruit", {
  description:
    "Label of the `{ value: null }` item in `items`; shown by `SelectValue` while nothing is selected.",
  propType: "string",
})

const FRUIT_VALUES = ["none", "apple", "banana", "blueberry", "grapes", "pineapple"] as const

/* ------------------------------------------------------------------ */

/** Visible label wired to the trigger: `FieldLabel htmlFor` → `SelectTrigger id`. */
function LabelledSelect(p: { label: string; disabled: boolean; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <Field data-disabled={p.disabled || undefined} className="w-48">
      <FieldLabel htmlFor={id}>{p.label}</FieldLabel>
      {p.children(id)}
    </Field>
  )
}

/** Wraps scenario code in the Field + FieldLabel pattern used by the previews. */
function labelled(label: string, id: string, disabled: boolean, select: string): string {
  return jsx("Field", { "data-disabled": disabled, className: "w-48" }, [
    jsx("FieldLabel", { htmlFor: id }, label),
    select,
  ])
}

function FieldDemo(p: {
  label: string
  description: string
  invalid: boolean
  disabled: boolean
}) {
  const id = useId()
  const items: Item[] = [{ label: "Select a timezone", value: null }, ...TIMEZONES]
  return (
    <Field data-invalid={p.invalid || undefined} data-disabled={p.disabled || undefined} className="max-w-xs">
      <FieldLabel htmlFor={id}>{p.label}</FieldLabel>
      <Select items={items} disabled={p.disabled}>
        <SelectTrigger id={id} aria-invalid={p.invalid || undefined} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {items.map((item) => (
              <SelectItem key={item.label} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {p.invalid ? (
        <FieldError>Choose a timezone to continue.</FieldError>
      ) : (
        <FieldDescription>{p.description}</FieldDescription>
      )}
    </Field>
  )
}

/* ------------------------------------------------------------------ */

export const selectDoc = defineComponent({
  slug: "select",
  name: "Select",
  description: "Lets users pick one or more values from a short, predefined list in a popup.",
  category: "Forms",
  tags: ["dropdown", "picker", "listbox", "combobox", "options", "form", "multiple"],
  importPath: "@ctrl-k/lapis",
  subpath: "select",
  imports: [
    "Select",
    "SelectContent",
    "SelectGroup",
    "SelectItem",
    "SelectLabel",
    "SelectSeparator",
    "SelectTrigger",
    "SelectValue",
  ],
  usage: [
    "Use Select for 5–15 predefined options. For 2–5 options prefer a RadioGroup or ToggleGroup so every choice stays visible; for long or searchable lists use Combobox.",
    "Always pass an `items` array to the `Select` root. `SelectValue` reads labels from it, so the trigger shows the label instead of the raw value.",
    "Add the placeholder as an item with `value: null`, not as a `placeholder` prop. Picking it clears the selection.",
    "Wrap `SelectItem`s in a `SelectGroup`. With several groups, give each one a `SelectLabel` and put a `SelectSeparator` between them.",
    "A label is required. Wrap the select in `Field` with a `FieldLabel` whose `htmlFor` matches the `SelectTrigger` `id` (the trigger forwards `id`, `aria-label` and `aria-labelledby`). Show errors with `data-invalid` on the Field and `aria-invalid` on `SelectTrigger`.",
    "Set `multiple` and `defaultValue={[]}` for multi-select, and summarise the selection with a render function in `SelectValue`.",
  ],
  anatomy: [
    { name: "Select", description: "Root. Holds the value, the `items` list and open state; renders a hidden input for forms." },
    { name: "SelectTrigger", description: "The `<button>` that opens the popup. Has a `size` prop and a built-in chevron." },
    { name: "SelectValue", description: "Shows the selected item's label, or the null item's label as a placeholder." },
    { name: "SelectContent", description: "Portalled popup with scroll arrows. Aligns the selected item with the trigger by default (`alignItemWithTrigger`)." },
    { name: "SelectGroup", description: "Groups related items. Required around items." },
    { name: "SelectLabel", description: "Heading for a group, linked to it for screen readers." },
    { name: "SelectItem", description: "An option. Shows a check mark when selected." },
    { name: "SelectSeparator", description: "Horizontal rule between groups." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Select",
      description: "A single-value select with a placeholder item.",
      controls: [
        size,
        disabled,
        placeholder,
        control.select("defaultValue", "Default value", FRUIT_VALUES, "none", {
          description: "Initially selected value (uncontrolled). `none` leaves the placeholder showing.",
          propType: "string | null",
        }),
      ],
      render: (p) => {
        const items: Item[] = [{ label: p.placeholder, value: null }, ...FRUITS]
        return (
          <LabelledSelect label="Fruit" disabled={p.disabled}>
            {(id) => (
              <Select
                key={p.defaultValue}
                items={items}
                disabled={p.disabled}
                defaultValue={p.defaultValue === "none" ? null : p.defaultValue}
              >
                <SelectTrigger id={id} size={p.size} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {items.map((item) => (
                      <SelectItem key={item.label} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}
          </LabelledSelect>
        )
      },
      code: (p) =>
        `${itemsDecl("items", [{ label: p.placeholder, value: null }, ...FRUITS])}\n\n` +
        labelled(
          "Fruit",
          "fruit",
          p.disabled,
          jsx(
            "Select",
            {
              items: expr("items"),
              defaultValue: p.defaultValue === "none" ? undefined : p.defaultValue,
              disabled: p.disabled,
            },
            [
              jsx("SelectTrigger", { id: "fruit", size: nd(p.size, "default"), className: "w-full" }, "<SelectValue />"),
              jsx("SelectContent", {}, jsx("SelectGroup", {}, itemsMap("items"))),
            ]
          )
        ),
    }),
    defineScenario({
      id: "with-groups",
      name: "With groups",
      description: "Options split into labelled groups with a separator.",
      controls: [
        size,
        disabled,
        control.boolean("separator", "Separator", true, {
          description: "Renders a `SelectSeparator` between the groups.",
          propType: "—",
        }),
        control.boolean("alignItemWithTrigger", "Align item with trigger", true, {
          description:
            "On `SelectContent`. When true the popup overlaps the trigger so the selected item sits on top of it; when false it opens below like a dropdown.",
        }),
      ],
      render: (p) => {
        const items: Item[] = [{ label: "Select a food", value: null }, ...FRUITS, ...VEGETABLES]
        return (
          <LabelledSelect label="Food" disabled={p.disabled}>
            {(id) => (
              <Select items={items} disabled={p.disabled}>
                <SelectTrigger id={id} size={p.size} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={p.alignItemWithTrigger}>
                  <SelectGroup>
                    <SelectLabel>Fruits</SelectLabel>
                    {FRUITS.map((item) => (
                      <SelectItem key={item.label} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                  {p.separator && <SelectSeparator />}
                  <SelectGroup>
                    <SelectLabel>Vegetables</SelectLabel>
                    {VEGETABLES.map((item) => (
                      <SelectItem key={item.label} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}
          </LabelledSelect>
        )
      },
      code: (p) =>
        [
          itemsDecl("fruits", FRUITS),
          itemsDecl("vegetables", VEGETABLES),
          `const items = [{ label: "Select a food", value: null }, ...fruits, ...vegetables]`,
          "",
        ].join("\n\n") +
        labelled(
          "Food",
          "food",
          p.disabled,
          jsx("Select", { items: expr("items"), disabled: p.disabled }, [
            jsx("SelectTrigger", { id: "food", size: nd(p.size, "default"), className: "w-full" }, "<SelectValue />"),
            jsx(
              "SelectContent",
              { alignItemWithTrigger: p.alignItemWithTrigger ? undefined : expr("false") },
              [
                jsx("SelectGroup", {}, ["<SelectLabel>Fruits</SelectLabel>", itemsMap("fruits")]),
                p.separator ? "<SelectSeparator />" : null,
                jsx("SelectGroup", {}, ["<SelectLabel>Vegetables</SelectLabel>", itemsMap("vegetables")]),
              ]
            ),
          ])
        ),
    }),
    defineScenario({
      id: "with-field",
      name: "With field",
      description: "Labelled select inside a Field, with description and error states.",
      controls: [
        control.text("label", "Label", "Timezone", {
          description: "Text of the `FieldLabel`, linked to the trigger via `htmlFor`/`id`.",
          propType: "ReactNode",
        }),
        control.text("description", "Description", "Used for reminders and due dates.", {
          description: "Helper text in `FieldDescription`.",
          propType: "ReactNode",
        }),
        control.boolean("invalid", "Invalid", false, {
          description: "Sets `data-invalid` on Field and `aria-invalid` on the trigger, and swaps the description for a `FieldError`.",
          propType: "boolean",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables the select and dims the label (`data-disabled` on Field).",
        }),
      ],
      render: (p) => <FieldDemo {...p} />,
      code: (p) =>
        `${itemsDecl("items", [{ label: "Select a timezone", value: null }, ...TIMEZONES])}\n\n` +
        jsx(
          "Field",
          {
            "data-invalid": p.invalid,
            "data-disabled": p.disabled,
            className: "max-w-xs",
          },
          [
            jsx("FieldLabel", { htmlFor: "timezone" }, p.label),
            jsx("Select", { items: expr("items"), disabled: p.disabled }, [
              jsx(
                "SelectTrigger",
                { id: "timezone", "aria-invalid": p.invalid, className: "w-full" },
                "<SelectValue />"
              ),
              jsx("SelectContent", {}, jsx("SelectGroup", {}, itemsMap("items"))),
            ]),
            p.invalid
              ? "<FieldError>Choose a timezone to continue.</FieldError>"
              : jsx("FieldDescription", {}, p.description),
          ]
        ),
    }),
    defineScenario({
      id: "multiple",
      name: "Multiple",
      description: "Select several values; the trigger summarises the selection.",
      controls: [
        size,
        disabled,
        control.select("preselected", "Preselected", ["0", "1", "2", "3"] as const, "0", {
          description: "Not a prop: number of fruits passed in `defaultValue`.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const defaultValue = FRUITS.slice(0, Number(p.preselected)).map((item) => item.value as string)
        return (
          <LabelledSelect label="Favourite fruits" disabled={p.disabled}>
            {(id) => (
              <Select
                key={p.preselected}
                items={FRUITS}
                multiple
                defaultValue={defaultValue}
                disabled={p.disabled}
              >
                <SelectTrigger id={id} size={p.size} className="w-full">
                  <SelectValue>
                    {(value: string[]) =>
                      value.length === 0
                        ? "Select fruits"
                        : value.length === 1
                          ? FRUITS.find((item) => item.value === value[0])?.label
                          : `${value.length} fruits selected`
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {FRUITS.map((item) => (
                      <SelectItem key={item.label} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}
          </LabelledSelect>
        )
      },
      code: (p) => {
        const defaultValue = FRUITS.slice(0, Number(p.preselected)).map((item) => JSON.stringify(item.value))
        return (
          `${itemsDecl("items", FRUITS)}\n\n` +
          labelled(
            "Favourite fruits",
            "fruits",
            p.disabled,
            jsx(
            "Select",
            {
              items: expr("items"),
              multiple: true,
              defaultValue: expr(`[${defaultValue.join(", ")}]`),
              disabled: p.disabled,
            },
            [
              jsx(
                "SelectTrigger",
                { id: "fruits", size: nd(p.size, "default"), className: "w-full" },
                jsx(
                  "SelectValue",
                  {},
                  [
                    "{(value: string[]) =>",
                    indent("value.length === 0"),
                    indent(`? "Select fruits"`, 2),
                    indent(": value.length === 1", 2),
                    indent("? items.find((item) => item.value === value[0])?.label", 3),
                    indent(": `${value.length} fruits selected`", 3),
                    "}",
                  ].join("\n")
                )
              ),
              jsx("SelectContent", {}, jsx("SelectGroup", {}, itemsMap("items"))),
            ]
            )
          )
        )
      },
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Enter / Space", action: "On the trigger: opens the popup. On an item: selects it (and closes the popup in single mode)." },
      { key: "ArrowDown / ArrowUp", action: "On the trigger: opens the popup. In the popup: moves the highlight to the next or previous item." },
      { key: "Home / End", action: "Highlights the first or last item." },
      { key: "Type a character", action: "Typeahead: highlights the next item whose label starts with the typed text, open or closed." },
      { key: "Escape", action: "Closes the popup and returns focus to the trigger without changing the value." },
      { key: "Tab", action: "Closes the popup and moves focus to the next focusable element." },
    ],
    aria: [
      "The trigger is a `<button>` with `role=\"combobox\"`, `aria-haspopup=\"listbox\"` and `aria-expanded`; it is labelled by the `FieldLabel` pointing at its `id`.",
      "The popup has `role=\"listbox\"` (with `aria-multiselectable` when `multiple`); each item has `role=\"option\"` and `aria-selected`.",
      "`SelectGroup` renders `role=\"group\"`, labelled by its `SelectLabel`.",
      "`aria-invalid` on `SelectTrigger` exposes the error state; `FieldError` renders with `role=\"alert\"` so the message is announced when it appears.",
      "A hidden native input carries the value (use the `name` prop on `Select`), so the select works in native form submission.",
    ],
    notes: [
      "Label required. WCAG 4.1.2 Name, Role, Value: the trigger is a `role=\"combobox\"` button, and the selected value is not its name. Without a label axe reports `button-name` (critical). Every select needs a visible `FieldLabel` linked by `htmlFor` → `SelectTrigger id`, or `aria-label` / `aria-labelledby` on `SelectTrigger` when the context is visually obvious (e.g. a table toolbar).",
      "WCAG 1.3.1 Info and Relationships / 3.3.2 Labels or Instructions: a placeholder item like \"Select a fruit\" is not a label; it disappears once a value is picked.",
      "WCAG 3.3.1 Error Identification: don't rely on the red border alone. Pair `aria-invalid` with a `FieldError` text message.",
      "WCAG 4.1.2 Name, Role, Value: the trigger's accessible value is the selected label from `items`. Without `items` it can show the raw value (e.g. `america-new_york`).",
      "WCAG 2.4.7 Focus Visible: the highlighted item has a 1px inset ring in `ring` on top of its fill, which alone is about 1.1:1. Keep the ring if you restyle items.",
      "WCAG 2.5.8 Target Size (Minimum): `size=\"sm\"` (32px) passes; items are 32px tall. Keep the default size on touch-first layouts.",
      "WCAG 3.2.2 On Input: changing the value must not submit the form or navigate. Use an explicit submit button.",
      "With `multiple`, the trigger only shows a summary like \"3 fruits selected\". If users need to review the choices, list them elsewhere (e.g. as badges).",
    ],
  },
})
