import { Fragment, useId } from "react"

import { Avatar, AvatarFallback } from "@ctrl-k/lapis-react/components/avatar"
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@ctrl-k/lapis-react/components/combobox"
import { Field, FieldDescription, FieldLabel } from "@ctrl-k/lapis-react/components/field"

import { control, defineComponent, defineScenario, expr, indent, jsx } from "../define"

const FRAMEWORKS = ["Next.js", "Remix", "Astro", "SvelteKit", "Nuxt", "Gatsby"]

function FrameworkCombobox(p: { placeholder: string; showClear: boolean; disabled: boolean }) {
  const id = useId()
  return (
    <Field data-disabled={p.disabled || undefined} className="w-64">
      <FieldLabel htmlFor={id} id={`${id}-label`}>
        Framework
      </FieldLabel>
      <Combobox items={FRAMEWORKS}>
        <ComboboxInput
          id={id}
          aria-labelledby={`${id}-label`}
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

const TIMEZONES = [
  { value: "Americas", items: ["New York", "Chicago", "Denver", "Los Angeles", "São Paulo"] },
  { value: "Europe", items: ["London", "Berlin", "Paris", "Madrid"] },
  { value: "Asia / Pacific", items: ["Tokyo", "Singapore", "Sydney", "Auckland"] },
]

function GroupedCombobox(p: { autoHighlight: boolean }) {
  const id = useId()
  return (
    <Field className="w-64">
      <FieldLabel htmlFor={id} id={`${id}-label`}>
        Time zone
      </FieldLabel>
      <Combobox items={TIMEZONES} autoHighlight={p.autoHighlight}>
        <ComboboxInput
          id={id}
          aria-labelledby={`${id}-label`}
          placeholder="Search cities"
          className="w-full"
        />
        <ComboboxContent>
          <ComboboxEmpty>No cities found.</ComboboxEmpty>
          <ComboboxList>
            {(group: (typeof TIMEZONES)[number]) => (
              <ComboboxGroup key={group.value} items={group.items}>
                <ComboboxLabel>{group.value}</ComboboxLabel>
                <ComboboxCollection>
                  {(item: string) => (
                    <ComboboxItem key={item} value={item}>
                      {item}
                    </ComboboxItem>
                  )}
                </ComboboxCollection>
              </ComboboxGroup>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </Field>
  )
}

function ChipsCombobox(p: { placeholder: string; disabled: boolean }) {
  const id = useId()
  const anchor = useComboboxAnchor()
  return (
    <Field data-disabled={p.disabled || undefined} className="w-72">
      <FieldLabel htmlFor={id} id={`${id}-label`}>
        Frameworks
      </FieldLabel>
      <Combobox items={FRAMEWORKS} multiple defaultValue={["Next.js", "Astro"]} disabled={p.disabled}>
        <ComboboxChips ref={anchor}>
          <ComboboxValue>
            {(values: string[]) => (
              <Fragment>
                {values.map((value) => (
                  <ComboboxChip key={value}>{value}</ComboboxChip>
                ))}
                <ComboboxChipsInput
                  id={id}
                  aria-labelledby={`${id}-label`}
                  placeholder={values.length ? undefined : p.placeholder}
                />
              </Fragment>
            )}
          </ComboboxValue>
        </ComboboxChips>
        <ComboboxContent anchor={anchor}>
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

interface User {
  value: string
  name: string
  email: string
  initials: string
}

const USERS: User[] = [
  { value: "ada", name: "Ada Lovelace", email: "ada@example.com", initials: "AL" },
  { value: "grace", name: "Grace Hopper", email: "grace@example.com", initials: "GH" },
  { value: "alan", name: "Alan Turing", email: "alan@example.com", initials: "AT" },
  { value: "katherine", name: "Katherine Johnson", email: "katherine@example.com", initials: "KJ" },
  { value: "linus", name: "Linus Torvalds", email: "linus@example.com", initials: "LT" },
]

function UserCombobox(p: { showEmail: boolean }) {
  const id = useId()
  return (
    <Field className="w-72">
      <FieldLabel htmlFor={id} id={`${id}-label`}>
        Assignee
      </FieldLabel>
      <Combobox items={USERS} itemToStringLabel={(user: User) => user.name}>
        <ComboboxInput
          id={id}
          aria-labelledby={`${id}-label`}
          placeholder="Search people"
          className="w-full"
        />
        <ComboboxContent>
          <ComboboxEmpty>No people found.</ComboboxEmpty>
          <ComboboxList>
            {(user: User) => (
              <ComboboxItem key={user.value} value={user}>
                <Avatar size="sm">
                  <AvatarFallback>{user.initials}</AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{user.name}</span>
                  {p.showEmail && (
                    <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                  )}
                </span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <FieldDescription>Type a name to filter. The input shows the selected person&apos;s name.</FieldDescription>
    </Field>
  )
}

function renderFn(param: string, body: string) {
  return [`{(${param}) => (`, indent(body), ")}"]
}

export const comboboxDoc = defineComponent({
  slug: "combobox",
  name: "Combobox",
  description: "A text input with a filterable list of options to choose from.",
  category: "Forms",
  tags: ["autocomplete", "select", "search", "typeahead", "filter", "picker"],
  importPath: "@ctrl-k/lapis",
  subpath: "combobox",
  imports: [
    "Combobox",
    "ComboboxInput",
    "ComboboxContent",
    "ComboboxEmpty",
    "ComboboxList",
    "ComboboxItem",
    "ComboboxGroup",
    "ComboboxLabel",
    "ComboboxCollection",
    "ComboboxChips",
    "ComboboxChip",
    "ComboboxChipsInput",
    "ComboboxValue",
    "useComboboxAnchor",
  ],
  usage: [
    "Use instead of Select when there are more than about 10 options, so users can type to filter them.",
    "Pass the options to `items` on the root; `ComboboxList` takes a render function that is called once per filtered item.",
    "Always include `ComboboxEmpty` so users get feedback when nothing matches.",
    "Set `showClear` on ComboboxInput when the value is optional, so users can reset it.",
    "Inside a form, wrap it in a `Field` with a `FieldLabel` pointing to the input's `id`.",
    "To group options, pass `items` as `{ value, items }` groups and render `ComboboxGroup items={group.items}` with a `ComboboxLabel` and a `ComboboxCollection` render function.",
    "For multiple selection, set `multiple`, render chips from `ComboboxValue` inside `ComboboxChips`, and pass the chips' ref (from `useComboboxAnchor()`) to `ComboboxContent` as `anchor` so the popup lines up with the whole field.",
    "With object items, set `itemToStringLabel` so filtering and the input text use a readable label; the item's children can then render anything (avatars, secondary text).",
  ],
  anatomy: [
    { name: "Combobox", description: "Root. Takes `items`, `value`/`defaultValue` and `onValueChange`." },
    { name: "ComboboxInput", description: "Text input in an InputGroup, with an optional trigger and clear button." },
    { name: "ComboboxContent", description: "Positioned popup that holds the list." },
    { name: "ComboboxEmpty", description: "Message shown when the filter matches nothing." },
    { name: "ComboboxList", description: "The listbox. Its child is a render function `(item) => <ComboboxItem />`." },
    { name: "ComboboxItem", description: "One option, with a check indicator when selected." },
    { name: "ComboboxGroup / ComboboxLabel / ComboboxCollection", description: "A labelled group of options. The group takes its own `items`; the collection renders them." },
    { name: "ComboboxChips / ComboboxChip / ComboboxChipsInput", description: "Multi-select field: chips with remove buttons plus the text input." },
    { name: "ComboboxValue", description: "Render function that receives the selected value(s), used to render chips." },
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
            jsx("FieldLabel", { htmlFor: "framework", id: "framework-label" }, "Framework"),
            jsx("Combobox", { items: expr("frameworks") }, [
              jsx("ComboboxInput", {
                id: "framework",
                "aria-labelledby": "framework-label",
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
    defineScenario({
      id: "with-groups",
      name: "With groups",
      description: "Options grouped under labels. Groups with no matches are hidden while filtering.",
      controls: [
        control.boolean("autoHighlight", "Auto highlight", false, {
          description: "Set on `Combobox`. Highlights the first match as you type, so Enter selects it.",
        }),
      ],
      render: (p) => <GroupedCombobox {...p} />,
      code: (p) =>
        [
          "const timezones = [",
          ...TIMEZONES.map(
            (g) => `  { value: ${JSON.stringify(g.value)}, items: ${JSON.stringify(g.items).replace(/","/g, '", "')} },`
          ),
          "]",
          "",
          jsx("Field", { className: "w-64" }, [
            jsx("FieldLabel", { htmlFor: "timezone", id: "timezone-label" }, "Time zone"),
            jsx("Combobox", { items: expr("timezones"), autoHighlight: p.autoHighlight }, [
              jsx("ComboboxInput", { id: "timezone", "aria-labelledby": "timezone-label", placeholder: "Search cities", className: "w-full" }),
              jsx("ComboboxContent", {}, [
                jsx("ComboboxEmpty", {}, "No cities found."),
                jsx(
                  "ComboboxList",
                  {},
                  renderFn(
                    "group",
                    jsx("ComboboxGroup", { key: expr("group.value"), items: expr("group.items") }, [
                      "<ComboboxLabel>{group.value}</ComboboxLabel>",
                      jsx(
                        "ComboboxCollection",
                        {},
                        renderFn("item", jsx("ComboboxItem", { key: expr("item"), value: expr("item") }, "{item}"))
                      ),
                    ])
                  )
                ),
              ]),
            ]),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "multiple",
      name: "Multiple (chips)",
      description: "`multiple` selection shown as removable chips. Backspace in the empty input removes the last chip.",
      controls: [
        control.text("placeholder", "Placeholder", "Add frameworks", {
          description: "Placeholder of `ComboboxChipsInput`, shown while nothing is selected.",
          propType: "string",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Set on `Combobox`. Disables the input and every chip.",
        }),
      ],
      render: (p) => <ChipsCombobox key={String(p.disabled)} {...p} />,
      code: (p) =>
        [
          `const frameworks = ${JSON.stringify(FRAMEWORKS).replace(/","/g, '", "')}`,
          "const anchor = useComboboxAnchor()",
          "",
          jsx("Field", { "data-disabled": p.disabled, className: "w-72" }, [
            jsx("FieldLabel", { htmlFor: "frameworks", id: "frameworks-label" }, "Frameworks"),
            jsx(
              "Combobox",
              {
                items: expr("frameworks"),
                multiple: true,
                defaultValue: expr(`["Next.js", "Astro"]`),
                disabled: p.disabled,
              },
              [
                jsx(
                  "ComboboxChips",
                  { ref: expr("anchor") },
                  jsx(
                    "ComboboxValue",
                    {},
                    renderFn(
                      "values",
                      [
                        "<>",
                        indent(
                          [
                            "{values.map((value) => (",
                            indent(jsx("ComboboxChip", { key: expr("value") }, "{value}")),
                            "))}",
                            jsx("ComboboxChipsInput", {
                              id: "frameworks",
                              "aria-labelledby": "frameworks-label",
                              placeholder: expr(`values.length ? undefined : ${JSON.stringify(p.placeholder)}`),
                            }),
                          ].join("\n")
                        ),
                        "</>",
                      ].join("\n")
                    )
                  )
                ),
                jsx("ComboboxContent", { anchor: expr("anchor") }, [
                  jsx("ComboboxEmpty", {}, "No frameworks found."),
                  jsx(
                    "ComboboxList",
                    {},
                    renderFn("item", jsx("ComboboxItem", { key: expr("item"), value: expr("item") }, "{item}"))
                  ),
                ]),
              ]
            ),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "custom-items",
      name: "Custom item rendering",
      description: "Object items rendered with an avatar and email. `itemToStringLabel` sets the text used for filtering and the input.",
      controls: [
        control.boolean("showEmail", "Show email", true, {
          description: "Not a prop: shows a second line with the email address in each item.",
          propType: "—",
        }),
      ],
      render: (p) => <UserCombobox {...p} />,
      code: (p) =>
        [
          "const users = [",
          ...USERS.map(
            (u) =>
              `  { value: ${JSON.stringify(u.value)}, name: ${JSON.stringify(u.name)}, email: ${JSON.stringify(u.email)}, initials: ${JSON.stringify(u.initials)} },`
          ),
          "]",
          "",
          jsx("Field", { className: "w-72" }, [
            jsx("FieldLabel", { htmlFor: "assignee", id: "assignee-label" }, "Assignee"),
            jsx("Combobox", { items: expr("users"), itemToStringLabel: expr("(user) => user.name") }, [
              jsx("ComboboxInput", { id: "assignee", "aria-labelledby": "assignee-label", placeholder: "Search people", className: "w-full" }),
              jsx("ComboboxContent", {}, [
                jsx("ComboboxEmpty", {}, "No people found."),
                jsx(
                  "ComboboxList",
                  {},
                  renderFn(
                    "user",
                    jsx("ComboboxItem", { key: expr("user.value"), value: expr("user") }, [
                      jsx("Avatar", { size: "sm" }, "<AvatarFallback>{user.initials}</AvatarFallback>"),
                      jsx("span", { className: "flex min-w-0 flex-col" }, [
                        `<span className="truncate">{user.name}</span>`,
                        p.showEmail
                          ? `<span className="truncate text-xs text-muted-foreground">{user.email}</span>`
                          : null,
                      ]),
                    ])
                  )
                ),
              ]),
            ]),
            jsx(
              "FieldDescription",
              {},
              "Type a name to filter. The input shows the selected person's name."
            ),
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
      { key: "Backspace", action: "In an empty chips input, removes the last chip." },
      { key: "ArrowLeft / ArrowRight", action: "In a chips input at the start of the text, moves focus between chips." },
    ],
    aria: [
      "The input has `role=\"combobox\"` with `aria-expanded`, `aria-controls` and `aria-autocomplete=\"list\"`.",
      "The list has `role=\"listbox\"` and each item `role=\"option\"` with `aria-selected`.",
      "The highlighted option is tracked with `aria-activedescendant`, so DOM focus stays in the input while you arrow through the list.",
      "The trigger and clear buttons are icon-only buttons inside the input group. Lapis names them by default: the trigger `aria-label=\"Open\"` (when it has no text children), the clear button `aria-label=\"Clear\"`, and chip remove buttons `aria-label=\"Remove\"`. Pass your own `aria-label` to override (e.g. to localise).",
      "`ComboboxGroup` renders `role=\"group\"` labelled by its `ComboboxLabel`.",
      "With `multiple`, the listbox gets `aria-multiselectable`; each chip's remove button is named \"Remove\" and sits right after the chip's text, so it is read in context (\"Next.js, Remove\"). `ComboboxChip` doesn't take a custom label for it; set `showRemove={false}` and render your own button if you need one.",
      "The trigger has `tabIndex=-1` because the input already opens the list from the keyboard; it is a pointer affordance. This also keeps it from being a focusable element inside the region the combobox marks `aria-hidden` while the list is open.",
      "While the list is open, the combobox sets `aria-hidden` on content outside the input and popup, including the `<label>`. That hidden label no longer names the input through `htmlFor`, so these examples also set `aria-labelledby` to the label's `id`. Names referenced by `aria-labelledby` still count when the label is hidden.",
    ],
    notes: [
      "WCAG 1.3.1 / 4.1.2: give the input an accessible name. Use a visible `FieldLabel` with `htmlFor` → `ComboboxInput` `id` and `id` → `aria-labelledby`, so the name holds while the list is open (axe `label` fails without it once the placeholder disappears, as in the chips input). Fall back to `aria-label` only where the purpose is visually obvious.",
      "WCAG 4.1.2: an icon-only button with no name fails axe `button-name` (critical). Keep the default trigger/clear labels or replace them, never set them to an empty string.",
      "WCAG 4.1.3 Status Messages: `ComboboxEmpty` is visible text. Consider also announcing the result count through a live region for long lists.",
      "WCAG 2.4.7 Focus Visible: the highlighted option has a 1px inset ring in `ring` on top of its fill, which alone is about 1.1:1. Keep the ring if you restyle items.",
      "WCAG 2.1.1 Keyboard: every option can be reached and chosen without a pointer.",
      "Don't select a value automatically while the user types; they should confirm with Enter or a click.",
    ],
  },
})
