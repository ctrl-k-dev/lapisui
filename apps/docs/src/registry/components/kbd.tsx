import { Kbd, KbdGroup } from "@ctrl-k/lapis-react/components/kbd"

import { control, defineComponent, defineScenario, jsx } from "../define"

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
    "Kbd only displays the shortcut. Bind the key handler separately.",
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
  ],
  a11y: {
    keyboard: [{ key: "—", action: "Not interactive. Kbd has `pointer-events: none` and isn't focusable." }],
    aria: [
      "Renders a native `<kbd>` element, so screen readers read the key text as written.",
      "Symbols like ⌘, ⇧ and ⌥ may be read inconsistently or skipped. Add a visually hidden name or `aria-label` (e.g. \"Command\") when the shortcut matters.",
      "KbdGroup is also a `<kbd>`, which follows the HTML convention of nesting `<kbd>` for key combinations.",
    ],
    notes: [
      "WCAG 1.4.3 Contrast: the key text uses `text-muted-foreground` on `bg-muted`. Check contrast if you change the colors.",
      "WCAG 2.1.4 Character Key Shortcuts: if you document a single-key shortcut, users must be able to turn it off or remap it, or it must only work when its component is focused.",
      "WCAG 1.3.3 Sensory Characteristics: show platform-appropriate keys (⌘ on macOS, Ctrl elsewhere) instead of relying on one platform's symbols.",
    ],
  },
})
