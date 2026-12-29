import { useId, useState, type FormEvent } from "react"
import { FolderIcon, HomeIcon, InboxIcon, SettingsIcon, UsersIcon } from "lucide-react"

import { Button, buttonVariants } from "@ctrl-k/lapis-react/components/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@ctrl-k/lapis-react/components/field"
import { Input } from "@ctrl-k/lapis-react/components/input"
import { Textarea } from "@ctrl-k/lapis-react/components/textarea"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@ctrl-k/lapis-react/components/sheet"

import { control, defineComponent, defineScenario, expr, indent, jsx, nd } from "../define"

const SIDES = ["top", "right", "bottom", "left"] as const

const CHANGELOG = [
  { version: "2.4.0", text: "Adds Combobox chips for multiple selection and a new `xs` Button size." },
  { version: "2.3.2", text: "Fixes focus returning to the wrong element when a Sheet closes from a submenu." },
  { version: "2.3.1", text: "Toast timers now pause while the window is in the background." },
  { version: "2.3.0", text: "Introduces AlertDialogMedia and the compact `sm` AlertDialog size." },
  { version: "2.2.0", text: "Popover accepts `alignOffset`; Dropdown Menu supports checkbox and radio items." },
  { version: "2.1.0", text: "Dark theme tokens rebuilt with OKLCH for more even contrast between steps." },
  { version: "2.0.1", text: "Accordion triggers wrap long headings instead of truncating them." },
  { version: "2.0.0", text: "Components move from Radix to Base UI. Replace `asChild` with the `render` prop." },
  { version: "1.9.0", text: "Command gains `CommandDialog` with a visually hidden title and description." },
  { version: "1.8.0", text: "Adds Kbd and KbdGroup for displaying keyboard shortcuts." },
]

const NAV = [
  { label: "Home", icon: HomeIcon, iconName: "HomeIcon" },
  { label: "Inbox", icon: InboxIcon, iconName: "InboxIcon" },
  { label: "Projects", icon: FolderIcon, iconName: "FolderIcon" },
  { label: "Team", icon: UsersIcon, iconName: "UsersIcon" },
  { label: "Settings", icon: SettingsIcon, iconName: "SettingsIcon" },
] as const

function NavigationSheet(p: { showCloseButton: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="outline" />}>Open navigation</SheetTrigger>
      <SheetContent side="left" showCloseButton={p.showCloseButton} className="w-64">
        <SheetHeader>
          <SheetTitle>Acme Inc.</SheetTitle>
          <SheetDescription className="sr-only">Main navigation</SheetDescription>
        </SheetHeader>
        <nav aria-label="Main" className="flex flex-col gap-1 px-2">
          {NAV.map(({ label, icon: Icon }) => (
            <a
              key={label}
              href={`#${label.toLowerCase()}`}
              aria-current={label === "Inbox" ? "page" : undefined}
              className={buttonVariants({ variant: "ghost", className: "justify-start" })}
              onClick={() => setOpen(false)}
            >
              <Icon data-icon="inline-start" />
              {label}
            </a>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  )
}

function ProfileSheet(p: { side: (typeof SIDES)[number] }) {
  const [open, setOpen] = useState(false)
  const id = useId()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setOpen(false)
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="outline" />}>Edit profile</SheetTrigger>
      <SheetContent side={p.side}>
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <SheetHeader>
            <SheetTitle>Edit profile</SheetTitle>
            <SheetDescription>Changes are visible to everyone in your workspace.</SheetDescription>
          </SheetHeader>
          <FieldGroup className="px-5">
            <Field>
              <FieldLabel htmlFor={`${id}-name`}>Name</FieldLabel>
              <Input id={`${id}-name`} name="name" autoComplete="name" defaultValue="Ada Lovelace" />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-bio`}>Bio</FieldLabel>
              <Textarea id={`${id}-bio`} name="bio" defaultValue="Writes the first programs." />
              <FieldDescription>Up to 160 characters.</FieldDescription>
            </Field>
          </FieldGroup>
          <SheetFooter>
            <Button type="submit">Save changes</Button>
            <SheetClose render={<Button variant="outline" />}>Cancel</SheetClose>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

export const sheetDoc = defineComponent({
  slug: "sheet",
  name: "Sheet",
  description: "A modal panel that slides in from an edge of the screen for supplementary tasks.",
  category: "Overlay",
  tags: ["drawer", "side panel", "slide over", "modal", "dialog", "offcanvas"],
  importPath: "@ctrl-k/lapis",
  subpath: "sheet",
  imports: [
    "Sheet",
    "SheetClose",
    "SheetContent",
    "SheetDescription",
    "SheetFooter",
    "SheetHeader",
    "SheetTitle",
    "SheetTrigger",
  ],
  usage: [
    "Use for tasks that need more room than a popover but keep the page context visible, such as editing a record, filters or settings.",
    "Every sheet needs a `SheetTitle`; add a `SheetDescription` too. Visually hide them with `sr-only` if the design has no heading.",
    "Pick `side` by purpose: `right` for detail/edit panels, `left` for navigation, `bottom` for mobile action sheets.",
    "Compose the trigger and close buttons with `render`: `<SheetTrigger render={<Button variant=\"outline\" />}>`.",
    "For forms, wrap the header, fields and footer in the `<form>` and control `open` so the sheet closes after a successful submit.",
    "Long content should scroll inside the panel: give the body `min-h-0 flex-1 overflow-y-auto`, plus `tabIndex={0}` and a label so keyboard users can scroll it.",
    "In a navigation drawer, use real links (`<a>` styled with `buttonVariants`) inside a labelled `<nav>`, mark the current page with `aria-current=\"page\"`, and close the sheet when a link is followed.",
    "A close button is rendered in the corner by default. Hide it with `showCloseButton={false}` only if the footer has its own close action.",
  ],
  anatomy: [
    { name: "Sheet", description: "Root. Holds open state (`open`, `defaultOpen`, `onOpenChange`)." },
    { name: "SheetTrigger", description: "Opens the sheet." },
    { name: "SheetContent", description: "Portalled modal panel with backdrop. Takes `side`, `showCloseButton` and `closeLabel`, which translates the × button's name." },
    { name: "SheetHeader", description: "Wraps the title and description." },
    { name: "SheetTitle", description: "Required accessible name of the sheet." },
    { name: "SheetDescription", description: "Supporting text, linked with `aria-describedby`." },
    { name: "SheetFooter", description: "Actions pinned to the bottom of the panel." },
    { name: "SheetClose", description: "Closes the sheet. Use `render` to style it as a Button." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Sheet",
      description: "An edit-profile panel opened from an outline button.",
      controls: [
        control.select("side", "Side", SIDES, "right", {
          description: "Edge the panel slides in from. Set on `SheetContent`.",
          propType: `"top" | "right" | "bottom" | "left"`,
        }),
        control.boolean("showCloseButton", "Close button", true, {
          description: "Renders the icon close button in the top-right corner. Set on `SheetContent`.",
        }),
        control.text("title", "Title", "Edit profile", {
          description: "Content of `SheetTitle`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Sheet>
          <SheetTrigger render={<Button variant="outline" />}>Open sheet</SheetTrigger>
          <SheetContent side={p.side} showCloseButton={p.showCloseButton}>
            <SheetHeader>
              <SheetTitle>{p.title}</SheetTitle>
              <SheetDescription>
                Make changes to your profile here. Click save when you&apos;re done.
              </SheetDescription>
            </SheetHeader>
            <SheetFooter>
              <Button type="submit">Save changes</Button>
              <SheetClose render={<Button variant="outline" />}>Cancel</SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      ),
      code: (p) =>
        jsx("Sheet", {}, [
          jsx("SheetTrigger", { render: expr(`<Button variant="outline" />`) }, "Open sheet"),
          jsx(
            "SheetContent",
            {
              side: nd(p.side, "right"),
              showCloseButton: p.showCloseButton ? undefined : expr("false"),
            },
            [
              jsx("SheetHeader", {}, [
                jsx("SheetTitle", {}, p.title),
                jsx(
                  "SheetDescription",
                  {},
                  "Make changes to your profile here. Click save when you're done."
                ),
              ]),
              jsx("SheetFooter", {}, [
                jsx("Button", { type: "submit" }, "Save changes"),
                jsx("SheetClose", { render: expr(`<Button variant="outline" />`) }, "Cancel"),
              ]),
            ]
          ),
        ]),
    }),
    defineScenario({
      id: "with-form",
      name: "With form",
      description: "A controlled sheet whose form closes it on submit.",
      controls: [
        control.select("side", "Side", SIDES, "right", {
          description: "Edge the panel slides in from. Set on `SheetContent`.",
          propType: `"top" | "right" | "bottom" | "left"`,
        }),
      ],
      render: (p) => <ProfileSheet {...p} />,
      code: (p) =>
        [
          "const [open, setOpen] = useState(false)",
          "",
          "function handleSubmit(event: React.FormEvent<HTMLFormElement>) {",
          "  event.preventDefault()",
          "  // save the profile…",
          "  setOpen(false)",
          "}",
          "",
          jsx("Sheet", { open: expr("open"), onOpenChange: expr("setOpen") }, [
            jsx("SheetTrigger", { render: expr(`<Button variant="outline" />`) }, "Edit profile"),
            jsx(
              "SheetContent",
              { side: nd(p.side, "right") },
              jsx("form", { onSubmit: expr("handleSubmit"), className: "flex h-full flex-col" }, [
                jsx("SheetHeader", {}, [
                  "<SheetTitle>Edit profile</SheetTitle>",
                  "<SheetDescription>Changes are visible to everyone in your workspace.</SheetDescription>",
                ]),
                jsx("FieldGroup", { className: "px-5" }, [
                  jsx("Field", {}, [
                    `<FieldLabel htmlFor="name">Name</FieldLabel>`,
                    `<Input id="name" name="name" autoComplete="name" defaultValue="Ada Lovelace" />`,
                  ]),
                  jsx("Field", {}, [
                    `<FieldLabel htmlFor="bio">Bio</FieldLabel>`,
                    `<Textarea id="bio" name="bio" defaultValue="Writes the first programs." />`,
                    "<FieldDescription>Up to 160 characters.</FieldDescription>",
                  ]),
                ]),
                jsx("SheetFooter", {}, [
                  `<Button type="submit">Save changes</Button>`,
                  jsx("SheetClose", { render: expr(`<Button variant="outline" />`) }, "Cancel"),
                ]),
              ])
            ),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "scrollable",
      name: "Scrollable content",
      description: "Long content scrolls inside the panel while the header and footer stay put.",
      controls: [
        control.range("entries", "Entries", 10, {
          min: 2,
          max: 10,
          description: "Not a prop: number of changelog entries in the scrollable body.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Sheet>
          <SheetTrigger render={<Button variant="outline" />}>View changelog</SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Changelog</SheetTitle>
              <SheetDescription>Recent releases of the design system.</SheetDescription>
            </SheetHeader>
            <div
              tabIndex={0}
              aria-label="Changelog entries"
              className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/75"
            >
              {CHANGELOG.slice(0, p.entries).map((entry) => (
                <article key={entry.version} className="flex flex-col gap-1">
                  <h3 className="font-medium">{entry.version}</h3>
                  <p className="text-muted-foreground">{entry.text}</p>
                </article>
              ))}
            </div>
            <SheetFooter>
              <SheetClose render={<Button variant="outline" />}>Close</SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      ),
      code: (p) =>
        jsx("Sheet", {}, [
          jsx("SheetTrigger", { render: expr(`<Button variant="outline" />`) }, "View changelog"),
          jsx("SheetContent", {}, [
            jsx("SheetHeader", {}, [
              "<SheetTitle>Changelog</SheetTitle>",
              "<SheetDescription>Recent releases of the design system.</SheetDescription>",
            ]),
            jsx(
              "div",
              {
                tabIndex: 0,
                "aria-label": "Changelog entries",
                className:
                  "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/75",
              },
              CHANGELOG.slice(0, p.entries).map((entry) =>
                jsx("article", { className: "flex flex-col gap-1" }, [
                  `<h3 className="font-medium">${entry.version}</h3>`,
                  `<p className="text-muted-foreground">\n${indent(entry.text)}\n</p>`,
                ])
              )
            ),
            jsx("SheetFooter", {}, [
              jsx("SheetClose", { render: expr(`<Button variant="outline" />`) }, "Close"),
            ]),
          ]),
        ]),
    }),
    defineScenario({
      id: "navigation",
      name: "Navigation",
      description: "A left-hand navigation drawer, as used on small screens.",
      controls: [
        control.boolean("showCloseButton", "Close button", true, {
          description: "Renders the icon close button in the top-right corner. Set on `SheetContent`.",
        }),
      ],
      render: (p) => <NavigationSheet {...p} />,
      code: (p) =>
        [
          "const [open, setOpen] = useState(false)",
          "",
          jsx("Sheet", { open: expr("open"), onOpenChange: expr("setOpen") }, [
            jsx("SheetTrigger", { render: expr(`<Button variant="outline" />`) }, "Open navigation"),
            jsx(
              "SheetContent",
              {
                side: "left",
                showCloseButton: p.showCloseButton ? undefined : expr("false"),
                className: "w-64",
              },
              [
                jsx("SheetHeader", {}, [
                  "<SheetTitle>Acme Inc.</SheetTitle>",
                  `<SheetDescription className="sr-only">Main navigation</SheetDescription>`,
                ]),
                jsx(
                  "nav",
                  { "aria-label": "Main", className: "flex flex-col gap-1 px-2" },
                  NAV.map((n) =>
                    jsx(
                      "a",
                      {
                        href: `#${n.label.toLowerCase()}`,
                        "aria-current": n.label === "Inbox" ? "page" : undefined,
                        className: expr(`buttonVariants({ variant: "ghost", className: "justify-start" })`),
                        onClick: expr("() => setOpen(false)"),
                      },
                      [`<${n.iconName} data-icon="inline-start" />`, n.label]
                    )
                  )
                ),
              ]
            ),
          ]),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Enter / Space", action: "On the trigger, opens the sheet and moves focus into it." },
      { key: "Tab / Shift + Tab", action: "Cycles focus through the sheet's controls. Focus is trapped while it's open." },
      { key: "Escape", action: "Closes the sheet and returns focus to the trigger." },
    ],
    aria: [
      "The panel renders `role=\"dialog\"` with `aria-modal=\"true\"`, labelled by `SheetTitle` and described by `SheetDescription`.",
      "The trigger gets `aria-haspopup=\"dialog\"`, `aria-expanded` and `aria-controls`.",
      "With the default `modal` behaviour, focus is trapped in the panel, page scrolling is locked, and clicking the backdrop closes the sheet.",
      "The default close button has the visually hidden label \"Close\".",
    ],
    notes: [
      "WCAG 4.1.2 Name, Role, Value: a dialog without `SheetTitle` has no accessible name. Keep the title even if you hide it visually.",
      "WCAG 2.4.3 Focus Order: focus moves to the first focusable element on open and back to the trigger on close. Use `initialFocus` on `SheetContent` if a different starting point makes more sense.",
      "WCAG 2.1.2 No Keyboard Trap: the focus trap is intended for modal dialogs, and Escape and the close button always provide a way out.",
      "WCAG 1.4.10 Reflow: left/right sheets are `w-3/4` (max `sm`) and top/bottom sheets size to content. Keep long content scrollable inside the panel at 400% zoom.",
    ],
  },
})
