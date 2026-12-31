import {
  ArrowRightIcon,
  MailIcon,
  PlusIcon,
  SettingsIcon,
  Trash2Icon,
} from "lucide-react"

import { Button, buttonVariants } from "@ctrl-k/lapis-react/components/button"
import { Spinner } from "@ctrl-k/lapis-react/components/spinner"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const VARIANTS = [
  "default",
  "secondary",
  "outline",
  "ghost",
  "destructive",
  "link",
] as const
const SIZES = ["xs", "sm", "default", "lg"] as const
const ICON_SIZES = ["icon-xs", "icon-sm", "icon", "icon-lg"] as const

const variant = control.select("variant", "Variant", VARIANTS, "default", {
  description: "Visual emphasis of the button.",
})
const size = control.select("size", "Size", SIZES, "default", {
  description: "Height and padding. Icon-only buttons use the `icon-*` sizes.",
  propType: `"xs" | "sm" | "default" | "lg" | "icon-xs" | "icon-sm" | "icon" | "icon-lg"`,
})
const disabled = control.boolean("disabled", "Disabled", false, {
  description:
    "Prevents interaction. The button stays focusable only if `focusableWhenDisabled` is set.",
})
const children = control.text("children", "Label", "Button", {
  description: "Button content: text and optional icons.",
  propType: "ReactNode",
})

export const buttonDoc = defineComponent({
  slug: "button",
  name: "Button",
  description: "Triggers an action or event, such as submitting a form or opening a dialog.",
  category: "Actions",
  tags: ["action", "cta", "submit", "click", "icon button", "link"],
  importPath: "@ctrl-k/lapis",
  subpath: "button",
  imports: ["Button", "buttonVariants"],
  usage: [
    "Use one `default` (primary) button per view for the main action; use `outline`, `secondary` or `ghost` for supporting actions.",
    "Use `destructive` for actions that delete or irreversibly change data, and pair it with an AlertDialog confirmation.",
    "Navigations should be links. Style a real `<a>` (or router `Link`) with `buttonVariants()` rather than rendering `Button` as an anchor: `render={<a />}` with `nativeButton={false}` adds `role=\"button\"`, which hides the link from link lists and changes what screen readers announce.",
    "There is no `loading` prop: compose a `Spinner` with `data-icon=\"inline-start\"` and set `disabled` while pending.",
    "Icon-only buttons (the `icon-*` sizes) show their name in a tooltip on hover and keyboard focus. It is their `aria-label` or visually hidden text, or `title` if you set one. Wrap the button in a Tooltip only to show something else, such as a keyboard shortcut.",
    "Icons inside a button take `data-icon=\"inline-start\"` or `\"inline-end\"`; the button sizes them, so don't add size classes.",
  ],
  anatomy: [
    { name: "Button", description: "Root element. Renders a native `<button>` by default." },
    { name: "Icon (optional)", description: "Any lucide icon with `data-icon` to set its position." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Button",
      description: "A text button in any variant and size.",
      controls: [variant, size, disabled, children],
      render: (p) => (
        <Button variant={p.variant} size={p.size} disabled={p.disabled}>
          {p.children}
        </Button>
      ),
      code: (p) =>
        jsx(
          "Button",
          { variant: nd(p.variant, "default"), size: nd(p.size, "default"), disabled: p.disabled },
          p.children
        ),
    }),
    defineScenario({
      id: "icon-button",
      name: "Icon button",
      description: "A square button with only an icon. It always needs an `aria-label`, which it also shows in a tooltip.",
      controls: [
        control.select("variant", "Variant", VARIANTS, "outline", {
          description: "Visual emphasis of the button.",
        }),
        control.select("size", "Size", ICON_SIZES, "icon", {
          description: "Square sizes for icon-only buttons.",
        }),
        control.text("ariaLabel", "aria-label", "Settings", {
          description: "Accessible name, also shown in the tooltip. Required because there is no visible text.",
          propType: "string",
        }),
        disabled,
      ],
      render: (p) => (
        <Button variant={p.variant} size={p.size} disabled={p.disabled} aria-label={p.ariaLabel}>
          <SettingsIcon />
        </Button>
      ),
      code: (p) =>
        jsx(
          "Button",
          {
            variant: nd(p.variant, "default"),
            size: p.size,
            "aria-label": p.ariaLabel,
            disabled: p.disabled,
          },
          "<SettingsIcon />"
        ),
    }),
    defineScenario({
      id: "text-button",
      name: "Text button",
      description: "Low-emphasis `ghost` and `link` buttons for tertiary actions.",
      controls: [
        control.select("variant", "Variant", ["link", "ghost"] as const, "link", {
          description: "`link` looks like inline text; `ghost` has a hover background.",
        }),
        size,
        disabled,
        control.text("children", "Label", "Learn more", { propType: "ReactNode" }),
      ],
      render: (p) => (
        <Button variant={p.variant} size={p.size} disabled={p.disabled}>
          {p.children}
        </Button>
      ),
      code: (p) =>
        jsx(
          "Button",
          { variant: p.variant, size: nd(p.size, "default"), disabled: p.disabled },
          p.children
        ),
    }),
    defineScenario({
      id: "loading",
      name: "Loading",
      description: "Pending state composed from Spinner and `disabled`.",
      controls: [
        control.boolean("loading", "Loading", true, {
          description: "Not a Button prop: shows the Spinner and disables the button.",
          propType: "—",
        }),
        variant,
        size,
        control.text("children", "Label", "Saving…", { propType: "ReactNode" }),
      ],
      render: (p) => (
        <Button variant={p.variant} size={p.size} disabled={p.loading}>
          {p.loading && <Spinner data-icon="inline-start" />}
          {p.children}
        </Button>
      ),
      code: (p) =>
        jsx(
          "Button",
          { variant: nd(p.variant, "default"), size: nd(p.size, "default"), disabled: p.loading },
          [p.loading ? `<Spinner data-icon="inline-start" />` : null, p.children]
        ),
    }),
    defineScenario({
      id: "with-icon",
      name: "With icon",
      description: "Leading or trailing icon positioned with `data-icon`.",
      controls: [
        control.select("iconPosition", "Icon position", ["inline-start", "inline-end"] as const, "inline-start", {
          description: "Value of the icon's `data-icon` attribute.",
          propType: `"inline-start" | "inline-end"`,
        }),
        variant,
        size,
        disabled,
        control.text("children", "Label", "Send email", { propType: "ReactNode" }),
      ],
      render: (p) => {
        const Icon = p.iconPosition === "inline-start" ? MailIcon : ArrowRightIcon
        return (
          <Button variant={p.variant} size={p.size} disabled={p.disabled}>
            {p.iconPosition === "inline-start" && <Icon data-icon="inline-start" />}
            {p.children}
            {p.iconPosition === "inline-end" && <Icon data-icon="inline-end" />}
          </Button>
        )
      },
      code: (p) =>
        jsx(
          "Button",
          { variant: nd(p.variant, "default"), size: nd(p.size, "default"), disabled: p.disabled },
          p.iconPosition === "inline-start"
            ? [`<MailIcon data-icon="inline-start" />`, p.children]
            : [p.children, `<ArrowRightIcon data-icon="inline-end" />`]
        ),
    }),
    defineScenario({
      id: "destructive",
      name: "Destructive",
      description: "For deleting or irreversibly changing data.",
      controls: [
        size,
        disabled,
        control.boolean("icon", "Show icon", true, {
          description: "Adds a leading trash icon.",
          propType: "—",
        }),
        control.text("children", "Label", "Delete project", { propType: "ReactNode" }),
      ],
      render: (p) => (
        <Button variant="destructive" size={p.size} disabled={p.disabled}>
          {p.icon && <Trash2Icon data-icon="inline-start" />}
          {p.children}
        </Button>
      ),
      code: (p) =>
        jsx(
          "Button",
          { variant: "destructive", size: nd(p.size, "default"), disabled: p.disabled },
          [p.icon ? `<Trash2Icon data-icon="inline-start" />` : null, p.children]
        ),
    }),
    defineScenario({
      id: "as-link",
      name: "As link",
      description: "A real anchor styled with `buttonVariants` for navigation.",
      controls: [variant, control.text("href", "href", "#", { propType: "string" })],
      render: (p) => (
        <a href={p.href} className={buttonVariants({ variant: p.variant })}>
          <PlusIcon data-icon="inline-start" />
          New project
        </a>
      ),
      code: (p) =>
        jsx(
          "a",
          {
            href: p.href,
            className: expr(
              p.variant === "default"
                ? "buttonVariants()"
                : `buttonVariants({ variant: ${JSON.stringify(p.variant)} })`
            ),
          },
          [`<PlusIcon data-icon="inline-start" />`, "New project"]
        ),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Enter", action: "Activates the button." },
      { key: "Space", action: "Activates the button (on key up)." },
      { key: "Tab", action: "Moves focus to the next focusable element." },
    ],
    aria: [
      "Renders a native `<button>`, so the `button` role, focusability and keyboard activation come for free.",
      "Icon-only buttons must have an `aria-label` (or visually hidden text); the icon is decorative.",
      "`title` on an icon-only button is shown in the Lapis tooltip instead of the browser's. Screen readers get it as the name if there is no other, and otherwise as the description.",
      "Links styled with `buttonVariants()` keep native link semantics: the `link` role, Enter activates them and Space does not.",
      "Spinner exposes `role=\"status\"` with `aria-label=\"Loading\"`, so screen readers announce the pending state.",
    ],
    notes: [
      "WCAG 2.5.8 Target Size (Minimum): the `xs`/`icon-xs` sizes (24px) on fine pointers meet the 24×24 minimum only with spacing around them; prefer `default` or larger on touch layouts.",
      "WCAG 1.4.3 Contrast: all variants use semantic tokens checked for 4.5:1 text contrast on their background.",
      "WCAG 2.5.5 Target Size (Enhanced): on coarse pointers (`@media (pointer: coarse)`), icon sizes (`icon-xs` to `icon-lg`) get a 44×44px minimum via a `[data-size^=\"icon\"]` rule in `globals.css` (also when the Button is a trigger's `render`). Text buttons keep their height so button groups and toolbars don't reflow; buttons inside an `InputGroup` or a combobox chip are exempt.",
      "WCAG 2.4.7 / 2.4.11 Focus Visible: a 3px ring in `--ring` at 75% opacity appears on keyboard focus only (`:focus-visible`), at least 3:1 against `--background` and `--muted` in both themes. The destructive variant switches to a solid `--destructive` border.",
      "WCAG 1.4.13 Content on Hover or Focus: Escape closes an icon button's tooltip, the pointer can move onto it, and it stays until hover or focus leaves. It doesn't open on touch.",
      "Disabled buttons are removed from the tab order and show no tooltip. If users need to discover why an action is unavailable, keep it enabled and explain on submit instead.",
      "Don't change the label on press (e.g. Save → Saved) without also announcing it via a live region or toast.",
    ],
  },
})
