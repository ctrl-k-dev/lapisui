import { useState } from "react"
import {
  CopyIcon,
  CreditCardIcon,
  LinkIcon,
  LogOutIcon,
  MailIcon,
  MessageSquareIcon,
  MoreHorizontalIcon,
  PencilIcon,
  SettingsIcon,
  Share2Icon,
  Trash2Icon,
  UserIcon,
} from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@ctrl-k/lapis-react/components/dropdown-menu"
import { Kbd, KbdGroup } from "@ctrl-k/lapis-react/components/kbd"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const ITEMS = [
  { label: "Profile", icon: UserIcon, iconName: "UserIcon", shortcut: "⇧⌘P" },
  { label: "Billing", icon: CreditCardIcon, iconName: "CreditCardIcon", shortcut: "⌘B" },
  { label: "Settings", icon: SettingsIcon, iconName: "SettingsIcon", shortcut: "⌘S" },
] as const

const COLUMNS = [
  { key: "status", label: "Status" },
  { key: "email", label: "Email" },
  { key: "amount", label: "Amount" },
  { key: "date", label: "Date", disabled: true },
] as const

const DENSITIES = [
  { value: "compact", label: "Compact" },
  { value: "comfortable", label: "Comfortable" },
  { value: "spacious", label: "Spacious" },
] as const

function ColumnsMenu(p: { closeOnClick: boolean }) {
  const [visible, setVisible] = useState<Record<string, boolean>>({
    status: true,
    email: true,
    amount: false,
    date: true,
  })
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>Columns</DropdownMenuTrigger>
      <DropdownMenuContent className="w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
          {COLUMNS.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.key}
              checked={visible[column.key]}
              onCheckedChange={(checked) => setVisible((v) => ({ ...v, [column.key]: checked }))}
              disabled={"disabled" in column && column.disabled}
              closeOnClick={p.closeOnClick}
            >
              {column.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function DensityMenu(p: { defaultValue: (typeof DENSITIES)[number]["value"] }) {
  const [density, setDensity] = useState<string>(p.defaultValue)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>View options</DropdownMenuTrigger>
      <DropdownMenuContent className="w-44">
        <DropdownMenuRadioGroup value={density} onValueChange={setDensity}>
          <DropdownMenuLabel>Row density</DropdownMenuLabel>
          {DENSITIES.map((d) => (
            <DropdownMenuRadioItem key={d.value} value={d.value}>
              {d.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const EDIT_ITEMS = [
  { label: "Edit", icon: PencilIcon, iconName: "PencilIcon", keys: ["⌘", "E"] },
  { label: "Duplicate", icon: CopyIcon, iconName: "CopyIcon", keys: ["⌘", "D"] },
] as const
const SHARE_ITEMS = [
  { label: "Copy link", icon: LinkIcon, iconName: "LinkIcon" },
  { label: "Email", icon: MailIcon, iconName: "MailIcon" },
  { label: "Message", icon: MessageSquareIcon, iconName: "MessageSquareIcon" },
] as const

function kbdCode(keys: readonly string[]) {
  return jsx("KbdGroup", {}, keys.map((k) => `<Kbd>${k}</Kbd>`))
}

export const dropdownMenuDoc = defineComponent({
  slug: "dropdown-menu",
  name: "Dropdown Menu",
  description: "A menu of actions or options that opens from a button.",
  category: "Overlay",
  tags: ["menu", "actions", "overflow", "context", "options", "popover"],
  importPath: "@ctrl-k/lapis",
  subpath: "dropdown-menu",
  imports: [
    "DropdownMenu",
    "DropdownMenuTrigger",
    "DropdownMenuContent",
    "DropdownMenuGroup",
    "DropdownMenuLabel",
    "DropdownMenuItem",
    "DropdownMenuSeparator",
    "DropdownMenuShortcut",
    "DropdownMenuCheckboxItem",
    "DropdownMenuRadioGroup",
    "DropdownMenuRadioItem",
    "DropdownMenuSub",
    "DropdownMenuSubTrigger",
    "DropdownMenuSubContent",
  ],
  usage: [
    "Use for a set of actions on one object, like an account menu or a row's overflow (⋯) menu.",
    "Render the trigger as a Button with `render={<Button variant=\"outline\" />}`.",
    "Put items in a `DropdownMenuGroup`; a `DropdownMenuLabel` must also be inside its group. Split groups with `DropdownMenuSeparator`.",
    "Use `variant=\"destructive\"` on items that delete data, and keep them at the end of the menu.",
    "Use `DropdownMenuCheckboxItem` for independent on/off options and `DropdownMenuRadioGroup` for one-of-many settings. Both stay open on click by default so users can see the change.",
    "Nest related actions in a `DropdownMenuSub`. Keep nesting to one level; deeper menus are hard to use with a pointer and a keyboard.",
    "Show shortcuts with `Kbd` inside `DropdownMenuShortcut`. They are display-only, so bind the keys separately.",
    "An icon-only trigger needs an `aria-label`, e.g. `<Button size=\"icon\" aria-label=\"More actions\" />`.",
    "For choosing a form value, use Select or Combobox instead.",
  ],
  anatomy: [
    { name: "DropdownMenu", description: "Root. Holds the open state." },
    { name: "DropdownMenuTrigger", description: "Button that opens the menu." },
    { name: "DropdownMenuContent", description: "Positioned popup (`side`, `align`, `sideOffset`). `anchor` positions it against another element than the trigger, for a controlled menu opened from your own button." },
    { name: "DropdownMenuGroup / DropdownMenuLabel", description: "Group of related items and its label." },
    { name: "DropdownMenuItem", description: "An action. Supports `variant`, `inset` and `disabled`." },
    { name: "DropdownMenuShortcut", description: "Right-aligned keyboard hint." },
    { name: "DropdownMenuSeparator", description: "Divider between groups." },
    { name: "DropdownMenuCheckboxItem", description: "Toggleable item with a check indicator (`checked`, `onCheckedChange`, `closeOnClick`)." },
    { name: "DropdownMenuRadioGroup / DropdownMenuRadioItem", description: "Single-choice set (`value`, `onValueChange`). The group also labels a nested DropdownMenuLabel." },
    { name: "DropdownMenuSub / SubTrigger / SubContent", description: "Nested submenu. The sub trigger renders a chevron. It opens on hover after a fixed 100 ms (the `dwell.submenu` token), or only on click with `openOnHover={false}`." },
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
    defineScenario({
      id: "checkbox-items",
      name: "Checkbox items",
      description: "Toggle options on and off with `DropdownMenuCheckboxItem`. The menu stays open while you toggle.",
      controls: [
        control.boolean("closeOnClick", "Close on click", false, {
          description: "Set on `DropdownMenuCheckboxItem`. Closes the menu when an item is toggled.",
        }),
      ],
      render: (p) => <ColumnsMenu {...p} />,
      code: (p) =>
        [
          "const [visible, setVisible] = useState({",
          "  status: true,",
          "  email: true,",
          "  amount: false,",
          "  date: true,",
          "})",
          "",
          jsx("DropdownMenu", {}, [
            jsx("DropdownMenuTrigger", { render: expr(`<Button variant="outline" />`) }, "Columns"),
            jsx("DropdownMenuContent", { className: "w-44" }, [
              jsx("DropdownMenuGroup", {}, [
                jsx("DropdownMenuLabel", {}, "Visible columns"),
                ...COLUMNS.map((c) =>
                  jsx(
                    "DropdownMenuCheckboxItem",
                    {
                      checked: expr(`visible.${c.key}`),
                      onCheckedChange: expr(`(checked) => setVisible((v) => ({ ...v, ${c.key}: checked }))`),
                      disabled: "disabled" in c && c.disabled,
                      closeOnClick: p.closeOnClick,
                    },
                    c.label
                  )
                ),
              ]),
            ]),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "radio-items",
      name: "Radio items",
      description: "Pick one option from a set with `DropdownMenuRadioGroup` and `DropdownMenuRadioItem`.",
      controls: [
        control.select("defaultValue", "Initial value", ["compact", "comfortable", "spacious"] as const, "comfortable", {
          description: "Not a prop here: the initial state passed to `useState`. The radio group is controlled with `value` and `onValueChange`.",
          propType: "—",
        }),
      ],
      render: (p) => <DensityMenu key={p.defaultValue} {...p} />,
      code: (p) =>
        [
          `const [density, setDensity] = useState(${JSON.stringify(p.defaultValue)})`,
          "",
          jsx("DropdownMenu", {}, [
            jsx("DropdownMenuTrigger", { render: expr(`<Button variant="outline" />`) }, "View options"),
            jsx("DropdownMenuContent", { className: "w-44" }, [
              jsx("DropdownMenuRadioGroup", { value: expr("density"), onValueChange: expr("setDensity") }, [
                jsx("DropdownMenuLabel", {}, "Row density"),
                ...DENSITIES.map((d) => jsx("DropdownMenuRadioItem", { value: d.value }, d.label)),
              ]),
            ]),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "submenu",
      name: "Submenu and shortcuts",
      description: "A row overflow menu with `Kbd` shortcuts and a nested Share submenu.",
      controls: [
        control.select("side", "Submenu side", ["right", "left"] as const, "right", {
          description: "Set on `DropdownMenuSubContent`. Side of the parent item the submenu opens on.",
          propType: `"top" | "right" | "bottom" | "left" | "inline-start" | "inline-end"`,
        }),
        control.boolean("openOnHover", "Open submenu on hover", true, {
          description: "Set on `DropdownMenuSubTrigger`. Whether hovering the item opens the submenu.",
        }),
      ],
      render: (p) => (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="More actions" />}>
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-48">
            <DropdownMenuGroup>
              {EDIT_ITEMS.map(({ label, icon: Icon, keys }) => (
                <DropdownMenuItem key={label}>
                  <Icon />
                  {label}
                  <DropdownMenuShortcut>
                    <KbdGroup>
                      {keys.map((k) => (
                        <Kbd key={k}>{k}</Kbd>
                      ))}
                    </KbdGroup>
                  </DropdownMenuShortcut>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger openOnHover={p.openOnHover}>
                  <Share2Icon />
                  Share
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent side={p.side}>
                  <DropdownMenuGroup>
                    {SHARE_ITEMS.map(({ label, icon: Icon }) => (
                      <DropdownMenuItem key={label}>
                        <Icon />
                        {label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive">
                <Trash2Icon />
                Delete
                <DropdownMenuShortcut>
                  <KbdGroup>
                    <Kbd>⌘</Kbd>
                    <Kbd>⌫</Kbd>
                  </KbdGroup>
                </DropdownMenuShortcut>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
      code: (p) =>
        jsx("DropdownMenu", {}, [
          jsx(
            "DropdownMenuTrigger",
            { render: expr(`<Button variant="outline" size="icon" aria-label="More actions" />`) },
            "<MoreHorizontalIcon />"
          ),
          jsx("DropdownMenuContent", { className: "w-48" }, [
            jsx("DropdownMenuGroup", {}, [
              ...EDIT_ITEMS.map((i) =>
                jsx("DropdownMenuItem", {}, [
                  `<${i.iconName} />`,
                  i.label,
                  jsx("DropdownMenuShortcut", {}, kbdCode(i.keys)),
                ])
              ),
              jsx("DropdownMenuSub", {}, [
                jsx("DropdownMenuSubTrigger", { openOnHover: p.openOnHover ? undefined : expr("false") }, [
                  "<Share2Icon />",
                  "Share",
                ]),
                jsx(
                  "DropdownMenuSubContent",
                  { side: nd(p.side, "right") },
                  jsx(
                    "DropdownMenuGroup",
                    {},
                    SHARE_ITEMS.map((i) => jsx("DropdownMenuItem", {}, [`<${i.iconName} />`, i.label]))
                  )
                ),
              ]),
            ]),
            jsx("DropdownMenuSeparator"),
            jsx("DropdownMenuGroup", {}, [
              jsx("DropdownMenuItem", { variant: "destructive" }, [
                "<Trash2Icon />",
                "Delete",
                jsx("DropdownMenuShortcut", {}, kbdCode(["⌘", "⌫"])),
              ]),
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
      { key: "Enter / Space", action: "Activates the focused item and closes the menu. Checkbox and radio items toggle and keep the menu open." },
      { key: "Escape", action: "Closes the menu and returns focus to the trigger." },
      { key: "ArrowRight / Enter / Space", action: "On a submenu trigger, opens the submenu and focuses its first item." },
      { key: "ArrowLeft", action: "In a submenu, closes it and returns focus to its trigger." },
      { key: "Escape (in a submenu)", action: "Closes the whole menu tree and returns focus to the main trigger." },
    ],
    aria: [
      "The trigger has `aria-haspopup=\"menu\"` and `aria-expanded`.",
      "The popup has `role=\"menu\"`; items are `role=\"menuitem\"` (or `menuitemcheckbox`/`menuitemradio`).",
      "Groups have `role=\"group\"` and are labelled by their DropdownMenuLabel.",
      "Checkbox and radio items expose their state with `aria-checked`; the check icon is decorative.",
      "A submenu trigger is a `menuitem` with `aria-haspopup=\"menu\"` and `aria-expanded`.",
      "Separators have `role=\"separator\"`; shortcuts and icons are plain decorative content.",
    ],
    notes: [
      "WCAG 2.1.1 Keyboard: every item can be reached with arrow keys and typeahead. Items use roving focus, so Tab leaves the menu.",
      "WCAG 2.4.7 Focus Visible: the highlighted item has a 1px inset ring in `ring` on top of its fill, which alone is about 1.1:1. Keep the ring if you restyle items, destructive ones included.",
      "WCAG 2.4.3 Focus Order: closing the menu returns focus to the trigger.",
      "WCAG 1.4.1 Use of Color: destructive items are red, so make sure their label also says what they do (\"Delete\", \"Log out\").",
      "WCAG 2.5.1 Pointer Gestures / 2.1.1: submenus open on click and with ArrowRight, not only on hover, so they work on touch and keyboard.",
      "Shortcut hints inside `Kbd` are read as part of the item's name (e.g. \"Edit ⌘ E\"). Keep them short.",
      "Don't put links that users need to bookmark or open in a new tab only in a menu.",
    ],
  },
})
