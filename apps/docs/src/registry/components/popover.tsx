import { useId, useState, type FormEvent } from "react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Field, FieldGroup, FieldLabel } from "@ctrl-k/lapis-react/components/field"
import { Input } from "@ctrl-k/lapis-react/components/input"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@ctrl-k/lapis-react/components/popover"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const SIDES = ["top", "right", "bottom", "left"] as const
const ALIGNS = ["start", "center", "end"] as const

const DIMENSIONS = [
  { name: "width", label: "Width", value: "100%" },
  { name: "maxWidth", label: "Max. width", value: "300px" },
  { name: "height", label: "Height", value: "25px" },
  { name: "maxHeight", label: "Max. height", value: "none" },
] as const

function DimensionsForm(p: { title: string; side: (typeof SIDES)[number] }) {
  const [open, setOpen] = useState(false)
  const id = useId()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" />}>Edit dimensions</PopoverTrigger>
      <PopoverContent side={p.side}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <PopoverHeader>
            <PopoverTitle>{p.title}</PopoverTitle>
            <PopoverDescription>Set the dimensions for the layer.</PopoverDescription>
          </PopoverHeader>
          <FieldGroup className="gap-3">
            {DIMENSIONS.map((d) => (
              <Field key={d.name} orientation="horizontal">
                <FieldLabel htmlFor={`${id}-${d.name}`} className="w-24 shrink-0">
                  {d.label}
                </FieldLabel>
                <Input id={`${id}-${d.name}`} name={d.name} defaultValue={d.value} className="h-8" />
              </Field>
            ))}
          </FieldGroup>
          <Button type="submit" size="sm" className="self-end">
            Apply
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}

export const popoverDoc = defineComponent({
  slug: "popover",
  name: "Popover",
  description: "Shows rich, non-modal content in a floating panel anchored to a trigger.",
  category: "Overlay",
  tags: ["overlay", "floating", "dropdown", "flyout", "panel", "anchor"],
  importPath: "@ctrl-k/lapis",
  subpath: "popover",
  imports: [
    "Popover",
    "PopoverContent",
    "PopoverDescription",
    "PopoverHeader",
    "PopoverTitle",
    "PopoverTrigger",
  ],
  usage: [
    "Use for secondary content or small forms tied to a trigger, such as filters, share settings or a quick edit.",
    "Use Tooltip for short, non-interactive hints and Dialog when the task needs the user's full attention. To introduce something new or in beta, use a [Callout](/components/callout), which opens by itself or from a beacon.",
    "Compose the trigger with `render`: `<PopoverTrigger render={<Button variant=\"outline\" />}>`. Don't nest a Button inside the trigger.",
    "Add `PopoverTitle` (and `PopoverDescription`) so the popup gets an accessible name and description.",
    "`side` and `align` are preferences: the popup flips and shifts to stay in the viewport. Fine-tune the gap with `sideOffset` and `alignOffset`.",
    "For forms, control the popover with `open`/`onOpenChange` so you can close it after a successful submit. Give each input a visible label.",
  ],
  anatomy: [
    { name: "Popover", description: "Root. Holds open state (`open`, `defaultOpen`, `onOpenChange`)." },
    { name: "PopoverTrigger", description: "Button that toggles the popup. Use `render` to style it as a Button." },
    { name: "PopoverContent", description: "Portalled, positioned popup. Takes `side`, `align`, `sideOffset`, `alignOffset`." },
    { name: "PopoverHeader", description: "Layout wrapper for the title and description." },
    { name: "PopoverTitle", description: "Heading that labels the popup." },
    { name: "PopoverDescription", description: "Supporting text that describes the popup." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Popover",
      description: "An outline button that opens a popover with a header.",
      controls: [
        control.select("side", "Side", SIDES, "bottom", {
          description: "Preferred side of the trigger to place the popup on. Set on `PopoverContent`.",
          propType: `"top" | "right" | "bottom" | "left" | "inline-start" | "inline-end"`,
        }),
        control.select("align", "Align", ALIGNS, "center", {
          description: "Alignment against the trigger along the chosen side. Set on `PopoverContent`.",
          propType: `"start" | "center" | "end"`,
        }),
        control.text("title", "Title", "Dimensions", {
          description: "Content of `PopoverTitle`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Popover>
          <PopoverTrigger render={<Button variant="outline" />}>Open popover</PopoverTrigger>
          <PopoverContent side={p.side} align={p.align}>
            <PopoverHeader>
              <PopoverTitle>{p.title}</PopoverTitle>
              <PopoverDescription>Set the dimensions for the layer.</PopoverDescription>
            </PopoverHeader>
          </PopoverContent>
        </Popover>
      ),
      code: (p) =>
        jsx("Popover", {}, [
          jsx("PopoverTrigger", { render: expr(`<Button variant="outline" />`) }, "Open popover"),
          jsx(
            "PopoverContent",
            { side: nd(p.side, "bottom"), align: nd(p.align, "center") },
            [
              jsx("PopoverHeader", {}, [
                jsx("PopoverTitle", {}, p.title),
                jsx("PopoverDescription", {}, "Set the dimensions for the layer."),
              ]),
            ]
          ),
        ]),
    }),
    defineScenario({
      id: "with-form",
      name: "With form",
      description: "A controlled popover with a small form that closes on submit.",
      controls: [
        control.text("title", "Title", "Dimensions", {
          description: "Content of `PopoverTitle`.",
          propType: "ReactNode",
        }),
        control.select("side", "Side", SIDES, "bottom", {
          description: "Preferred side of the trigger to place the popup on. Set on `PopoverContent`.",
          propType: `"top" | "right" | "bottom" | "left" | "inline-start" | "inline-end"`,
        }),
      ],
      render: (p) => <DimensionsForm {...p} />,
      code: (p) =>
        [
          "const [open, setOpen] = useState(false)",
          "",
          "function handleSubmit(event: React.FormEvent<HTMLFormElement>) {",
          "  event.preventDefault()",
          "  // apply the dimensions…",
          "  setOpen(false)",
          "}",
          "",
          jsx("Popover", { open: expr("open"), onOpenChange: expr("setOpen") }, [
            jsx("PopoverTrigger", { render: expr(`<Button variant="outline" />`) }, "Edit dimensions"),
            jsx(
              "PopoverContent",
              { side: nd(p.side, "bottom") },
              jsx("form", { onSubmit: expr("handleSubmit"), className: "flex flex-col gap-4" }, [
                jsx("PopoverHeader", {}, [
                  jsx("PopoverTitle", {}, p.title),
                  jsx("PopoverDescription", {}, "Set the dimensions for the layer."),
                ]),
                jsx(
                  "FieldGroup",
                  { className: "gap-3" },
                  DIMENSIONS.map((d) =>
                    jsx("Field", { orientation: "horizontal" }, [
                      jsx("FieldLabel", { htmlFor: d.name, className: "w-24 shrink-0" }, d.label),
                      jsx("Input", { id: d.name, name: d.name, defaultValue: d.value, className: "h-8" }),
                    ])
                  )
                ),
                jsx("Button", { type: "submit", size: "sm", className: "self-end" }, "Apply"),
              ])
            ),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "placement",
      name: "Placement",
      description:
        "Open on mount so you can see how `side`, `align` and the offsets position the popup. `initialFocus={false}` keeps focus where it is, which suits read-only content that opens without a click.",
      controls: [
        control.boolean("defaultOpen", "Open by default", true, {
          description: "Whether the popover starts open (uncontrolled). Set on `Popover`.",
        }),
        control.select("side", "Side", SIDES, "right", {
          description: "Preferred side of the trigger to place the popup on.",
          propType: `"top" | "right" | "bottom" | "left" | "inline-start" | "inline-end"`,
        }),
        control.select("align", "Align", ALIGNS, "start", {
          description: "Alignment against the trigger along the chosen side.",
          propType: `"start" | "center" | "end"`,
        }),
        control.range("sideOffset", "Side offset", 4, {
          min: 0,
          max: 24,
          description: "Gap in px between the trigger and the popup. Set on `PopoverContent`.",
          propType: "number",
        }),
        control.range("alignOffset", "Align offset", 0, {
          min: -24,
          max: 24,
          description: "Shift in px along the alignment axis. Set on `PopoverContent`.",
          propType: "number",
        }),
      ],
      render: (p) => (
        <Popover key={String(p.defaultOpen)} defaultOpen={p.defaultOpen}>
          <PopoverTrigger render={<Button variant="outline" />}>Placement</PopoverTrigger>
          <PopoverContent
            side={p.side}
            align={p.align}
            sideOffset={p.sideOffset}
            alignOffset={p.alignOffset}
            initialFocus={false}
            className="w-56"
          >
            <PopoverHeader>
              <PopoverTitle>
                {p.side} / {p.align}
              </PopoverTitle>
              <PopoverDescription>
                The popup flips or shifts if it doesn&apos;t fit on the preferred side.
              </PopoverDescription>
            </PopoverHeader>
          </PopoverContent>
        </Popover>
      ),
      code: (p) =>
        jsx("Popover", { defaultOpen: p.defaultOpen }, [
          jsx("PopoverTrigger", { render: expr(`<Button variant="outline" />`) }, "Placement"),
          jsx(
            "PopoverContent",
            {
              side: nd(p.side, "bottom"),
              align: nd(p.align, "center"),
              sideOffset: nd(p.sideOffset, 4),
              alignOffset: nd(p.alignOffset, 0),
              initialFocus: expr("false"),
              className: "w-56",
            },
            [
              jsx("PopoverHeader", {}, [
                jsx("PopoverTitle", {}, `${p.side} / ${p.align}`),
                jsx(
                  "PopoverDescription",
                  {},
                  "The popup flips or shifts if it doesn't fit on the preferred side."
                ),
              ]),
            ]
          ),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Enter / Space", action: "On the trigger, opens or closes the popover." },
      { key: "Tab", action: "Moves focus through the popup's content, then on to the rest of the page." },
      { key: "Escape", action: "Closes the popover and returns focus to the trigger." },
    ],
    aria: [
      "The trigger gets `aria-haspopup=\"dialog\"` and `aria-expanded`, plus `aria-controls` pointing to the popup while open.",
      "The popup renders with `role=\"dialog\"`, labelled by `PopoverTitle` (`aria-labelledby`) and described by `PopoverDescription` (`aria-describedby`).",
      "It is non-modal: the rest of the page stays reachable and clicking outside closes it.",
    ],
    notes: [
      "WCAG 2.1.2 No Keyboard Trap: focus can always leave with Tab or Escape. Keep that behaviour; if users must not leave, use a Dialog.",
      "WCAG 2.4.3 Focus Order: the popup is portalled, but focus moves into it on open and back to the trigger on close, so the order stays logical.",
      "`initialFocus={false}` (Placement example) keeps focus on the page when the popup opens. Use it only for read-only content; if the popup holds controls, let focus move in so keyboard users land on them.",
      "WCAG 1.4.13 Content on Hover or Focus: popovers open on click and stay until dismissed. Don't switch to `openOnHover` for content users must read or interact with.",
      "WCAG 1.4.10 Reflow: the panel is `w-72` (288px) and fits a 320px viewport. Check custom widths at 400% zoom.",
    ],
  },
})
