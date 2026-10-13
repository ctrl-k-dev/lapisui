import { SearchIcon } from "lucide-react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@ctrl-k/lapis-react/components/input-group"

import { control, defineComponent, defineScenario, jsx } from "../define"

export const inputGroupDoc = defineComponent({
  slug: "input-group",
  name: "Input Group",
  description: "An input or textarea combined with icons, text or buttons in one bordered control.",
  category: "Forms",
  tags: ["input", "addon", "prefix", "suffix", "icon", "search", "textarea"],
  importPath: "@ctrl-k/lapis-react/components/input-group",
  imports: ["InputGroup", "InputGroupAddon", "InputGroupInput", "InputGroupText", "InputGroupButton"],
  usage: [
    "Use for search fields, URL or currency inputs, and inputs with an inline action.",
    "Always use `InputGroupInput` or `InputGroupTextarea` inside an InputGroup, never a raw Input.",
    "Put icons, `InputGroupText` and `InputGroupButton` in an `InputGroupAddon`. Set `align` to `inline-start`, `inline-end`, `block-start` or `block-end`.",
    "Clicking an addon focuses the input, so the whole group acts as one control.",
    "Label the input with a FieldLabel or `aria-label`. An icon addon is not a label.",
  ],
  anatomy: [
    { name: "InputGroup", description: "Bordered `role=\"group\"` container. Shows the focus ring when the input is focused." },
    { name: "InputGroupInput / InputGroupTextarea", description: "The borderless control." },
    { name: "InputGroupAddon", description: "Slot for icons, text or buttons. `align` sets its position." },
    { name: "InputGroupText", description: "Muted inline text, e.g. a unit or prefix." },
    { name: "InputGroupButton", description: "Compact Button sized for addons (`xs`, `sm`, `icon-xs`, `icon-sm`)." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Input Group",
      description: "A search input with a leading icon and a trailing result count or button.",
      controls: [
        control.text("placeholder", "Placeholder", "Search…", {
          description: "Placeholder of `InputGroupInput`.",
          propType: "string",
        }),
        control.select("trailing", "Trailing addon", ["text", "button", "none"] as const, "text", {
          description: "What sits in the `inline-end` addon.",
          propType: "—",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables the input; the group dims via `has-disabled`.",
        }),
      ],
      render: (p) => (
        <InputGroup className="max-w-sm">
          <InputGroupInput placeholder={p.placeholder} aria-label="Search" disabled={p.disabled} />
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          {p.trailing !== "none" && (
            <InputGroupAddon align="inline-end">
              {p.trailing === "text" ? (
                <InputGroupText>12 results</InputGroupText>
              ) : (
                <InputGroupButton variant="secondary" disabled={p.disabled}>
                  Search
                </InputGroupButton>
              )}
            </InputGroupAddon>
          )}
        </InputGroup>
      ),
      code: (p) =>
        jsx("InputGroup", {}, [
          jsx("InputGroupInput", { placeholder: p.placeholder, "aria-label": "Search", disabled: p.disabled }),
          jsx("InputGroupAddon", {}, "<SearchIcon />"),
          p.trailing === "none"
            ? null
            : jsx(
                "InputGroupAddon",
                { align: "inline-end" },
                p.trailing === "text"
                  ? jsx("InputGroupText", {}, "12 results")
                  : jsx("InputGroupButton", { variant: "secondary", disabled: p.disabled }, "Search")
              ),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus to the input, then to any buttons in the addons." },
      { key: "Enter / Space", action: "Activates a focused InputGroupButton." },
    ],
    aria: [
      "InputGroup and each InputGroupAddon render `role=\"group\"`.",
      "Addon icons are decorative; give the input an accessible name with a label or `aria-label`.",
      "`aria-invalid` on the input turns the whole group's border and ring destructive.",
      "InputGroupButton defaults to `type=\"button\"`, so it won't submit a surrounding form unless you set `type=\"submit\"`.",
    ],
    notes: [
      "WCAG 1.3.1 / 3.3.2: prefix and suffix text such as `https://` or `USD` is visual only. Include it in the label or `aria-describedby` if it matters.",
      "WCAG 2.4.7 Focus Visible: the focus ring is drawn on the group, so it wraps the input and its addons.",
      "Icon-only InputGroupButtons need an `aria-label`.",
      "WCAG 2.5.8 Target Size: `icon-xs` buttons are 24×24 px, the minimum. Prefer `icon-sm` on touch layouts.",
    ],
  },
})
