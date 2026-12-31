import { ThemeSwitch } from "@ctrl-k/lapis-react/components/theme-switch"

import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const LABELS = { light: "Light", dark: "Dark", system: "System" }
const LABELS_CODE = expr(`{ light: "Light", dark: "Dark", system: "System" }`)

export const themeSwitchDoc = defineComponent({
  slug: "theme-switch",
  name: "Theme Switch",
  description: "A light / dark / system segmented control for the app's ThemeProvider.",
  category: "Actions",
  tags: ["dark mode", "theme", "color scheme", "light", "system", "appearance", "toggle"],
  importPath: "@ctrl-k/lapis",
  subpath: "theme-switch",
  imports: ["ThemeSwitch"],
  usage: [
    "Needs a `ThemeProvider` above it. Set up the provider and the pre-paint script first: see the Theming guide, \"Dark mode\".",
    "Pass translated text only: `label` names the group, `labels` names each option. Variant and size are built in, so there are no string styling props for a lint rule such as lingui's `no-unlocalized-strings` to flag.",
    "Icons only by default, with each label as the option's accessible name. Set `showLabels` to show the text too.",
    "Nothing is pressed until hydration ends: the server can't know the stored choice. With client-only rendering the choice shows on the first render.",
    "Clicking the pressed option keeps it pressed; there is always a choice.",
    "For a menu instead of a segmented control, build it from `useTheme()`: `theme` for the checked item, `setTheme` on select.",
  ],
  anatomy: [
    { name: "ThemeSwitch", description: "A `ToggleGroup` (outline, sm, joined) with Sun, Moon and Monitor items bound to `useTheme()`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Theme Switch",
      description: "Icon-only. Each option shows its label in a tooltip.",
      controls: [
        control.boolean("showLabels", "Show labels", false, {
          description: "Shows each option's label next to its icon.",
        }),
      ],
      render: (p) => <ThemeSwitch label="Theme" labels={LABELS} showLabels={p.showLabels} />,
      code: (p) => jsx("ThemeSwitch", { label: "Theme", labels: LABELS_CODE, showLabels: p.showLabels }),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus into the group (to the pressed or first option) and then out of it." },
      { key: "Arrow Right / Arrow Left", action: "Moves focus between options." },
      { key: "Space / Enter", action: "Selects the focused option." },
    ],
    aria: [
      "The root is `role=\"group\"` named by `label`.",
      "Each option is a native `<button>` with `aria-pressed` and, when icon-only, `aria-label` from `labels`. Icons are `aria-hidden`.",
    ],
    notes: [
      "WCAG 4.1.2 Name, Role, Value: every option has a name in either mode.",
      "WCAG 1.4.11 Non-text Contrast: the pressed option has a 1px `foreground` outline (3:1 or more) on top of its fill.",
      "WCAG 2.5.8 Target Size: options are 32px; on coarse pointers keep enough space around the group.",
    ],
  },
})
