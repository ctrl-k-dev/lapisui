import { BellIcon, KeyRoundIcon, UserIcon } from "lucide-react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@ctrl-k/lapis-react/components/tabs"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const VARIANTS = ["default", "line"] as const

const TABS = [
  {
    value: "account",
    label: "Account",
    icon: UserIcon,
    iconName: "UserIcon",
    body: "Update your name, email address and profile picture.",
  },
  {
    value: "password",
    label: "Password",
    icon: KeyRoundIcon,
    iconName: "KeyRoundIcon",
    body: "Change your password. You will be signed out on other devices.",
  },
  {
    value: "notifications",
    label: "Notifications",
    icon: BellIcon,
    iconName: "BellIcon",
    body: "Choose which emails and push notifications you receive.",
  },
] as const

type TabValue = (typeof TABS)[number]["value"]
const TAB_VALUES = TABS.map((tab) => tab.value) as unknown as readonly TabValue[]

const variant = control.select("variant", "Variant", VARIANTS, "default", {
  description: "Set on `TabsList`. `default` is a segmented pill; `line` underlines the active tab.",
})
const defaultValue = control.select("defaultValue", "Default value", TAB_VALUES, "account", {
  description: "Value of the tab selected on first render (uncontrolled).",
  propType: "any",
})

export const tabsDoc = defineComponent({
  slug: "tabs",
  name: "Tabs",
  description: "Switches between related panels of content in the same place, one panel at a time.",
  category: "Navigation",
  tags: ["tab", "tablist", "segmented", "panels", "sections", "switcher"],
  importPath: "@ctrl-k/lapis",
  subpath: "tabs",
  imports: ["Tabs", "TabsList", "TabsTrigger", "TabsContent"],
  usage: [
    "Use tabs to switch between peer views of the same object (e.g. Account / Password). Don't use them for sequential steps or to navigate between pages.",
    "Every `TabsTrigger` lives inside a `TabsList` and has a `value` matching exactly one `TabsContent`.",
    "Keep labels short (one or two words) and use 2–6 tabs. When there are more, or labels get long, use a Select or a sidebar instead.",
    "Use `variant=\"line\"` on `TabsList` inside cards or page headers where a filled pill would be too heavy.",
    "Use `orientation=\"vertical\"` on `Tabs` for settings layouts with many sections; arrow keys then switch to Up/Down.",
    "Icons in a trigger take `data-icon=\"inline-start\"` and no size classes. Icon-only triggers need an `aria-label`, which they also show in a tooltip on hover and keyboard focus.",
  ],
  anatomy: [
    { name: "Tabs", description: "Root. Holds the selected value and `orientation`." },
    { name: "TabsList", description: "Container for the triggers (`role=\"tablist\"`). Takes `variant` and `activateOnFocus`." },
    { name: "TabsTrigger", description: "A `<button>` (`role=\"tab\"`) that selects its panel. Set `disabled` to skip it." },
    { name: "TabsContent", description: "The panel (`role=\"tabpanel\"`) shown when its `value` is selected." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Tabs",
      description: "Horizontal tabs with three panels.",
      controls: [
        variant,
        defaultValue,
        control.boolean("disabledTab", "Disable last tab", false, {
          description: "Sets `disabled` on the Notifications trigger. Disabled tabs are skipped by arrow keys.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Tabs key={p.defaultValue} defaultValue={p.defaultValue} className="w-full max-w-sm">
          <TabsList variant={p.variant}>
            {TABS.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                disabled={p.disabledTab && tab.value === "notifications"}
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {TABS.map((tab) => (
            <TabsContent key={tab.value} value={tab.value}>
              <p className="text-muted-foreground">{tab.body}</p>
            </TabsContent>
          ))}
        </Tabs>
      ),
      code: (p) =>
        jsx("Tabs", { defaultValue: p.defaultValue, className: "w-full max-w-sm" }, [
          jsx(
            "TabsList",
            { variant: nd(p.variant, "default") },
            TABS.map((tab) =>
              jsx(
                "TabsTrigger",
                { value: tab.value, disabled: p.disabledTab && tab.value === "notifications" },
                tab.label
              )
            )
          ),
          ...TABS.map((tab) =>
            jsx("TabsContent", { value: tab.value }, jsx("p", { className: "text-muted-foreground" }, tab.body))
          ),
        ]),
    }),
    defineScenario({
      id: "with-icons",
      name: "With icons",
      description: "Triggers with a leading icon, or icon-only triggers with an accessible name.",
      controls: [
        variant,
        control.boolean("iconOnly", "Icon only", false, {
          description: "Hides the text label and moves it to `aria-label` on each trigger.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Tabs defaultValue="account" className="w-full max-w-sm">
          <TabsList variant={p.variant}>
            {TABS.map((tab) => {
              const Icon = tab.icon
              return (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  aria-label={p.iconOnly ? tab.label : undefined}
                >
                  <Icon data-icon={p.iconOnly ? undefined : "inline-start"} />
                  {!p.iconOnly && tab.label}
                </TabsTrigger>
              )
            })}
          </TabsList>
          {TABS.map((tab) => (
            <TabsContent key={tab.value} value={tab.value}>
              <p className="text-muted-foreground">{tab.body}</p>
            </TabsContent>
          ))}
        </Tabs>
      ),
      code: (p) =>
        jsx("Tabs", { defaultValue: "account", className: "w-full max-w-sm" }, [
          jsx(
            "TabsList",
            { variant: nd(p.variant, "default") },
            TABS.map((tab) =>
              p.iconOnly
                ? jsx("TabsTrigger", { value: tab.value, "aria-label": tab.label }, `<${tab.iconName} />`)
                : jsx("TabsTrigger", { value: tab.value }, [
                    `<${tab.iconName} data-icon="inline-start" />`,
                    tab.label,
                  ])
            )
          ),
          ...TABS.map((tab) =>
            jsx("TabsContent", { value: tab.value }, jsx("p", { className: "text-muted-foreground" }, tab.body))
          ),
        ]),
    }),
    defineScenario({
      id: "vertical",
      name: "Vertical",
      description: "Tabs stacked beside their panels, common in settings pages.",
      controls: [
        variant,
        defaultValue,
        control.boolean("activateOnFocus", "Activate on focus", false, {
          description:
            "Set on `TabsList`. When true, arrow keys select tabs as they move focus; when false, users press Enter or Space to select.",
        }),
        control.boolean("loopFocus", "Loop focus", true, {
          description: "Set on `TabsList`. Arrow keys wrap from the last tab to the first and back.",
        }),
      ],
      render: (p) => (
        <Tabs
          key={p.defaultValue}
          defaultValue={p.defaultValue}
          orientation="vertical"
          className="w-full max-w-md"
        >
          <TabsList
            variant={p.variant}
            activateOnFocus={p.activateOnFocus}
            loopFocus={p.loopFocus}
          >
            {TABS.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {TABS.map((tab) => (
            <TabsContent key={tab.value} value={tab.value}>
              <p className="text-muted-foreground">{tab.body}</p>
            </TabsContent>
          ))}
        </Tabs>
      ),
      code: (p) =>
        jsx(
          "Tabs",
          { defaultValue: p.defaultValue, orientation: "vertical", className: "w-full max-w-md" },
          [
            jsx(
              "TabsList",
              {
                variant: nd(p.variant, "default"),
                activateOnFocus: p.activateOnFocus,
                loopFocus: p.loopFocus ? undefined : expr("false"),
              },
              TABS.map((tab) => jsx("TabsTrigger", { value: tab.value }, tab.label))
            ),
            ...TABS.map((tab) =>
              jsx("TabsContent", { value: tab.value }, jsx("p", { className: "text-muted-foreground" }, tab.body))
            ),
          ]
        ),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus into the tab list (onto the selected tab), then out to the active panel." },
      { key: "ArrowRight / ArrowLeft", action: "Horizontal tabs: moves focus to the next or previous tab, skipping disabled tabs and wrapping by default." },
      { key: "ArrowDown / ArrowUp", action: "Vertical tabs: moves focus to the next or previous tab." },
      { key: "Home / End", action: "Moves focus to the first or last tab." },
      { key: "Enter / Space", action: "Selects the focused tab. Not needed when `activateOnFocus` is true (the default is false)." },
    ],
    aria: [
      "`TabsList` renders `role=\"tablist\"` and adds `aria-orientation=\"vertical\"` when the root is vertical.",
      "Each `TabsTrigger` is a `<button>` with `role=\"tab\"`, `aria-selected` and `aria-controls` pointing at its panel. Only the selected tab is in the tab order (roving tabindex).",
      "Each `TabsContent` has `role=\"tabpanel\"` and `aria-labelledby` pointing at its tab. The visible panel has `tabIndex=0`, so keyboard users can reach panels without focusable content.",
      "Inactive panels get the `hidden` attribute (and unmount unless `keepMounted` is set), so screen readers only read the active panel.",
    ],
    notes: [
      "WCAG 2.1.1 Keyboard: the tab list is a single Tab stop. Arrow keys move between tabs, which saves keyboard users from tabbing through every trigger.",
      "WCAG 3.2.1 On Focus: `activateOnFocus` is off by default, so moving focus never swaps content by itself. Turn it on only when panels render instantly (no data fetching).",
      "WCAG 2.4.7 Focus Visible: the active panel is a Tab stop and shows a focus ring. Leave about 3px around it, or an `overflow-hidden` parent clips the ring.",
      "WCAG 1.4.11 Non-text Contrast: in the `line` variant the active tab is shown by a 2px bar in `--foreground` as well as text colour, so selection is not conveyed by colour alone.",
      "WCAG 4.1.2 Name, Role, Value: icon-only triggers must have an `aria-label`; the icon itself is decorative.",
      "WCAG 1.4.10 Reflow: below the `sm` breakpoint (640px) a horizontal list that doesn't fit wraps its tabs onto more rows, so none are cut off at 320px or 400% zoom. To scroll one row instead, add `max-sm:flex-nowrap` and put the list in an `overflow-x-auto` container.",
      "WCAG 2.4.6 Headings and Labels: panels without a heading can feel orphaned to screen-reader users. Start panels with a heading when they hold substantial content.",
      "Don't use tabs for page navigation. Links between routes should be a nav landmark with `aria-current=\"page\"`, not `role=\"tab\"`.",
    ],
  },
})
