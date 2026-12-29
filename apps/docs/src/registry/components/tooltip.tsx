import { BoldIcon, CopyIcon, SaveIcon, SettingsIcon } from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Kbd, KbdGroup } from "@ctrl-k/lapis-react/components/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@ctrl-k/lapis-react/components/tooltip"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const SIDES = ["top", "right", "bottom", "left", "inline-start", "inline-end"] as const
const ALIGNS = ["start", "center", "end"] as const

const side = control.select("side", "Side", SIDES, "top", {
  description:
    "Set on `TooltipContent`. Preferred side of the trigger; flips automatically when there isn't room. `inline-*` follow the writing direction.",
})
const align = control.select("align", "Align", ALIGNS, "center", {
  description: "Set on `TooltipContent`. Alignment along the chosen side.",
})
const sideOffset = control.number("sideOffset", "Side offset", 4, {
  min: 0,
  max: 24,
  step: 1,
  description: "Set on `TooltipContent`. Gap in px between trigger and tooltip.",
})

/** `aria-keyshortcuts` names for the symbols shown in `Kbd`. */
const KEY_NAMES: Record<string, string> = { "⌘": "Meta", "⌃": "Control", Ctrl: "Control", "⌥": "Alt", "⇧": "Shift" }

const keyShortcuts = (p: { modifier: string; shortcutKey: string }) =>
  [KEY_NAMES[p.modifier] ?? p.modifier, p.shortcutKey].filter(Boolean).join("+") || undefined

const ICONS = {
  settings: { icon: SettingsIcon, name: "SettingsIcon", label: "Settings" },
  copy: { icon: CopyIcon, name: "CopyIcon", label: "Copy link" },
  bold: { icon: BoldIcon, name: "BoldIcon", label: "Bold" },
} as const

export const tooltipDoc = defineComponent({
  slug: "tooltip",
  name: "Tooltip",
  description: "A short text label that appears when a control is hovered or focused.",
  category: "Overlay",
  tags: ["hint", "label", "hover", "title", "popover", "shortcut", "icon button"],
  importPath: "@ctrl-k/lapis",
  subpath: "tooltip",
  imports: ["Tooltip", "TooltipContent", "TooltipTrigger"],
  usage: [
    "Use tooltips to name icon-only buttons and to show keyboard shortcuts. Keep them to a few words of plain text.",
    "Never put interactive content (links, buttons) or essential information in a tooltip. Touch users can't open it; use a Popover or inline text instead.",
    "Attach the tooltip to a focusable element with `TooltipTrigger render={<Button … />}`, so keyboard users can open it too.",
    "The tooltip doesn't name the trigger. Icon-only buttons still need their own `aria-label`, usually with the same text as the tooltip.",
    "A `TooltipProvider` (with `delay={0}`) is mounted at the app root, so moving between neighbouring triggers opens tooltips instantly. Override per trigger with `delay`.",
    "Don't add tooltips to disabled buttons: disabled elements don't receive hover or focus. Explain why the action is unavailable in nearby text instead.",
  ],
  anatomy: [
    { name: "TooltipProvider", description: "Shares open/close delays between tooltips. Already mounted at the app root." },
    { name: "Tooltip", description: "Root. Holds open state (`open`, `defaultOpen`, `onOpenChange`, `disabled`)." },
    { name: "TooltipTrigger", description: "The element that opens the tooltip. Use `render` to attach it to a Button. Takes `delay` and `closeDelay`." },
    { name: "TooltipContent", description: "Portalled popup with an arrow. Positioned with `side`, `align`, `sideOffset` and `alignOffset`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Tooltip",
      description: "A tooltip on a text button. Hover or focus the button to show it. Hidden text linked with `aria-describedby` gives screen readers the same information.",
      controls: [
        control.text("content", "Content", "Add to library", {
          description: "Tooltip text, the children of `TooltipContent`.",
          propType: "ReactNode",
        }),
        side,
        align,
        sideOffset,
        control.text("triggerLabel", "Trigger label", "Hover me", {
          description: "Text of the trigger Button.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Tooltip>
          <TooltipTrigger aria-describedby="library-hint" render={<Button variant="outline" />}>
            {p.triggerLabel}
          </TooltipTrigger>
          <span id="library-hint" className="sr-only">
            {p.content}
          </span>
          <TooltipContent side={p.side} align={p.align} sideOffset={p.sideOffset}>
            {p.content}
          </TooltipContent>
        </Tooltip>
      ),
      code: (p) =>
        jsx("Tooltip", {}, [
          jsx(
            "TooltipTrigger",
            { "aria-describedby": "library-hint", render: expr(`<Button variant="outline" />`) },
            p.triggerLabel
          ),
          jsx("span", { id: "library-hint", className: "sr-only" }, p.content),
          jsx(
            "TooltipContent",
            {
              side: nd(p.side, "top"),
              align: nd(p.align, "center"),
              sideOffset: nd(p.sideOffset, 4),
            },
            p.content
          ),
        ]),
    }),
    defineScenario({
      id: "on-icon-button",
      name: "On icon button",
      description: "Names an icon-only button visually. The button keeps its own `aria-label`.",
      controls: [
        control.select("icon", "Icon", ["settings", "copy", "bold"] as const, "settings", {
          description: "Not a prop: which icon button to show. The label follows the icon.",
          propType: "—",
        }),
        control.select("variant", "Button variant", ["outline", "ghost", "secondary"] as const, "outline", {
          description: "Variant of the trigger Button.",
          propType: "—",
        }),
        side,
      ],
      render: (p) => {
        const { icon: Icon, label } = ICONS[p.icon]
        return (
          <Tooltip>
            <TooltipTrigger render={<Button variant={p.variant} size="icon" aria-label={label} />}>
              <Icon />
            </TooltipTrigger>
            <TooltipContent side={p.side}>{label}</TooltipContent>
          </Tooltip>
        )
      },
      code: (p) => {
        const { name, label } = ICONS[p.icon]
        return jsx("Tooltip", {}, [
          jsx(
            "TooltipTrigger",
            {
              render: expr(
                `<Button variant=${JSON.stringify(p.variant)} size="icon" aria-label=${JSON.stringify(label)} />`
              ),
            },
            `<${name} />`
          ),
          jsx("TooltipContent", { side: nd(p.side, "top") }, label),
        ])
      },
    }),
    defineScenario({
      id: "with-kbd",
      name: "With keyboard shortcut",
      description: "Shows the shortcut for an action next to its name using `Kbd`. `aria-keyshortcuts` gives screen readers the shortcut.",
      controls: [
        control.text("content", "Content", "Save", {
          description: "Action name, shown on the button and before the shortcut.",
          propType: "ReactNode",
        }),
        control.text("modifier", "Modifier", "⌘", {
          description: "Not a prop: first key in the `KbdGroup`. Leave empty for a single key.",
          propType: "—",
        }),
        control.text("shortcutKey", "Key", "S", {
          description: "Not a prop: the main key.",
          propType: "—",
        }),
        side,
      ],
      render: (p) => (
        <Tooltip>
          <TooltipTrigger aria-keyshortcuts={keyShortcuts(p)} render={<Button variant="outline" />}>
            <SaveIcon data-icon="inline-start" />
            {p.content}
          </TooltipTrigger>
          <TooltipContent side={p.side}>
            {p.content}
            {p.modifier ? (
              <KbdGroup>
                <Kbd>{p.modifier}</Kbd>
                <Kbd>{p.shortcutKey}</Kbd>
              </KbdGroup>
            ) : (
              <Kbd>{p.shortcutKey}</Kbd>
            )}
          </TooltipContent>
        </Tooltip>
      ),
      code: (p) =>
        jsx("Tooltip", {}, [
          jsx("TooltipTrigger", { "aria-keyshortcuts": keyShortcuts(p), render: expr(`<Button variant="outline" />`) }, [
            `<SaveIcon data-icon="inline-start" />`,
            p.content,
          ]),
          jsx("TooltipContent", { side: nd(p.side, "top") }, [
            p.content,
            p.modifier
              ? jsx("KbdGroup", {}, [`<Kbd>${p.modifier}</Kbd>`, `<Kbd>${p.shortcutKey}</Kbd>`])
              : `<Kbd>${p.shortcutKey}</Kbd>`,
          ]),
        ]),
    }),
    defineScenario({
      id: "delay",
      name: "Custom delay",
      description: "Per-trigger open and close delays, overriding the provider.",
      controls: [
        control.number("delay", "Delay", 600, {
          min: 0,
          max: 2000,
          step: 100,
          description:
            "Set on `TooltipTrigger`. Milliseconds to wait on hover before opening. Overrides the provider's `delay` (0 in this app); keyboard focus still opens immediately.",
        }),
        control.number("closeDelay", "Close delay", 0, {
          min: 0,
          max: 2000,
          step: 100,
          description: "Set on `TooltipTrigger`. Milliseconds to wait before closing after the pointer leaves.",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Set on `Tooltip`. Prevents the tooltip from opening without changing the trigger.",
        }),
      ],
      render: (p) => (
        <Tooltip key={`${p.delay}-${p.closeDelay}`} disabled={p.disabled}>
          <TooltipTrigger
            delay={p.delay}
            closeDelay={p.closeDelay}
            aria-describedby="delay-hint"
            render={<Button variant="outline" />}
          >
            Hover and wait
          </TooltipTrigger>
          <span id="delay-hint" className="sr-only">
            Opens after {p.delay}ms
          </span>
          <TooltipContent>Opens after {p.delay}ms</TooltipContent>
        </Tooltip>
      ),
      code: (p) =>
        jsx("Tooltip", { disabled: p.disabled }, [
          jsx(
            "TooltipTrigger",
            {
              delay: p.delay,
              closeDelay: nd(p.closeDelay, 0),
              "aria-describedby": "delay-hint",
              render: expr(`<Button variant="outline" />`),
            },
            "Hover and wait"
          ),
          jsx("span", { id: "delay-hint", className: "sr-only" }, `Opens after ${p.delay}ms`),
          `<TooltipContent>Opens after ${p.delay}ms</TooltipContent>`,
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Focusing the trigger with the keyboard opens the tooltip; moving focus away closes it." },
      { key: "Escape", action: "Closes the tooltip without moving focus." },
      { key: "Enter / Space", action: "Activates the trigger as normal and closes the tooltip (`closeOnClick` defaults to true)." },
    ],
    aria: [
      "Base UI (checked against 1.9) doesn't add `role=\"tooltip\"` or link the popup to the trigger with `aria-describedby`, and Lapis deliberately doesn't patch this in. Screen readers generally don't announce tooltip text, so tooltip content must be supplementary: a visual hint that repeats or adds to the trigger's own name, never the only source of information.",
      "Because of that, the trigger must carry its own accessible name: visible text, or `aria-label` on icon-only buttons (as in the On icon button scenario).",
      "If the tooltip says more than the trigger's name, repeat it in visually hidden text and point `aria-describedby` on the trigger at it (as in the first scenario), or show it inline. For a shortcut, set `aria-keyshortcuts` on the trigger.",
      "`Kbd` renders a `<kbd>` element; screen readers read the characters, so prefer spelled-out text (\"Ctrl\") over symbols when the shortcut is also announced elsewhere.",
    ],
    notes: [
      "WCAG 1.4.13 Content on Hover or Focus: the tooltip is dismissible (Escape), hoverable (the pointer can move onto it without closing it; don't set `disableHoverablePopup`) and persistent (it stays until hover/focus leaves or Escape is pressed).",
      "WCAG 2.1.1 Keyboard: only attach tooltips to focusable triggers. A tooltip on a plain `<span>` or a disabled button is unreachable by keyboard.",
      "Touch: Base UI tooltips open on hover and keyboard focus only; a tap activates the trigger without showing the tooltip. Whatever the tooltip says must also be in the trigger's `aria-label` or visible text, so touch and screen-reader users get it too.",
      "WCAG 1.4.3 Contrast: the tooltip uses `--foreground` on `--background` (inverted), which meets 4.5:1 in both themes.",
      "WCAG 2.5.3 Label in Name: keep an icon button's `aria-label` the same as its tooltip text so voice-control users can say what they see.",
      "Keep `delay` short (or 0) for toolbars where users scan many icons, and longer for standalone triggers so tooltips don't flash during normal pointer movement.",
    ],
  },
})
