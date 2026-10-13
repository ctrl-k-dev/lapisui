import { useId } from "react"

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@ctrl-k/lapis-react/components/combobox"
import { Field, FieldLabel } from "@ctrl-k/lapis-react/components/field"

import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const FRAMEWORKS = ["Next.js", "Remix", "Astro", "SvelteKit", "Nuxt", "Gatsby"]

function FrameworkCombobox(p: { placeholder: string; showClear: boolean; disabled: boolean }) {
  const id = useId()
  return (
    <Field data-disabled={p.disabled || undefined} className="w-64">
      <FieldLabel htmlFor={id}>Framework</FieldLabel>
      <Combobox items={FRAMEWORKS}>
        <ComboboxInput
          id={id}
          placeholder={p.placeholder}
          showClear={p.showClear}
          disabled={p.disabled}
          className="w-full"
        />
        <ComboboxContent>
          <ComboboxEmpty>No frameworks found.</ComboboxEmpty>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </Field>
  )
}

export const comboboxDoc = defineComponent({
  slug: "combobox",
  name: "Combobox",
  description: "A text input with a filterable list of options to choose from.",
  category: "Forms",
  tags: ["autocomplete", "select", "search", "typeahead", "filter", "picker"],
  importPath: "@ctrl-k/lapis-react/components/combobox",
  imports: ["Combobox", "ComboboxInput", "ComboboxContent", "ComboboxEmpty", "ComboboxList", "ComboboxItem"],
  usage: [
    "Use instead of Select when there are more than about 10 options, so users can type to filter them.",
    "Pass the options to `items` on the root; `ComboboxList` takes a render function that is called once per filtered item.",
    "Always include `ComboboxEmpty` so users get feedback when nothing matches.",
    "Set `showClear` on ComboboxInput when the value is optional, so users can reset it.",
    "Inside a form, wrap it in a `Field` with a `FieldLabel` pointing to the input's `id`.",
  ],
  anatomy: [
    { name: "Combobox", description: "Root. Takes `items`, `value`/`defaultValue` and `onValueChange`." },
    { name: "ComboboxInput", description: "Text input in an InputGroup, with an optional trigger and clear button." },
    { name: "ComboboxContent", description: "Positioned popup that holds the list." },
    { name: "ComboboxEmpty", description: "Message shown when the filter matches nothing." },
    { name: "ComboboxList", description: "The listbox. Its child is a render function `(item) => <ComboboxItem />`." },
    { name: "ComboboxItem", description: "One option, with a check indicator when selected." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Combobox",
      description: "A framework picker. Type to filter, or open the list with the chevron.",
      controls: [
        control.text("placeholder", "Placeholder", "Select a framework", {
          description: "Placeholder of `ComboboxInput`.",
          propType: "string",
        }),
        control.boolean("showClear", "Show clear", false, {
          description: "Shows a clear button in place of the trigger once a value is selected.",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables the input and its buttons (set on ComboboxInput).",
        }),
      ],
      render: (p) => <FrameworkCombobox {...p} />,
      code: (p) =>
        [
          `const frameworks = ${JSON.stringify(FRAMEWORKS).replace(/","/g, '", "')}`,
          "",
          jsx("Field", { "data-disabled": p.disabled, className: "w-64" }, [
            jsx("FieldLabel", { htmlFor: "framework" }, "Framework"),
            jsx("Combobox", { items: expr("frameworks") }, [
              jsx("ComboboxInput", {
                id: "framework",
                placeholder: p.placeholder,
                showClear: p.showClear,
                disabled: p.disabled,
                className: "w-full",
              }),
              jsx("ComboboxContent", {}, [
                jsx("ComboboxEmpty", {}, "No frameworks found."),
                jsx("ComboboxList", {}, [
                  "{(item) => (",
                  "  " + jsx("ComboboxItem", { key: expr("item"), value: expr("item") }, "{item}"),
                  ")}",
                ]),
              ]),
            ]),
          ]),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Typing", action: "Filters the list and opens it if closed." },
      { key: "ArrowDown / ArrowUp", action: "Opens the list, or moves the highlight to the next or previous option." },
      { key: "Enter", action: "Selects the highlighted option and closes the list." },
      { key: "Escape", action: "Closes the list. Focus stays in the input." },
      { key: "Home / End", action: "Moves the text cursor within the input." },
    ],
    aria: [
      "The input has `role=\"combobox\"` with `aria-expanded`, `aria-controls` and `aria-autocomplete=\"list\"`.",
      "The list has `role=\"listbox\"` and each item `role=\"option\"` with `aria-selected`.",
      "The highlighted option is tracked with `aria-activedescendant`, so DOM focus stays in the input while you arrow through the list.",
      "The trigger and clear buttons are icon-only buttons inside the input group. Lapis names them by default: the trigger `aria-label=\"Open\"` (when it has no text children), the clear button `aria-label=\"Clear\"`, and chip remove buttons `aria-label=\"Remove\"`. Pass your own `aria-label` to override (e.g. to localise).",
      "The trigger has `tabIndex=-1` because the input already opens the list from the keyboard; it is a pointer affordance.",
    ],
    notes: [
      "WCAG 1.3.1 / 4.1.2: give the input an accessible name. Prefer a visible `FieldLabel` with `htmlFor` → `ComboboxInput` `id` (as in this demo); fall back to `aria-label` only where the purpose is visually obvious.",
      "WCAG 4.1.2: an icon-only button with no name fails axe `button-name` (critical). Keep the default trigger/clear labels or replace them, never set them to an empty string.",
      "WCAG 4.1.3 Status Messages: `ComboboxEmpty` is visible text. Consider also announcing the result count through a live region for long lists.",
      "WCAG 2.1.1 Keyboard: every option can be reached and chosen without a pointer.",
      "Don't select a value automatically while the user types; they should confirm with Enter or a click.",
    ],
  },
})
