import { ArchiveIcon, ClockIcon, FlagIcon } from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { ButtonGroup } from "@ctrl-k/lapis-react/components/button-group"

import { control, defineComponent, defineScenario, jsx, nd } from "../define"

const ACTIONS = [
  { label: "Archive", icon: ArchiveIcon, iconName: "ArchiveIcon" },
  { label: "Report", icon: FlagIcon, iconName: "FlagIcon" },
  { label: "Snooze", icon: ClockIcon, iconName: "ClockIcon" },
] as const

export const buttonGroupDoc = defineComponent({
  slug: "button-group",
  name: "Button Group",
  description: "Joins related buttons into a single segmented control.",
  category: "Actions",
  tags: ["segmented", "toolbar", "group", "split button", "actions"],
  importPath: "@ctrl-k/lapis-react/components/button-group",
  imports: ["ButtonGroup"],
  usage: [
    "Group a few related actions on the same object, such as Archive, Report and Snooze on a message.",
    "Give the group an `aria-label` that describes the set of actions.",
    "Nest ButtonGroups to put a gap between clusters; children of the outer group are spaced with `gap-2`.",
    "Use `ButtonGroupSeparator` between `secondary` or `default` buttons, which have no border to divide them.",
    "Use ToggleGroup instead when the buttons represent a selected state.",
  ],
  anatomy: [
    { name: "ButtonGroup", description: "`role=\"group\"` container that joins its children's borders and corners." },
    { name: "ButtonGroupSeparator", description: "Optional divider between buttons." },
    { name: "ButtonGroupText", description: "Optional non-interactive label segment." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Button Group",
      description: "Three outline buttons joined into one control.",
      controls: [
        control.select("orientation", "Orientation", ["horizontal", "vertical"] as const, "horizontal", {
          description: "Direction the buttons are joined in.",
        }),
        control.select("size", "Size", ["xs", "sm", "default", "lg"] as const, "default", {
          description: "Not a ButtonGroup prop: the `size` set on each Button.",
          propType: "—",
        }),
        control.boolean("icons", "Show icons", false, {
          description: "Adds a leading icon to each button.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <ButtonGroup orientation={p.orientation} aria-label="Message actions">
          {ACTIONS.map(({ label, icon: Icon }) => (
            <Button key={label} variant="outline" size={p.size}>
              {p.icons && <Icon data-icon="inline-start" />}
              {label}
            </Button>
          ))}
        </ButtonGroup>
      ),
      code: (p) =>
        jsx(
          "ButtonGroup",
          { orientation: nd(p.orientation, "horizontal"), "aria-label": "Message actions" },
          ACTIONS.map((a) =>
            jsx(
              "Button",
              { variant: "outline", size: nd(p.size, "default") },
              p.icons ? [`<${a.iconName} data-icon="inline-start" />`, a.label] : a.label
            )
          )
        ),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab / Shift+Tab", action: "Moves focus between the buttons. Each button is its own tab stop." },
      { key: "Enter / Space", action: "Activates the focused button." },
    ],
    aria: [
      "The container has `role=\"group\"`. Name it with `aria-label` or `aria-labelledby`.",
      "`data-orientation` is set for styling only; no `aria-orientation` is added because the group isn't a composite widget.",
      "`ButtonGroupSeparator` is a decorative Separator.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships: the labelled group tells screen reader users the buttons belong together.",
      "WCAG 2.4.7 Focus Visible: the focused button is raised above its neighbours (`z-10`) so its focus ring isn't clipped by the joined borders.",
      "WCAG 2.5.8 Target Size: joined buttons have no gap between them. Use `default` size or larger on touch layouts.",
      "Icon-only buttons in a group still each need an `aria-label`.",
    ],
  },
})
