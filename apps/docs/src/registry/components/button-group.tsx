import { useState } from "react"
import {
  ArchiveIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  FlagIcon,
  MinusIcon,
  PlusIcon,
  Redo2Icon,
  Undo2Icon,
} from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  ButtonGroup,
  ButtonGroupSeparator,
  ButtonGroupText,
} from "@ctrl-k/lapis-react/components/button-group"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@ctrl-k/lapis-react/components/dropdown-menu"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const ACTIONS = [
  { label: "Archive", icon: ArchiveIcon, iconName: "ArchiveIcon" },
  { label: "Report", icon: FlagIcon, iconName: "FlagIcon" },
  { label: "Snooze", icon: ClockIcon, iconName: "ClockIcon" },
] as const

const ICON_SIZES = ["icon-sm", "icon", "icon-lg"] as const
type IconSize = (typeof ICON_SIZES)[number]

function ZoomDemo(p: { size: IconSize; variant: "outline" | "secondary" }) {
  const [zoom, setZoom] = useState(100)
  const separator = p.variant !== "outline"
  return (
    <ButtonGroup aria-label="Zoom">
      <Button
        variant={p.variant}
        size={p.size}
        aria-label="Zoom out"
        disabled={zoom <= 50}
        onClick={() => setZoom((z) => z - 25)}
      >
        <MinusIcon />
      </Button>
      {separator && <ButtonGroupSeparator />}
      <ButtonGroupText aria-live="polite" className="min-w-16 justify-center tabular-nums">
        {zoom}%
      </ButtonGroupText>
      {separator && <ButtonGroupSeparator />}
      <Button
        variant={p.variant}
        size={p.size}
        aria-label="Zoom in"
        disabled={zoom >= 200}
        onClick={() => setZoom((z) => z + 25)}
      >
        <PlusIcon />
      </Button>
    </ButtonGroup>
  )
}

const SPLIT_OPTIONS = ["Create a merge commit", "Squash and merge", "Rebase and merge"] as const

function SplitButtonDemo(p: { variant: "default" | "outline" | "secondary"; label: string }) {
  return (
    <ButtonGroup aria-label="Merge pull request">
      <Button variant={p.variant}>{p.label}</Button>
      {p.variant !== "outline" && <ButtonGroupSeparator />}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant={p.variant} size="icon" aria-label="More merge options" />}>
          <ChevronDownIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuGroup>
            {SPLIT_OPTIONS.map((o) => (
              <DropdownMenuItem key={o}>{o}</DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>
  )
}

function NestedDemo(p: { size: "sm" | "default" | "lg" }) {
  const iconSize = p.size === "default" ? "icon" : (`icon-${p.size}` as const)
  return (
    <ButtonGroup aria-label="Editor toolbar">
      <ButtonGroup aria-label="History">
        <Button variant="outline" size={iconSize} aria-label="Undo">
          <Undo2Icon />
        </Button>
        <Button variant="outline" size={iconSize} aria-label="Redo">
          <Redo2Icon />
        </Button>
      </ButtonGroup>
      <ButtonGroup aria-label="Pages">
        <Button variant="outline" size={iconSize} aria-label="Previous page">
          <ChevronLeftIcon />
        </Button>
        <ButtonGroupText>Page 2 of 8</ButtonGroupText>
        <Button variant="outline" size={iconSize} aria-label="Next page">
          <ChevronRightIcon />
        </Button>
      </ButtonGroup>
    </ButtonGroup>
  )
}

export const buttonGroupDoc = defineComponent({
  slug: "button-group",
  name: "Button Group",
  description: "Joins related buttons into a single segmented control.",
  category: "Actions",
  tags: ["segmented", "toolbar", "group", "split button", "actions"],
  importPath: "@ctrl-k/lapis-react/components/button-group",
  imports: ["ButtonGroup", "ButtonGroupSeparator", "ButtonGroupText"],
  usage: [
    "Group a few related actions on the same object, such as Archive, Report and Snooze on a message.",
    "Give the group an `aria-label` that describes the set of actions.",
    "Nest ButtonGroups to put a gap between clusters; children of the outer group are spaced with `gap-2`.",
    "Use `ButtonGroupSeparator` between `secondary` or `default` buttons, which have no border to divide them.",
    "Use ToggleGroup instead when the buttons represent a selected state.",
    "For a split button, put the main action and a `DropdownMenuTrigger render={<Button size=\"icon\" aria-label=\"…\" />}` in the same group.",
    "`ButtonGroupText` shows a non-interactive value or caption, such as a zoom level or page count, between buttons.",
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
    defineScenario({
      id: "icon-buttons",
      name: "Icon buttons",
      description: "Icon-only zoom buttons around a ButtonGroupText value.",
      controls: [
        control.select("size", "Size", ICON_SIZES, "icon", {
          description: "Not a ButtonGroup prop: the icon `size` set on each Button.",
          propType: "—",
        }),
        control.select("variant", "Variant", ["outline", "secondary"] as const, "outline", {
          description: "Not a ButtonGroup prop: the Button `variant`. Borderless variants get a ButtonGroupSeparator.",
          propType: "—",
        }),
      ],
      render: (p) => <ZoomDemo key={p.size + p.variant} {...p} />,
      code: (p) => {
        const sep = p.variant !== "outline" ? "<ButtonGroupSeparator />" : null
        const btn = (label: string, icon: string, disabled: string, handler: string) =>
          jsx(
            "Button",
            { variant: p.variant, size: p.size, "aria-label": label, disabled: expr(disabled), onClick: expr(handler) },
            `<${icon} />`
          )
        return [
          "const [zoom, setZoom] = useState(100)",
          "",
          jsx("ButtonGroup", { "aria-label": "Zoom" }, [
            btn("Zoom out", "MinusIcon", "zoom <= 50", "() => setZoom((z) => z - 25)"),
            sep,
            jsx("ButtonGroupText", { "aria-live": "polite" }, "{zoom}%"),
            sep,
            btn("Zoom in", "PlusIcon", "zoom >= 200", "() => setZoom((z) => z + 25)"),
          ]),
        ].join("\n")
      },
    }),
    defineScenario({
      id: "split-button",
      name: "Split button",
      description: "A main action joined to a dropdown menu of alternatives.",
      controls: [
        control.select("variant", "Variant", ["default", "outline", "secondary"] as const, "outline", {
          description: "Not a ButtonGroup prop: the `variant` of both Buttons. Borderless variants get a ButtonGroupSeparator.",
          propType: "—",
        }),
        control.text("label", "Label", "Merge pull request", {
          description: "Text of the main Button.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => <SplitButtonDemo {...p} />,
      code: (p) => {
        const variant = nd<string>(p.variant, "default")
        const v = variant ? ` variant=${JSON.stringify(variant)}` : ""
        return jsx("ButtonGroup", { "aria-label": "Merge pull request" }, [
          jsx("Button", { variant }, p.label),
          p.variant !== "outline" ? "<ButtonGroupSeparator />" : null,
          jsx("DropdownMenu", {}, [
            jsx(
              "DropdownMenuTrigger",
              { render: expr(`<Button${v} size="icon" aria-label="More merge options" />`) },
              "<ChevronDownIcon />"
            ),
            jsx(
              "DropdownMenuContent",
              { align: "end" },
              jsx("DropdownMenuGroup", {}, SPLIT_OPTIONS.map((o) => jsx("DropdownMenuItem", {}, o)))
            ),
          ]),
        ])
      },
    }),
    defineScenario({
      id: "nested",
      name: "Nested groups",
      description: "Two groups inside a toolbar group, spaced apart with `gap-2`.",
      controls: [
        control.select("size", "Size", ["sm", "default", "lg"] as const, "default", {
          description: "Not a ButtonGroup prop: picks the matching `icon-*` size on each Button.",
          propType: "—",
        }),
      ],
      render: (p) => <NestedDemo {...p} />,
      code: (p) => {
        const size = p.size === "default" ? "icon" : `icon-${p.size}`
        const icon = (label: string, name: string) =>
          jsx("Button", { variant: "outline", size, "aria-label": label }, `<${name} />`)
        return jsx("ButtonGroup", { "aria-label": "Editor toolbar" }, [
          jsx("ButtonGroup", { "aria-label": "History" }, [icon("Undo", "Undo2Icon"), icon("Redo", "Redo2Icon")]),
          jsx("ButtonGroup", { "aria-label": "Pages" }, [
            icon("Previous page", "ChevronLeftIcon"),
            jsx("ButtonGroupText", {}, "Page 2 of 8"),
            icon("Next page", "ChevronRightIcon"),
          ]),
        ])
      },
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab / Shift+Tab", action: "Moves focus between the buttons. Each button is its own tab stop." },
      { key: "Enter / Space", action: "Activates the focused button." },
      { key: "Arrow Down / Enter (menu trigger)", action: "Opens the split button's menu and focuses the first item." },
    ],
    aria: [
      "The container has `role=\"group\"`. Name it with `aria-label` or `aria-labelledby`.",
      "`data-orientation` is set for styling only; no `aria-orientation` is added because the group isn't a composite widget.",
      "`ButtonGroupSeparator` is a decorative Separator.",
      "`ButtonGroupText` is a plain `<div>`. If its value changes in response to the neighbouring buttons (e.g. zoom level), add `aria-live=\"polite\"` so the change is announced.",
      "A split button's menu trigger is a Base UI Menu.Trigger: it gets `aria-haspopup=\"menu\"` and `aria-expanded`, and needs its own `aria-label`.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships: the labelled group tells screen reader users the buttons belong together.",
      "WCAG 2.4.7 Focus Visible: the focused button is raised above its neighbours (`z-10`) so its focus ring isn't clipped by the joined borders.",
      "WCAG 2.5.8 Target Size: joined buttons have no gap between them. Use `default` size or larger on touch layouts.",
      "Icon-only buttons in a group still each need an `aria-label`.",
    ],
  },
})
