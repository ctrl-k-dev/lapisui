import { BellIcon, LockIcon, PaletteIcon, UserIcon } from "lucide-react"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@ctrl-k/lapis-react/components/accordion"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const ITEMS = [
  {
    value: "shipping",
    title: "How long does shipping take?",
    body: "Orders ship within 2 business days. Delivery usually takes 3 to 5 days.",
  },
  {
    value: "returns",
    title: "What is your return policy?",
    body: "Return any unused item within 30 days for a full refund.",
  },
  {
    value: "support",
    title: "How do I contact support?",
    body: "Email support@example.com and we reply within one business day.",
  },
] as const

const SETTINGS = [
  {
    value: "profile",
    title: "Profile",
    icon: UserIcon,
    iconName: "UserIcon",
    body: "Your name, photo and bio are visible to everyone in the workspace.",
  },
  {
    value: "notifications",
    title: "Notifications",
    icon: BellIcon,
    iconName: "BellIcon",
    body: "Choose which events send an email and which only appear in the inbox.",
  },
  {
    value: "appearance",
    title: "Appearance",
    icon: PaletteIcon,
    iconName: "PaletteIcon",
    body: "Switch between light and dark themes, or follow your system setting.",
  },
  {
    value: "security",
    title: "Security",
    icon: LockIcon,
    iconName: "LockIcon",
    body: "Two-factor authentication is on. Review active sessions and recovery codes.",
  },
] as const

const PLAN = [
  { value: "starter", title: "Starter plan", body: "Up to 3 projects and 1 GB of storage." },
  { value: "team", title: "Team plan (upgrade to unlock)", body: "Unlimited projects, roles and audit logs." },
  { value: "billing", title: "Billing history", body: "Invoices are emailed on the first day of each month." },
] as const

export const accordionDoc = defineComponent({
  slug: "accordion",
  name: "Accordion",
  description: "A vertically stacked set of headings that each reveal a section of content.",
  category: "Layout",
  tags: ["disclosure", "expand", "collapse", "faq", "sections", "panel"],
  importPath: "@ctrl-k/lapis",
  subpath: "accordion",
  imports: ["Accordion", "AccordionItem", "AccordionTrigger", "AccordionContent"],
  usage: [
    "Use for FAQs and settings pages where users only need one or two sections at a time.",
    "Set `multiple` to let several items stay open; by default opening one closes the others.",
    "`defaultValue` is always an array of item values, even when `multiple` is off.",
    "Don't hide content users need to compare side by side or that is critical to the task.",
    "Disable an individual section with `disabled` on its `AccordionItem`, and say why in the trigger text if it isn't obvious.",
    "Leading icons go inside the trigger next to the title. AccordionTrigger only sizes its own chevron, so give icons `size-4` and keep them decorative (`aria-hidden`).",
    "For a single show/hide region, use Collapsible instead.",
  ],
  anatomy: [
    { name: "Accordion", description: "Root. Holds the open state and the `multiple` setting." },
    { name: "AccordionItem", description: "One section. Needs a unique `value`; `disabled` locks just this item." },
    { name: "AccordionTrigger", description: "Button inside a heading that toggles its item; renders the chevron." },
    { name: "AccordionContent", description: "The collapsible panel with the section's content." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Accordion",
      description: "An FAQ list with one item open.",
      controls: [
        control.boolean("multiple", "Multiple", false, {
          description: "Allows more than one item to be open at once.",
        }),
        control.select("defaultValue", "Open by default", ["shipping", "returns", "support", "none"] as const, "shipping", {
          description: "Item values open on first render (an array). `none` passes an empty array.",
          propType: "any[]",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables every item in the accordion.",
        }),
      ],
      render: (p) => {
        const open = p.defaultValue === "none" ? [] : [p.defaultValue]
        return (
          <Accordion
            key={`${p.multiple}-${p.defaultValue}`}
            multiple={p.multiple}
            defaultValue={open}
            disabled={p.disabled}
            className="max-w-md"
          >
            {ITEMS.map((item) => (
              <AccordionItem key={item.value} value={item.value}>
                <AccordionTrigger>{item.title}</AccordionTrigger>
                <AccordionContent>{item.body}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )
      },
      code: (p) =>
        jsx(
          "Accordion",
          {
            multiple: p.multiple,
            defaultValue: expr(p.defaultValue === "none" ? "[]" : `[${JSON.stringify(p.defaultValue)}]`),
            disabled: nd(p.disabled, false),
          },
          ITEMS.map((item) =>
            jsx("AccordionItem", { value: item.value }, [
              jsx("AccordionTrigger", {}, item.title),
              jsx("AccordionContent", {}, item.body),
            ])
          )
        ),
    }),
    defineScenario({
      id: "multiple",
      name: "Multiple open",
      description: "`multiple` lets several sections stay open, here two by default.",
      controls: [
        control.boolean("multiple", "Multiple", true, {
          description: "Allows more than one item to be open at once.",
        }),
      ],
      render: (p) => (
        <Accordion
          key={String(p.multiple)}
          multiple={p.multiple}
          defaultValue={p.multiple ? ["shipping", "returns"] : ["shipping"]}
          className="max-w-md"
        >
          {ITEMS.map((item) => (
            <AccordionItem key={item.value} value={item.value}>
              <AccordionTrigger>{item.title}</AccordionTrigger>
              <AccordionContent>{item.body}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      ),
      code: (p) =>
        jsx(
          "Accordion",
          {
            multiple: p.multiple,
            defaultValue: expr(p.multiple ? `["shipping", "returns"]` : `["shipping"]`),
            className: "max-w-md",
          },
          ITEMS.map((item) =>
            jsx("AccordionItem", { value: item.value }, [
              jsx("AccordionTrigger", {}, item.title),
              jsx("AccordionContent", {}, item.body),
            ])
          )
        ),
    }),
    defineScenario({
      id: "disabled-item",
      name: "Disabled item",
      description: "One item is disabled with `disabled` on `AccordionItem`; the others still work.",
      controls: [
        control.select("disabledItem", "Disabled item", ["starter", "team", "billing"] as const, "team", {
          description: "`disabled` on one `AccordionItem`. Its trigger can't be toggled and leaves the tab order.",
          propType: "boolean",
        }),
      ],
      render: (p) => (
        <Accordion defaultValue={["starter"]} className="max-w-md">
          {PLAN.map((item) => (
            <AccordionItem key={item.value} value={item.value} disabled={item.value === p.disabledItem}>
              <AccordionTrigger>{item.title}</AccordionTrigger>
              <AccordionContent>{item.body}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      ),
      code: (p) =>
        jsx(
          "Accordion",
          { defaultValue: expr(`["starter"]`), className: "max-w-md" },
          PLAN.map((item) =>
            jsx("AccordionItem", { value: item.value, disabled: item.value === p.disabledItem }, [
              jsx("AccordionTrigger", {}, item.title),
              jsx("AccordionContent", {}, item.body),
            ])
          )
        ),
    }),
    defineScenario({
      id: "with-icons",
      name: "With icons",
      description: "A settings list with a leading icon in each trigger, inside a bordered container.",
      controls: [
        control.select("defaultValue", "Open by default", ["profile", "notifications", "appearance", "security"] as const, "notifications", {
          description: "Item value open on first render (passed as a one-item array).",
          propType: "any[]",
        }),
      ],
      render: (p) => (
        <Accordion key={p.defaultValue} defaultValue={[p.defaultValue]} className="max-w-md rounded-lg border px-4">
          {SETTINGS.map(({ value, title, icon: Icon, body }) => (
            <AccordionItem key={value} value={value}>
              <AccordionTrigger>
                <span className="flex items-center gap-2">
                  <Icon aria-hidden className="size-4 text-muted-foreground" />
                  {title}
                </span>
              </AccordionTrigger>
              <AccordionContent>
                <p className="pl-6">{body}</p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      ),
      code: (p) =>
        jsx(
          "Accordion",
          { defaultValue: expr(`[${JSON.stringify(p.defaultValue)}]`), className: "max-w-md rounded-lg border px-4" },
          SETTINGS.map((item) =>
            jsx("AccordionItem", { value: item.value }, [
              jsx(
                "AccordionTrigger",
                {},
                jsx("span", { className: "flex items-center gap-2" }, [
                  `<${item.iconName} aria-hidden className="size-4 text-muted-foreground" />`,
                  item.title,
                ])
              ),
              jsx("AccordionContent", {}, jsx("p", { className: "pl-6" }, item.body)),
            ])
          )
        ),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Enter / Space", action: "Toggles the focused item's panel." },
      { key: "Tab / Shift+Tab", action: "Moves to the next or previous trigger, passing through the content of open panels. Disabled triggers are skipped." },
    ],
    aria: [
      "Each trigger is a `<button>` wrapped in a heading element (`<h3>` by default).",
      "Triggers carry `aria-expanded` and `aria-controls` pointing to their panel.",
      "Panels have `role=\"region\"` and `aria-labelledby` referencing their trigger.",
      "Disabled items render the trigger as a native `disabled` button, so it is announced as unavailable and removed from the tab order.",
      "The accordion follows the updated APG accordion pattern: triggers are ordinary buttons in the tab order, with no arrow-key roving focus (`loopFocus` is deprecated and has no effect).",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships: triggers sit in headings so screen reader users can jump between sections with heading navigation. Make sure the heading level fits the page outline.",
      "WCAG 2.4.7 Focus Visible: triggers show a ring on keyboard focus.",
      "WCAG 4.1.2 Name, Role, Value: the expanded state is exposed through `aria-expanded`, and the chevron icon is decorative.",
      "Content in closed panels is hidden from find-in-page and assistive tech. Don't put required form fields or error messages in a closed panel.",
    ],
  },
})
