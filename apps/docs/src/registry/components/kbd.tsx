import { Fragment } from "react"
import { SearchIcon } from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Kbd, KbdGroup } from "@ctrl-k/lapis-react/components/kbd"

import { control, defineComponent, defineScenario, jsx, nd } from "../define"

const PLATFORM_KEYS = {
  mac: ["⌘", "⇧", "P"],
  windows: ["Ctrl", "Shift", "P"],
} as const

function splitKeys(keys: string) {
  return keys
    .split("+")
    .map((k) => k.trim())
    .filter(Boolean)
}

export const kbdDoc = defineComponent({
  slug: "kbd",
  name: "Kbd",
  description: "Displays a keyboard key or shortcut.",
  category: "Data display",
  tags: ["keyboard", "shortcut", "hotkey", "key", "keybinding"],
  importPath: "@ctrl-k/lapis-react/components/kbd",
  imports: ["Kbd", "KbdGroup"],
  usage: [
    "Use to show keyboard shortcuts in menus, tooltips, buttons and help text.",
    "Wrap the keys of a combination in `KbdGroup`, with one `Kbd` per key.",
    "Inside a Tooltip, Kbd switches to colors that contrast with the tooltip background.",
    "Kbd only displays the shortcut. Bind the key handler separately, and expose it with `aria-keyshortcuts` on the control it triggers.",
    "Show the platform's own keys: ⌘ ⇧ ⌥ on macOS, Ctrl Shift Alt elsewhere. Keep one `Kbd` per key and let KbdGroup space them; a visible `+` between keys is optional.",
    "In a Button, place the Kbd last; the button's padding and gap handle spacing.",
  ],
  anatomy: [
    { name: "Kbd", description: "A single key, rendered as `<kbd>`." },
    { name: "KbdGroup", description: "Inline wrapper for a combination of keys (also a `<kbd>`)." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Kbd",
      description: "A key or a key combination.",
      controls: [
        control.text("keys", "Keys", "⌘ + K", {
          description: "Demo input. Keys separated by `+`; more than one key renders a KbdGroup.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const keys = splitKeys(p.keys)
        if (keys.length === 1) return <Kbd>{keys[0]}</Kbd>
        return (
          <KbdGroup>
            {keys.map((k, i) => (
              <Kbd key={i}>{k}</Kbd>
            ))}
          </KbdGroup>
        )
      },
      code: (p) => {
        const keys = splitKeys(p.keys)
        if (keys.length === 1) return jsx("Kbd", {}, keys[0])
        return jsx("KbdGroup", {}, keys.map((k) => jsx("Kbd", {}, k)))
      },
    }),
    defineScenario({
      id: "combination",
      name: "Key combination",
      description: "A three-key shortcut in KbdGroup, shown for macOS or Windows.",
      controls: [
        control.select("platform", "Platform", ["mac", "windows"] as const, "mac", {
          description: "Demo only: which modifier labels to show.",
          propType: "—",
        }),
        control.boolean("separator", "Show +", false, {
          description: "Demo only: plain `+` text between the keys.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const keys = PLATFORM_KEYS[p.platform]
        return (
          <KbdGroup>
            {keys.map((k, i) => (
              <Fragment key={k}>
                {p.separator && i > 0 && <span className="text-sm text-muted-foreground">+</span>}
                <Kbd>{k}</Kbd>
              </Fragment>
            ))}
          </KbdGroup>
        )
      },
      code: (p) =>
        jsx(
          "KbdGroup",
          {},
          PLATFORM_KEYS[p.platform].flatMap((k, i) => [
            p.separator && i > 0 ? `<span className="text-sm text-muted-foreground">+</span>` : null,
            jsx("Kbd", {}, k),
          ])
        ),
    }),
    defineScenario({
      id: "in-button",
      name: "In a button",
      description: "A search button that shows its shortcut, announced with `aria-keyshortcuts`.",
      controls: [
        control.select("variant", "Button variant", ["outline", "secondary", "ghost"] as const, "outline", {
          description: "Not a Kbd prop: the Button `variant`.",
          propType: "—",
        }),
        control.select("platform", "Platform", ["mac", "windows"] as const, "mac", {
          description: "Demo only: ⌘ K or Ctrl K.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const mod = p.platform === "mac" ? "⌘" : "Ctrl"
        return (
          <Button variant={p.variant} aria-keyshortcuts={p.platform === "mac" ? "Meta+K" : "Control+K"}>
            <SearchIcon data-icon="inline-start" />
            Search
            <KbdGroup data-icon="inline-end">
              <Kbd>{mod}</Kbd>
              <Kbd>K</Kbd>
            </KbdGroup>
          </Button>
        )
      },
      code: (p) =>
        jsx(
          "Button",
          {
            variant: nd<string>(p.variant, "default"),
            "aria-keyshortcuts": p.platform === "mac" ? "Meta+K" : "Control+K",
          },
          [
            `<SearchIcon data-icon="inline-start" />`,
            "Search",
            jsx("KbdGroup", { "data-icon": "inline-end" }, [
              jsx("Kbd", {}, p.platform === "mac" ? "⌘" : "Ctrl"),
              jsx("Kbd", {}, "K"),
            ]),
          ]
        ),
    }),
    defineScenario({
      id: "in-text",
      name: "In text",
      description: "Keys referenced inline in help text.",
      controls: [
        control.text("key", "Key", "Esc", {
          description: "Demo only: the key named in the sentence.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <p className="max-w-sm text-sm text-muted-foreground">
          Press <Kbd>{p.key}</Kbd> to close the dialog, or <Kbd>Tab</Kbd> to move to the next field.
        </p>
      ),
      code: (p) =>
        jsx(
          "p",
          { className: "text-sm text-muted-foreground" },
          `Press ${jsx("Kbd", {}, p.key)} to close the dialog, or <Kbd>Tab</Kbd> to move to the next field.`
        ),
    }),
  ],
  a11y: {
    keyboard: [{ key: "—", action: "Not interactive. Kbd has `pointer-events: none` and isn't focusable." }],
    aria: [
      "Renders a native `<kbd>` element, so screen readers read the key text as written.",
      "Symbols like ⌘, ⇧ and ⌥ may be read inconsistently or skipped. Add a visually hidden name or `aria-label` (e.g. \"Command\") when the shortcut matters.",
      "KbdGroup is also a `<kbd>`, which follows the HTML convention of nesting `<kbd>` for key combinations.",
      "Inside a Button the keys become part of its accessible name (\"Search ⌘ K\"). Add `aria-keyshortcuts` (e.g. `Meta+K`) so assistive tech can announce the shortcut in a standard form.",
    ],
    notes: [
      "WCAG 1.4.3 Contrast: the key text uses `text-muted-foreground` on `bg-muted`. Check contrast if you change the colors.",
      "WCAG 2.1.4 Character Key Shortcuts: if you document a single-key shortcut, users must be able to turn it off or remap it, or it must only work when its component is focused.",
      "WCAG 1.3.3 Sensory Characteristics: show platform-appropriate keys (⌘ on macOS, Ctrl elsewhere) instead of relying on one platform's symbols.",
    ],
  },
})
