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

export const accordionDoc = defineComponent({
  slug: "accordion",
  name: "Accordion",
  description: "A vertically stacked set of headings that each reveal a section of content.",
  category: "Layout",
  tags: ["disclosure", "expand", "collapse", "faq", "sections", "panel"],
  importPath: "@ctrl-k/lapis-react/components/accordion",
  imports: ["Accordion", "AccordionItem", "AccordionTrigger", "AccordionContent"],
  usage: [
    "Use for FAQs and settings pages where users only need one or two sections at a time.",
    "Set `multiple` to let several items stay open; by default opening one closes the others.",
    "`defaultValue` is always an array of item values, even when `multiple` is off.",
    "Don't hide content users need to compare side by side or that is critical to the task.",
    "For a single show/hide region, use Collapsible instead.",
  ],
  anatomy: [
    { name: "Accordion", description: "Root. Holds the open state and the `multiple` setting." },
    { name: "AccordionItem", description: "One section. Needs a unique `value`." },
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
  ],
  a11y: {
    keyboard: [
      { key: "Enter / Space", action: "Toggles the focused item's panel." },
      { key: "ArrowDown / ArrowUp", action: "Moves focus to the next or previous trigger, wrapping at the ends." },
      { key: "Home / End", action: "Moves focus to the first or last trigger." },
      { key: "Tab", action: "Moves focus into an open panel's content, then to the next trigger." },
    ],
    aria: [
      "Each trigger is a `<button>` wrapped in a heading element (`<h3>` by default).",
      "Triggers carry `aria-expanded` and `aria-controls` pointing to their panel.",
      "Panels have `role=\"region\"` and `aria-labelledby` referencing their trigger.",
      "Disabled items set `aria-disabled` on the trigger.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships: triggers sit in headings so screen reader users can jump between sections with heading navigation. Make sure the heading level fits the page outline.",
      "WCAG 2.4.7 Focus Visible: triggers show a ring on keyboard focus.",
      "WCAG 4.1.2 Name, Role, Value: the expanded state is exposed through `aria-expanded`, and the chevron icon is decorative.",
      "Content in closed panels is hidden from find-in-page and assistive tech. Don't put required form fields or error messages in a closed panel.",
    ],
  },
})
