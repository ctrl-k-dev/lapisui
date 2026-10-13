import { CreditCardIcon, LogOutIcon, SettingsIcon, UserIcon } from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@ctrl-k/lapis-react/components/dropdown-menu"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const ITEMS = [
  { label: "Profile", icon: UserIcon, iconName: "UserIcon", shortcut: "⇧⌘P" },
  { label: "Billing", icon: CreditCardIcon, iconName: "CreditCardIcon", shortcut: "⌘B" },
  { label: "Settings", icon: SettingsIcon, iconName: "SettingsIcon", shortcut: "⌘S" },
] as const

export const dropdownMenuDoc = defineComponent({
  slug: "dropdown-menu",
  name: "Dropdown Menu",
  description: "A menu of actions or options that opens from a button.",
  category: "Overlay",
  tags: ["menu", "actions", "overflow", "context", "options", "popover"],
  importPath: "@ctrl-k/lapis-react/components/dropdown-menu",
  imports: [
    "DropdownMenu",
    "DropdownMenuTrigger",
    "DropdownMenuContent",
    "DropdownMenuGroup",
    "DropdownMenuLabel",
    "DropdownMenuItem",
    "DropdownMenuSeparator",
    "DropdownMenuShortcut",
  ],
  usage: [
    "Use for a set of actions on one object, like an account menu or a row's overflow (⋯) menu.",
    "Render the trigger as a Button with `render={<Button variant=\"outline\" />}`.",
    "Put items in a `DropdownMenuGroup`; a `DropdownMenuLabel` must also be inside its group. Split groups with `DropdownMenuSeparator`.",
    "Use `variant=\"destructive\"` on items that delete data, and keep them at the end of the menu.",
    "For choosing a form value, use Select or Combobox instead.",
  ],
  anatomy: [
    { name: "DropdownMenu", description: "Root. Holds the open state." },
    { name: "DropdownMenuTrigger", description: "Button that opens the menu." },
    { name: "DropdownMenuContent", description: "Positioned popup (`side`, `align`, `sideOffset`)." },
    { name: "DropdownMenuGroup / DropdownMenuLabel", description: "Group of related items and its label." },
    { name: "DropdownMenuItem", description: "An action. Supports `variant`, `inset` and `disabled`." },
    { name: "DropdownMenuShortcut", description: "Right-aligned keyboard hint." },
    { name: "DropdownMenuSeparator", description: "Divider between groups." },
    { name: "Checkbox, radio and submenu items", description: "`DropdownMenuCheckboxItem`, `DropdownMenuRadioGroup`/`RadioItem` and `DropdownMenuSub` for richer menus." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Dropdown Menu",
      description: "An account menu. Click the trigger to open it.",
      controls: [
        control.text("trigger", "Trigger label", "Open menu", {
          description: "Content of `DropdownMenuTrigger`.",
          propType: "ReactNode",
        }),
        control.select("align", "Align", ["start", "center", "end"] as const, "start", {
          description: "`DropdownMenuContent` alignment relative to the trigger.",
        }),
        control.boolean("shortcuts", "Show shortcuts", true, {
          description: "Adds a `DropdownMenuShortcut` to each item.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>{p.trigger}</DropdownMenuTrigger>
          <DropdownMenuContent align={p.align} className="w-48">
            <DropdownMenuGroup>
              <DropdownMenuLabel>My account</DropdownMenuLabel>
              {ITEMS.map(({ label, icon: Icon, shortcut }) => (
                <DropdownMenuItem key={label}>
                  <Icon />
                  {label}
                  {p.shortcuts && <DropdownMenuShortcut>{shortcut}</DropdownMenuShortcut>}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive">
                <LogOutIcon />
                Log out
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
      code: (p) =>
        jsx("DropdownMenu", {}, [
          jsx("DropdownMenuTrigger", { render: expr(`<Button variant="outline" />`) }, p.trigger),
          jsx("DropdownMenuContent", { align: nd(p.align, "start"), className: "w-48" }, [
            jsx("DropdownMenuGroup", {}, [
              jsx("DropdownMenuLabel", {}, "My account"),
              ...ITEMS.map((i) =>
                jsx("DropdownMenuItem", {}, [
                  `<${i.iconName} />`,
                  i.label,
                  p.shortcuts ? jsx("DropdownMenuShortcut", {}, i.shortcut) : null,
                ])
              ),
            ]),
            jsx("DropdownMenuSeparator"),
            jsx("DropdownMenuGroup", {}, [
              jsx("DropdownMenuItem", { variant: "destructive" }, ["<LogOutIcon />", "Log out"]),
            ]),
          ]),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Enter / Space / ArrowDown", action: "On the trigger, opens the menu and focuses the first item." },
      { key: "ArrowUp", action: "On the trigger, opens the menu and focuses the last item." },
      { key: "ArrowDown / ArrowUp", action: "Moves focus between items." },
      { key: "Home / End", action: "Focuses the first or last item." },
      { key: "Typing a letter", action: "Focuses the next item whose label starts with that text (typeahead)." },
      { key: "Enter / Space", action: "Activates the focused item and closes the menu." },
      { key: "Escape", action: "Closes the menu and returns focus to the trigger." },
      { key: "ArrowRight / ArrowLeft", action: "Opens or closes a submenu." },
    ],
    aria: [
      "The trigger has `aria-haspopup=\"menu\"` and `aria-expanded`.",
      "The popup has `role=\"menu\"`; items are `role=\"menuitem\"` (or `menuitemcheckbox`/`menuitemradio`).",
      "Groups have `role=\"group\"` and are labelled by their DropdownMenuLabel.",
      "Separators have `role=\"separator\"`; shortcuts and icons are plain decorative content.",
    ],
    notes: [
      "WCAG 2.1.1 Keyboard: every item can be reached with arrow keys and typeahead. Items use roving focus, so Tab leaves the menu.",
      "WCAG 2.4.3 Focus Order: closing the menu returns focus to the trigger.",
      "WCAG 1.4.1 Use of Color: destructive items are red, so make sure their label also says what they do (\"Delete\", \"Log out\").",
      "Don't put links that users need to bookmark or open in a new tab only in a menu.",
    ],
  },
})
