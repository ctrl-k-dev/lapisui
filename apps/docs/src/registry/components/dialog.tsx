import { useId, useState, type FormEvent } from "react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@ctrl-k/lapis-react/components/dialog"
import { Field, FieldGroup, FieldLabel } from "@ctrl-k/lapis-react/components/field"
import { Input } from "@ctrl-k/lapis-react/components/input"

import { control, defineComponent, defineScenario, expr, indent, jsx } from "../define"

const TERMS = [
  "These terms govern your use of the workspace and every project you create in it.",
  "You keep ownership of the content you upload. You grant us a licence to store and display it only to provide the service.",
  "Workspace owners decide who can view, edit and export projects. Members must not share access credentials.",
  "We back up data daily and keep backups for 30 days. Deleted projects can be restored within that window.",
  "Paid plans renew automatically at the end of each billing period unless cancelled beforehand.",
  "We may suspend accounts that abuse the service, for example by sending spam or attacking other systems.",
  "Personal data is processed according to the privacy policy, which forms part of these terms.",
  "We announce material changes to these terms at least 30 days before they take effect.",
  "Either party can end the agreement at any time. You can export your data for 30 days afterwards.",
  "The service is provided as is. Our liability is limited to the fees paid in the previous 12 months.",
  "These terms are governed by the laws of the country where the provider is registered.",
  "Questions about these terms can be sent to the support team from the help menu.",
]

const showCloseButton = control.boolean("showCloseButton", "Close button", true, {
  description: "Set on `DialogContent`. Renders the × button in the top-right corner.",
})
const triggerLabel = control.text("triggerLabel", "Trigger label", "Open dialog", {
  description: "Text of the trigger button. `DialogTrigger` renders a Button via `render`.",
  propType: "ReactNode",
})

/* ------------------------------------------------------------------ */

function FormDemo(p: { title: string; description: string; showCloseButton: boolean }) {
  const [open, setOpen] = useState(false)
  const nameId = useId()
  const usernameId = useId()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>Edit profile</DialogTrigger>
      <DialogContent showCloseButton={p.showCloseButton}>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{p.title}</DialogTitle>
            <DialogDescription>{p.description}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={nameId}>Name</FieldLabel>
              <Input id={nameId} name="name" autoComplete="name" defaultValue="Ada Lovelace" />
            </Field>
            <Field>
              <FieldLabel htmlFor={usernameId}>Username</FieldLabel>
              <Input id={usernameId} name="username" autoComplete="username" defaultValue="@ada" />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button type="submit">Save changes</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ */

export const dialogDoc = defineComponent({
  slug: "dialog",
  name: "Dialog",
  description: "A modal window over the page for focused tasks that need the user's attention before they continue.",
  category: "Overlay",
  tags: ["modal", "popup", "overlay", "window", "lightbox", "form", "confirm"],
  importPath: "@ctrl-k/lapis",
  subpath: "dialog",
  imports: [
    "Dialog",
    "DialogClose",
    "DialogContent",
    "DialogDescription",
    "DialogFooter",
    "DialogHeader",
    "DialogTitle",
    "DialogTrigger",
  ],
  usage: [
    "Use a dialog for short, focused tasks (edit a record, share a link) that need the user's attention. For long flows or content users need to reference alongside the page, use a page or a Sheet.",
    "For destructive confirmations (\"Delete project?\") use AlertDialog instead: it can't be dismissed by clicking outside and its role tells assistive tech it needs a decision.",
    "Every dialog needs a `DialogTitle`, and usually a `DialogDescription`. If the title must not be visible, keep it and add `className=\"sr-only\"`.",
    "Open it with `DialogTrigger render={<Button variant=\"outline\" />}`. Base UI uses the `render` prop, not `asChild`.",
    "Put actions in `DialogFooter`: the primary action last, and Cancel as `DialogClose render={<Button variant=\"outline\" />}`.",
    "For forms, control the dialog with `open`/`onOpenChange` so you can close it after a successful submit.",
  ],
  anatomy: [
    { name: "Dialog", description: "Root. Holds the open state (`open`, `defaultOpen`, `onOpenChange`, `modal`)." },
    { name: "DialogTrigger", description: "Opens the dialog. Use `render` to show it as a Button." },
    { name: "DialogContent", description: "The popup, portalled with a blurred backdrop. `showCloseButton` adds the × button; `closeLabel` translates its name." },
    { name: "DialogHeader", description: "Stacks the title and description." },
    { name: "DialogTitle", description: "Heading. Gives the dialog its accessible name." },
    { name: "DialogDescription", description: "Supporting text. Gives the dialog its accessible description." },
    { name: "DialogFooter", description: "Action row on a muted band. `showCloseButton` adds a Close button; `closeLabel` translates its text." },
    { name: "DialogClose", description: "Closes the dialog. Use `render` to show it as a Button." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Dialog",
      description: "Trigger, title, description and footer actions. Click the trigger to open it.",
      controls: [
        triggerLabel,
        control.text("title", "Title", "Share this project", {
          description: "Content of `DialogTitle`, used as the dialog's accessible name.",
          propType: "ReactNode",
        }),
        control.text(
          "description",
          "Description",
          "Anyone with the link can view this project. You can turn off link sharing at any time.",
          {
            description: "Content of `DialogDescription`, used as the accessible description.",
            propType: "ReactNode",
          }
        ),
        showCloseButton,
        control.boolean("footerCloseButton", "Footer close button", false, {
          description:
            "`showCloseButton` on `DialogFooter`. Adds an outline Close button instead of the custom Cancel button.",
        }),
      ],
      render: (p) => (
        <Dialog>
          <DialogTrigger render={<Button variant="outline" />}>{p.triggerLabel}</DialogTrigger>
          <DialogContent showCloseButton={p.showCloseButton}>
            <DialogHeader>
              <DialogTitle>{p.title}</DialogTitle>
              <DialogDescription>{p.description}</DialogDescription>
            </DialogHeader>
            <DialogFooter showCloseButton={p.footerCloseButton}>
              {!p.footerCloseButton && (
                <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
              )}
              <DialogClose render={<Button />}>Copy link</DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ),
      code: (p) =>
        jsx("Dialog", {}, [
          jsx("DialogTrigger", { render: expr(`<Button variant="outline" />`) }, p.triggerLabel),
          jsx(
            "DialogContent",
            { showCloseButton: p.showCloseButton ? undefined : expr("false") },
            [
              jsx("DialogHeader", {}, [
                jsx("DialogTitle", {}, p.title),
                jsx("DialogDescription", {}, p.description),
              ]),
              jsx("DialogFooter", { showCloseButton: p.footerCloseButton }, [
                p.footerCloseButton
                  ? null
                  : jsx("DialogClose", { render: expr(`<Button variant="outline" />`) }, "Cancel"),
                jsx("DialogClose", { render: expr("<Button />") }, "Copy link"),
              ]),
            ]
          ),
        ]),
    }),
    defineScenario({
      id: "with-form",
      name: "With form",
      description: "A controlled dialog with a form that closes on submit.",
      controls: [
        control.text("title", "Title", "Edit profile", {
          description: "Content of `DialogTitle`.",
          propType: "ReactNode",
        }),
        control.text("description", "Description", "Changes are visible to everyone in your workspace.", {
          description: "Content of `DialogDescription`.",
          propType: "ReactNode",
        }),
        showCloseButton,
      ],
      render: (p) => <FormDemo {...p} />,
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
          jsx("Dialog", { open: expr("open"), onOpenChange: expr("setOpen") }, [
            jsx("DialogTrigger", { render: expr(`<Button variant="outline" />`) }, "Edit profile"),
            jsx(
              "DialogContent",
              { showCloseButton: p.showCloseButton ? undefined : expr("false") },
              jsx("form", { onSubmit: expr("handleSubmit"), className: "grid gap-4" }, [
                jsx("DialogHeader", {}, [
                  jsx("DialogTitle", {}, p.title),
                  jsx("DialogDescription", {}, p.description),
                ]),
                jsx("FieldGroup", {}, [
                  jsx("Field", {}, [
                    `<FieldLabel htmlFor="name">Name</FieldLabel>`,
                    `<Input id="name" name="name" autoComplete="name" defaultValue="Ada Lovelace" />`,
                  ]),
                  jsx("Field", {}, [
                    `<FieldLabel htmlFor="username">Username</FieldLabel>`,
                    `<Input id="username" name="username" autoComplete="username" defaultValue="@ada" />`,
                  ]),
                ]),
                jsx("DialogFooter", {}, [
                  jsx("DialogClose", { render: expr(`<Button variant="outline" />`) }, "Cancel"),
                  `<Button type="submit">Save changes</Button>`,
                ]),
              ])
            ),
          ]),
        ].join("\n"),
    }),
    defineScenario({
      id: "scrollable",
      name: "Scrollable content",
      description: "Long content scrolls inside the body while the header and footer stay visible.",
      controls: [
        control.range("sections", "Sections", 8, {
          min: 2,
          max: 12,
          description: "Not a prop: number of paragraphs in the scrollable body.",
          propType: "—",
        }),
        showCloseButton,
      ],
      render: (p) => (
        <Dialog>
          <DialogTrigger render={<Button variant="outline" />}>Read terms</DialogTrigger>
          <DialogContent showCloseButton={p.showCloseButton} className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Terms of service</DialogTitle>
              <DialogDescription>Please read the terms before accepting.</DialogDescription>
            </DialogHeader>
            <div
              tabIndex={0}
              aria-label="Terms of service"
              className="-mx-4 flex max-h-[50vh] flex-col gap-4 overflow-y-auto px-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/75"
            >
              {TERMS.slice(0, p.sections).map((text, index) => (
                <p key={index}>
                  {index + 1}. {text}
                </p>
              ))}
            </div>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>Decline</DialogClose>
              <DialogClose render={<Button />}>Accept</DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ),
      code: (p) =>
        jsx("Dialog", {}, [
          jsx("DialogTrigger", { render: expr(`<Button variant="outline" />`) }, "Read terms"),
          jsx(
            "DialogContent",
            {
              showCloseButton: p.showCloseButton ? undefined : expr("false"),
              className: "sm:max-w-lg",
            },
            [
              jsx("DialogHeader", {}, [
                "<DialogTitle>Terms of service</DialogTitle>",
                "<DialogDescription>Please read the terms before accepting.</DialogDescription>",
              ]),
              jsx(
                "div",
                {
                  tabIndex: 0,
                  "aria-label": "Terms of service",
                  className:
                    "-mx-4 flex max-h-[50vh] flex-col gap-4 overflow-y-auto px-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/75",
                },
                TERMS.slice(0, p.sections).map(
                  (text, index) => `<p>\n${indent(`${index + 1}. ${text}`)}\n</p>`
                )
              ),
              jsx("DialogFooter", {}, [
                jsx("DialogClose", { render: expr(`<Button variant="outline" />`) }, "Decline"),
                jsx("DialogClose", { render: expr("<Button />") }, "Accept"),
              ]),
            ]
          ),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Enter / Space", action: "On the trigger: opens the dialog and moves focus inside it." },
      { key: "Tab / Shift+Tab", action: "Cycles focus through the dialog's focusable elements; focus is trapped inside while it is open." },
      { key: "Escape", action: "Closes the dialog." },
      { key: "(on close)", action: "Focus returns to the element that opened the dialog, usually the trigger." },
    ],
    aria: [
      "`DialogContent` renders `role=\"dialog\"` with `aria-labelledby` pointing at `DialogTitle` and `aria-describedby` pointing at `DialogDescription`.",
      "While a modal dialog is open, content outside it is hidden from assistive tech (`aria-hidden`) and made inert, and page scroll is locked.",
      "The × close button is an icon-only Button with visually hidden \"Close\" text as its accessible name.",
      "The trigger gets `aria-haspopup=\"dialog\"` and `aria-expanded` reflecting the open state.",
    ],
    notes: [
      "WCAG 2.4.3 Focus Order: on open, focus moves into the dialog (the first focusable element by default; use `initialFocus` on the popup to target a specific input). On close it returns to the trigger.",
      "WCAG 2.1.2 No Keyboard Trap: focus is contained while open, but Escape and the close buttons always provide a keyboard exit. Don't hide the close button and the Cancel action at the same time.",
      "WCAG 4.1.2 Name, Role, Value: a dialog without `DialogTitle` has no accessible name. Keep the title even when it is visually hidden.",
      "WCAG 2.1.1 Keyboard: scrollable regions inside a dialog need `tabIndex={0}` and a label so keyboard users can scroll them, as in the Scrollable scenario.",
      "WCAG 1.4.10 Reflow: content is capped at the viewport width minus 2rem and long bodies should scroll inside the dialog, so it stays usable at 320px wide and 400% zoom.",
      "Avoid stacking dialogs. Opening a second modal from a dialog makes it hard to keep track of focus and context.",
    ],
  },
})
