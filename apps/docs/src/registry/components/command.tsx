import { useEffect, useState } from "react"
import {
  CalculatorIcon,
  CalendarIcon,
  CircleIcon,
  CreditCardIcon,
  FileTextIcon,
  SettingsIcon,
  SmileIcon,
  UserIcon,
} from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@ctrl-k/lapis-react/components/command"
import { Kbd, KbdGroup } from "@ctrl-k/lapis-react/components/kbd"

import { control, defineComponent, defineScenario, expr, jsx } from "../define"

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

const PAGES = ["Getting started", "Design tokens", "Theming", "Accessibility"] as const

const LABELS = [
  { value: "bug", label: "Bug", color: "text-destructive" },
  { value: "feature", label: "Feature", color: "text-primary" },
  { value: "docs", label: "Documentation", color: "text-muted-foreground" },
  { value: "a11y", label: "Accessibility", color: "text-primary" },
  { value: "perf", label: "Performance", color: "text-muted-foreground" },
] as const

function CommandPaletteDemo(p: { title: string; showCloseButton: boolean }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "j" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Search docs
        <KbdGroup data-icon="inline-end">
          <Kbd>⌘</Kbd>
          <Kbd>J</Kbd>
        </KbdGroup>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title={p.title} showCloseButton={p.showCloseButton}>
        <CommandInput placeholder="Search pages and actions…" />
        <CommandList>
          <CommandGroup heading="Pages">
            {PAGES.map((page) => (
              <CommandItem key={page} onSelect={() => setOpen(false)}>
                <FileTextIcon />
                <span>{page}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Settings">
            {SETTINGS.map(({ label, icon: Icon, shortcut }) => (
              <CommandItem key={label} onSelect={() => setOpen(false)}>
                <Icon />
                <span>{label}</span>
                <CommandShortcut>{shortcut}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
      </CommandDialog>
    </>
  )
}

function LabelPicker(p: { placeholder: string }) {
  const [selected, setSelected] = useState<string[]>(["bug", "a11y"])

  function toggle(value: string) {
    setSelected((s) => (s.includes(value) ? s.filter((v) => v !== value) : [...s, value]))
  }

  return (
    <Command className="max-w-xs border">
      <CommandInput placeholder={p.placeholder} aria-label="Filter labels" />
      <CommandList>
        <CommandGroup heading={`Labels (${selected.length} selected)`}>
          {LABELS.map((l) => {
            const checked = selected.includes(l.value)
            return (
              <CommandItem
                key={l.value}
                value={l.value}
                keywords={[l.label]}
                data-checked={checked}
                aria-checked={checked}
                onSelect={toggle}
              >
                <CircleIcon className={l.color} />
                <span>{l.label}</span>
              </CommandItem>
            )
          })}
        </CommandGroup>
      </CommandList>
      <CommandEmpty>No labels found.</CommandEmpty>
    </Command>
  )
}

function EmptyDemo(p: { search: string }) {
  const [search, setSearch] = useState(p.search)
  return (
    <Command className="max-w-sm border">
      <CommandInput value={search} onValueChange={setSearch} placeholder="Search frameworks…" />
      <CommandList>
        <CommandGroup heading="Frameworks">
          {["Next.js", "Remix", "Astro", "SvelteKit"].map((f) => (
            <CommandItem key={f}>{f}</CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
      <CommandEmpty>
        No results for &ldquo;{search}&rdquo;. Try a shorter search.
      </CommandEmpty>
    </Command>
  )
}

export const commandDoc = defineComponent({
  slug: "command",
  name: "Command",
  description: "A searchable list of commands or destinations, often used as a command palette.",
  category: "Navigation",
  tags: ["command palette", "cmdk", "search", "menu", "launcher", "quick actions"],
  importPath: "@ctrl-k/lapis",
  subpath: "command",
  imports: [
    "Command",
    "CommandDialog",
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
    "Always include `CommandEmpty` for searches with no results, and render it inside `Command`, next to `CommandList`. It always appears right after the list and is announced to screen readers.",
    "Give the input a visible `placeholder`, which also names it. Pass `label` to `Command` or `aria-label` to `CommandInput` for a different name.",
    "Use `onSelect` on CommandItem to run the action. Shortcuts shown in `CommandShortcut` are display-only; bind them separately.",
    "Matching uses the item's text. Add `keywords` to items that should also match synonyms.",
    "Command doesn't bind ⌘K for you. Add a `keydown` listener that toggles the `CommandDialog`'s `open`, and avoid shortcuts the browser or your app already use.",
    "For multi-select lists, set `data-checked` on CommandItem to show the check icon and `aria-checked` so the state is announced.",
  ],
  anatomy: [
    { name: "Command", description: "Root. Handles filtering and keyboard navigation. Takes `loop`, `filter`, `shouldFilter`." },
    { name: "CommandDialog", description: "Dialog wrapper for a palette that renders the `Command` root itself: put `CommandInput`, `CommandList`, ... directly inside. Takes `open`, `onOpenChange`, `title`, `description`, `showCloseButton`, `closeLabel`, and `commandProps` for the root (e.g. `{ shouldFilter: false }`)." },
    { name: "CommandInput", description: "Search field with a leading search icon. Named by its `aria-label`, else the CommandDialog `title`, else its `placeholder`; a `label` on `Command` overrides all three." },
    { name: "CommandList", description: "Scrollable listbox that holds the groups." },
    { name: "CommandEmpty", description: "Shown when no items match. It reads the filter state from `Command` and renders into the status region after CommandList." },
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
          <CommandEmpty>No results found.</CommandEmpty>
        </Command>
      ),
      code: (p) =>
        jsx("Command", { loop: p.loop, className: "max-w-sm border" }, [
          jsx("CommandInput", { placeholder: p.placeholder }),
          jsx("CommandList", {}, [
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
          jsx("CommandEmpty", {}, "No results found."),
        ]),
    }),
    defineScenario({
      id: "in-dialog",
      name: "Command palette",
      description: "`CommandDialog` opened from a button or with ⌘J / Ctrl+J. Selecting an item closes it.",
      controls: [
        control.text("title", "Dialog title", "Search documentation", {
          description: "Set on `CommandDialog`. Visually hidden title that names the dialog for assistive tech.",
          propType: "string",
        }),
        control.boolean("showCloseButton", "Close button", false, {
          description: "Set on `CommandDialog`. Shows the × button in the corner.",
        }),
      ],
      render: (p) => <CommandPaletteDemo {...p} />,
      code: (p) =>
        [
          "const [open, setOpen] = useState(false)",
          "",
          "useEffect(() => {",
          "  function onKeyDown(event: KeyboardEvent) {",
          `    if (event.key === "j" && (event.metaKey || event.ctrlKey)) {`,
          "      event.preventDefault()",
          "      setOpen((o) => !o)",
          "    }",
          "  }",
          `  document.addEventListener("keydown", onKeyDown)`,
          `  return () => document.removeEventListener("keydown", onKeyDown)`,
          "}, [])",
          "",
          "<>",
          jsx("Button", { variant: "outline", onClick: expr("() => setOpen(true)") }, [
            "Search docs",
            jsx("KbdGroup", { "data-icon": "inline-end" }, ["<Kbd>⌘</Kbd>", "<Kbd>J</Kbd>"]),
          ]),
          jsx(
            "CommandDialog",
            {
              open: expr("open"),
              onOpenChange: expr("setOpen"),
              title: p.title,
              showCloseButton: p.showCloseButton,
            },
            [
              `<CommandInput placeholder="Search pages and actions…" />`,
              jsx("CommandList", {}, [
                jsx(
                  "CommandGroup",
                  { heading: "Pages" },
                  PAGES.map((page) =>
                    jsx("CommandItem", { onSelect: expr("() => setOpen(false)") }, [
                      "<FileTextIcon />",
                      `<span>${page}</span>`,
                    ])
                  )
                ),
                jsx("CommandSeparator"),
                jsx(
                  "CommandGroup",
                  { heading: "Settings" },
                  SETTINGS.map((s) =>
                    jsx("CommandItem", { onSelect: expr("() => setOpen(false)") }, [
                      `<${s.iconName} />`,
                      `<span>${s.label}</span>`,
                      jsx("CommandShortcut", {}, s.shortcut),
                    ])
                  )
                ),
              ]),
              jsx("CommandEmpty", {}, "No results found."),
            ]
          ),
          "</>",
        ].join("\n"),
    }),
    defineScenario({
      id: "checked-items",
      name: "Checked items",
      description: "A filterable multi-select. `data-checked` shows the check icon and `aria-checked` exposes the state.",
      controls: [
        control.text("placeholder", "Placeholder", "Filter labels…", {
          description: "Placeholder of `CommandInput`.",
          propType: "string",
        }),
      ],
      render: (p) => <LabelPicker {...p} />,
      code: (p) =>
        [
          `const labels = ${JSON.stringify(LABELS.map(({ value, label, color }) => ({ value, label, color })), null, 2).replace(/"(\w+)":/g, "$1:")}`,
          "",
          `const [selected, setSelected] = useState(["bug", "a11y"])`,
          "",
          "function toggle(value: string) {",
          "  setSelected((s) => (s.includes(value) ? s.filter((v) => v !== value) : [...s, value]))",
          "}",
          "",
          jsx("Command", { className: "max-w-xs border" }, [
            jsx("CommandInput", { placeholder: p.placeholder, "aria-label": "Filter labels" }),
            jsx("CommandList", {}, [
              jsx("CommandGroup", { heading: expr("`Labels (${selected.length} selected)`") }, [
                "{labels.map((l) => (",
                "  " +
                  jsx(
                    "CommandItem",
                    {
                      key: expr("l.value"),
                      value: expr("l.value"),
                      keywords: expr("[l.label]"),
                      "data-checked": expr("selected.includes(l.value)"),
                      "aria-checked": expr("selected.includes(l.value)"),
                      onSelect: expr("toggle"),
                    },
                    ["<CircleIcon className={l.color} />", "<span>{l.label}</span>"]
                  ).replace(/\n/g, "\n  "),
                "))}",
              ]),
            ]),
            jsx("CommandEmpty", {}, "No labels found."),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "empty-state",
      name: "Empty state",
      description: "A search with no matches shows `CommandEmpty`. The input is controlled with `value` and `onValueChange`.",
      controls: [
        control.text("search", "Search", "Angular", {
          description: "Not a prop here: initial search text passed to `useState`.",
          propType: "—",
        }),
      ],
      render: (p) => <EmptyDemo key={p.search} {...p} />,
      code: (p) =>
        [
          `const [search, setSearch] = useState(${JSON.stringify(p.search)})`,
          "",
          jsx("Command", { className: "max-w-sm border" }, [
            jsx("CommandInput", {
              value: expr("search"),
              onValueChange: expr("setSearch"),
              placeholder: "Search frameworks…",
            }),
            jsx("CommandList", {}, [
              jsx(
                "CommandGroup",
                { heading: "Frameworks" },
                ["Next.js", "Remix", "Astro", "SvelteKit"].map((f) => jsx("CommandItem", {}, f))
              ),
            ]),
            jsx("CommandEmpty", {}, "No results for &ldquo;{search}&rdquo;. Try a shorter search."),
          ]),
        ].join("\n"),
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
      "The input's accessible name is the `label` of `Command`, else its own `aria-label`, else the `title` of `CommandDialog`, else its `placeholder`.",
      "The list has `role=\"listbox\"`; items are `role=\"option\"` with `aria-selected` and `aria-disabled`.",
      "Groups have `role=\"presentation\"`, and their `heading` labels the group of options.",
      "`CommandSeparator` is rendered with `aria-hidden`: it would otherwise get `role=\"separator\"`, which is not an allowed child of `role=\"listbox\"` (axe `aria-required-children`). The groups already convey the structure, so the line is decorative.",
      "`CommandList` is followed by an always-present `role=\"status\"` element. `CommandEmpty` renders into it, even when you place it inside `CommandList`, because a listbox may only contain options and groups.",
      "CommandDialog includes a visually hidden DialogTitle and DialogDescription (override them with `title` and `description`).",
      "`aria-selected` on an item marks the keyboard highlight, not a chosen value. For multi-select, add `aria-checked`, which `role=\"option\"` supports.",
    ],
    notes: [
      "WCAG 2.1.1 Keyboard: the whole menu works from the input without moving DOM focus, so keep focus in the input.",
      "WCAG 2.4.7 Focus Visible: the highlighted item has a 1px inset ring in `ring` on top of its fill, which alone is about 1.1:1. Keep the ring if you restyle items.",
      "WCAG 4.1.3 Status Messages: CommandEmpty is announced when a search matches nothing. The number of results isn't; add your own live region if it matters.",
      "WCAG 1.3.1 Info and Relationships: shortcuts are plain text. Don't rely on them as the only way to run a command.",
      "Icons in items are decorative; the item's text gives it its accessible name.",
    ],
  },
})
