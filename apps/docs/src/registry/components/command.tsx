import { CalculatorIcon, CalendarIcon, CreditCardIcon, SettingsIcon, SmileIcon, UserIcon } from "lucide-react"

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@ctrl-k/lapis-react/components/command"

import { control, defineComponent, defineScenario, jsx } from "../define"

const SUGGESTIONS = [
  { label: "Calendar", icon: CalendarIcon, iconName: "CalendarIcon" },
  { label: "Search emoji", icon: SmileIcon, iconName: "SmileIcon" },
  { label: "Calculator", icon: CalculatorIcon, iconName: "CalculatorIcon" },
] as const
const SETTINGS = [
  { label: "Profile", icon: UserIcon, iconName: "UserIcon", shortcut: "⌘P" },
  { label: "Billing", icon: CreditCardIcon, iconName: "CreditCardIcon", shortcut: "⌘B" },
  { label: "Settings", icon: SettingsIcon, iconName: "SettingsIcon", shortcut: "⌘S" },
] as const

export const commandDoc = defineComponent({
  slug: "command",
  name: "Command",
  description: "A searchable list of commands or destinations, often used as a command palette.",
  category: "Navigation",
  tags: ["command palette", "cmdk", "search", "menu", "launcher", "quick actions"],
  importPath: "@ctrl-k/lapis-react/components/command",
  imports: [
    "Command",
    "CommandInput",
    "CommandList",
    "CommandEmpty",
    "CommandGroup",
    "CommandItem",
    "CommandSeparator",
    "CommandShortcut",
  ],
  usage: [
    "Use `CommandDialog` for a global ⌘K palette and an inline `Command` for embedded search lists.",
    "Put every `CommandItem` inside a `CommandGroup` with a `heading`; split groups with `CommandSeparator`.",
    "Always include `CommandEmpty` for searches with no results.",
    "Use `onSelect` on CommandItem to run the action. Shortcuts shown in `CommandShortcut` are display-only; bind them separately.",
    "Matching uses the item's text. Add `keywords` to items that should also match synonyms.",
  ],
  anatomy: [
    { name: "Command", description: "Root. Handles filtering and keyboard navigation (cmdk)." },
    { name: "CommandInput", description: "Search field with a leading search icon." },
    { name: "CommandList", description: "Scrollable container for groups and the empty state." },
    { name: "CommandEmpty", description: "Shown when no items match." },
    { name: "CommandGroup", description: "Labelled group of items (`heading`)." },
    { name: "CommandItem", description: "A selectable command." },
    { name: "CommandShortcut", description: "Right-aligned keyboard hint." },
    { name: "CommandSeparator", description: "Divider between groups." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Command",
      description: "An inline command menu with two groups.",
      controls: [
        control.text("placeholder", "Placeholder", "Type a command or search…", {
          description: "Placeholder of `CommandInput`.",
          propType: "string",
        }),
        control.boolean("shortcuts", "Show shortcuts", true, {
          description: "Adds a `CommandShortcut` to each item in the Settings group.",
          propType: "—",
        }),
        control.boolean("loop", "Loop", false, {
          description: "Wraps arrow-key navigation from the last item to the first, and back.",
        }),
      ],
      render: (p) => (
        <Command loop={p.loop} className="max-w-sm border">
          <CommandInput placeholder={p.placeholder} />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup heading="Suggestions">
              {SUGGESTIONS.map(({ label, icon: Icon }) => (
                <CommandItem key={label}>
                  <Icon />
                  <span>{label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Settings">
              {SETTINGS.map(({ label, icon: Icon, shortcut }) => (
                <CommandItem key={label}>
                  <Icon />
                  <span>{label}</span>
                  {p.shortcuts && <CommandShortcut>{shortcut}</CommandShortcut>}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      ),
      code: (p) =>
        jsx("Command", { loop: p.loop, className: "max-w-sm border" }, [
          jsx("CommandInput", { placeholder: p.placeholder }),
          jsx("CommandList", {}, [
            jsx("CommandEmpty", {}, "No results found."),
            jsx(
              "CommandGroup",
              { heading: "Suggestions" },
              SUGGESTIONS.map((s) => jsx("CommandItem", {}, [`<${s.iconName} />`, `<span>${s.label}</span>`]))
            ),
            jsx("CommandSeparator"),
            jsx(
              "CommandGroup",
              { heading: "Settings" },
              SETTINGS.map((s) =>
                jsx("CommandItem", {}, [
                  `<${s.iconName} />`,
                  `<span>${s.label}</span>`,
                  p.shortcuts ? jsx("CommandShortcut", {}, s.shortcut) : null,
                ])
              )
            ),
          ]),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Typing", action: "Filters items in the list." },
      { key: "ArrowDown / ArrowUp", action: "Moves the selection to the next or previous item (wraps when `loop` is set)." },
      { key: "Home / End", action: "Selects the first or last item." },
      { key: "Enter", action: "Runs the selected item's `onSelect`." },
      { key: "Escape", action: "In CommandDialog, closes the dialog and returns focus to the element that opened it." },
    ],
    aria: [
      "The input has `role=\"combobox\"` with `aria-expanded`, `aria-controls` and `aria-activedescendant` pointing to the selected item.",
      "The list has `role=\"listbox\"`; items are `role=\"option\"` with `aria-selected` and `aria-disabled`.",
      "Groups have `role=\"presentation\"`, and their `heading` labels the group of options.",
      "`CommandSeparator` is rendered with `aria-hidden`: cmdk gives it `role=\"separator\"`, which is not an allowed child of `role=\"listbox\"` (axe `aria-required-children`). The groups already convey the structure, so the line is decorative.",
      "When a search matches nothing, cmdk leaves an empty `role=\"listbox\"` next to `CommandEmpty`. This is upstream cmdk behaviour; Lapis doesn't patch the ARIA. Always render `CommandEmpty` so sighted users get the message.",
      "CommandDialog includes a visually hidden DialogTitle and DialogDescription (override them with `title` and `description`).",
    ],
    notes: [
      "WCAG 2.1.1 Keyboard: the whole menu works from the input without moving DOM focus, so keep focus in the input.",
      "WCAG 4.1.3 Status Messages: CommandEmpty appears visually but isn't announced. Add a live region if result counts matter.",
      "WCAG 1.3.1 Info and Relationships: shortcuts are plain text. Don't rely on them as the only way to run a command.",
      "Icons in items are decorative; the item's text gives it its accessible name.",
    ],
  },
})
