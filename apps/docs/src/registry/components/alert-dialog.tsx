import { useState } from "react"
import { CloudUploadIcon, TriangleAlertIcon } from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ctrl-k/lapis-react/components/alert-dialog"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { Spinner } from "@ctrl-k/lapis-react/components/spinner"

const LOSSES = [
  "12 open pull requests and their review comments",
  "48 issues, including 9 assigned to other people",
  "Deploy previews and the production domain lapis.dev",
  "All webhooks and API tokens scoped to this repository",
]

function AsyncDeleteDemo(p: { delay: number }) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)

  async function handleDelete() {
    setPending(true)
    try {
      await new Promise((resolve) => setTimeout(resolve, p.delay))
      setOpen(false)
    } finally {
      setPending(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <AlertDialogTrigger render={<Button variant="outline" />}>Delete branch</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete the feature/tokens branch?</AlertDialogTitle>
          <AlertDialogDescription>
            The branch is deleted on the server. Open pull requests from it will be closed.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={pending} focusableWhenDisabled onClick={handleDelete}>
            {pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
            {pending ? "Deleting…" : "Delete branch"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

export const alertDialogDoc = defineComponent({
  slug: "alert-dialog",
  name: "Alert Dialog",
  description: "A modal dialog that interrupts the user to confirm an important or destructive action.",
  category: "Overlay",
  tags: ["confirm", "modal", "dialog", "delete", "destructive", "warning"],
  importPath: "@ctrl-k/lapis",
  subpath: "alert-dialog",
  imports: [
    "AlertDialog",
    "AlertDialogTrigger",
    "AlertDialogContent",
    "AlertDialogHeader",
    "AlertDialogTitle",
    "AlertDialogDescription",
    "AlertDialogFooter",
    "AlertDialogCancel",
    "AlertDialogAction",
    "AlertDialogMedia",
  ],
  usage: [
    "Use only for decisions that need a response, such as deleting data or discarding unsaved changes. For other content, use Dialog.",
    "Always include `AlertDialogTitle` and `AlertDialogDescription`; the description should state the consequence.",
    "Label the action with a verb that names the result (\"Delete project\"), not \"OK\" or \"Yes\".",
    "Unlike Dialog, clicking the backdrop does not close it. The user must choose Cancel or the action.",
    "Render the trigger with `render={<Button />}` instead of nesting a button inside it.",
    "Use the default action variant for reversible confirmations (\"Publish\") and `variant=\"destructive\"` only when data is lost.",
    "For high-impact deletions, list what will be lost so users can judge the consequence before confirming.",
    "`AlertDialogAction` doesn't close the dialog by itself. For async work, control `open`, show a Spinner in the action while pending, and close when the request succeeds. If it fails, clear the pending state so the user can retry or cancel.",
    "Give an action that is disabled while pending `focusableWhenDisabled`. Without it the browser drops focus from the disabled button, and Tab can reach the page behind the dialog.",
  ],
  anatomy: [
    { name: "AlertDialog", description: "Root. Controls the open state." },
    { name: "AlertDialogTrigger", description: "Opens the dialog. Use `render` to show it as a Button." },
    { name: "AlertDialogContent", description: "Portal, backdrop and popup. Accepts `size` (`default` | `sm`)." },
    { name: "AlertDialogHeader", description: "Holds the title, description and optional AlertDialogMedia." },
    { name: "AlertDialogMedia", description: "Optional icon tile shown beside (or, at `sm`, above) the title. `variant=\"destructive\"` tints it for irreversible actions." },
    { name: "AlertDialogTitle / AlertDialogDescription", description: "Give the dialog its accessible name and description." },
    { name: "AlertDialogFooter", description: "Action row. Holds AlertDialogCancel and AlertDialogAction." },
    { name: "AlertDialogCancel", description: "Closes the dialog. Renders an outline Button (`variant`, `size`)." },
    { name: "AlertDialogAction", description: "The confirming Button. Doesn't close the dialog on its own unless you close it in `onClick`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Alert Dialog",
      description: "A destructive confirmation. Click the trigger to open it.",
      controls: [
        control.text("title", "Title", "Delete this project?", {
          description: "Content of `AlertDialogTitle`.",
          propType: "ReactNode",
        }),
        control.text("description", "Description", "This permanently deletes the project and all of its files. You can't undo this.", {
          description: "Content of `AlertDialogDescription`.",
          propType: "ReactNode",
        }),
        control.select("size", "Size", ["default", "sm"] as const, "default", {
          description: "`AlertDialogContent` size. `sm` stacks the footer buttons in two equal columns.",
        }),
        control.text("action", "Action label", "Delete project", {
          description: "Label of the confirming `AlertDialogAction`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="destructive" />}>{p.action}</AlertDialogTrigger>
          <AlertDialogContent size={p.size}>
            <AlertDialogHeader>
              <AlertDialogTitle>{p.title}</AlertDialogTitle>
              <AlertDialogDescription>{p.description}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant="destructive">{p.action}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ),
      code: (p) =>
        jsx("AlertDialog", {}, [
          jsx("AlertDialogTrigger", { render: expr(`<Button variant="destructive" />`) }, p.action),
          jsx("AlertDialogContent", { size: nd(p.size, "default") }, [
            jsx("AlertDialogHeader", {}, [
              jsx("AlertDialogTitle", {}, p.title),
              jsx("AlertDialogDescription", {}, p.description),
            ]),
            jsx("AlertDialogFooter", {}, [
              jsx("AlertDialogCancel", {}, "Cancel"),
              jsx("AlertDialogAction", { variant: "destructive" }, p.action),
            ]),
          ]),
        ]),
    }),
    defineScenario({
      id: "confirm",
      name: "Confirm with media",
      description: "A non-destructive confirmation with an icon in `AlertDialogMedia` and the compact `sm` size.",
      controls: [
        control.select("size", "Size", ["default", "sm"] as const, "sm", {
          description: "`AlertDialogContent` size. `sm` centres the header and splits the footer into two columns.",
        }),
        control.text("title", "Title", "Publish this version?", {
          description: "Content of `AlertDialogTitle`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <AlertDialog>
          <AlertDialogTrigger render={<Button />}>Publish</AlertDialogTrigger>
          <AlertDialogContent size={p.size}>
            <AlertDialogHeader>
              <AlertDialogMedia>
                <CloudUploadIcon />
              </AlertDialogMedia>
              <AlertDialogTitle>{p.title}</AlertDialogTitle>
              <AlertDialogDescription>
                Version 2.4.0 becomes visible to everyone with access to the docs.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Not now</AlertDialogCancel>
              <AlertDialogAction>Publish</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ),
      code: (p) =>
        jsx("AlertDialog", {}, [
          jsx("AlertDialogTrigger", { render: expr("<Button />") }, "Publish"),
          jsx("AlertDialogContent", { size: nd(p.size, "default") }, [
            jsx("AlertDialogHeader", {}, [
              jsx("AlertDialogMedia", {}, "<CloudUploadIcon />"),
              jsx("AlertDialogTitle", {}, p.title),
              jsx(
                "AlertDialogDescription",
                {},
                "Version 2.4.0 becomes visible to everyone with access to the docs."
              ),
            ]),
            jsx("AlertDialogFooter", {}, [
              jsx("AlertDialogCancel", {}, "Not now"),
              jsx("AlertDialogAction", {}, "Publish"),
            ]),
          ]),
        ]),
    }),
    defineScenario({
      id: "with-details",
      name: "With details",
      description: "Lists exactly what will be lost, for high-impact deletions.",
      controls: [
        control.range("items", "Listed items", 4, {
          min: 1,
          max: 4,
          description: "Not a prop: number of consequences listed under the description.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="destructive" />}>Delete repository</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogMedia variant="destructive">
                <TriangleAlertIcon />
              </AlertDialogMedia>
              <AlertDialogTitle>Delete lapis/react?</AlertDialogTitle>
              <AlertDialogDescription>
                This permanently deletes the repository. The following will be lost:
              </AlertDialogDescription>
            </AlertDialogHeader>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
              {LOSSES.slice(0, p.items).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep repository</AlertDialogCancel>
              <AlertDialogAction variant="destructive">Delete repository</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ),
      code: (p) =>
        jsx("AlertDialog", {}, [
          jsx("AlertDialogTrigger", { render: expr(`<Button variant="destructive" />`) }, "Delete repository"),
          jsx("AlertDialogContent", {}, [
            jsx("AlertDialogHeader", {}, [
              jsx("AlertDialogMedia", { variant: "destructive" }, "<TriangleAlertIcon />"),
              jsx("AlertDialogTitle", {}, "Delete lapis/react?"),
              jsx(
                "AlertDialogDescription",
                {},
                "This permanently deletes the repository. The following will be lost:"
              ),
            ]),
            jsx(
              "ul",
              { className: "flex list-disc flex-col gap-1 pl-5 text-sm" },
              LOSSES.slice(0, p.items).map((item) => jsx("li", {}, item))
            ),
            jsx("AlertDialogFooter", {}, [
              jsx("AlertDialogCancel", {}, "Keep repository"),
              jsx("AlertDialogAction", { variant: "destructive" }, "Delete repository"),
            ]),
          ]),
        ]),
    }),
    defineScenario({
      id: "async-action",
      name: "Async action",
      description: "A controlled dialog that stays open with a spinner while the action runs, then closes.",
      controls: [
        control.range("delay", "Simulated delay (ms)", 1500, {
          min: 500,
          max: 4000,
          step: 500,
          description: "Not a prop: how long the fake request takes.",
          propType: "—",
        }),
      ],
      render: (p) => <AsyncDeleteDemo key={p.delay} {...p} />,
      code: (p) =>
        [
          "const [open, setOpen] = useState(false)",
          "const [pending, setPending] = useState(false)",
          "",
          "async function handleDelete() {",
          "  setPending(true)",
          "  try {",
          `    await deleteBranch() // ~${p.delay}ms`,
          "    setOpen(false)",
          "  } finally {",
          "    setPending(false)",
          "  }",
          "}",
          "",
          jsx("AlertDialog", { open: expr("open"), onOpenChange: expr("(next) => !pending && setOpen(next)") }, [
            jsx("AlertDialogTrigger", { render: expr(`<Button variant="outline" />`) }, "Delete branch"),
            jsx("AlertDialogContent", {}, [
              jsx("AlertDialogHeader", {}, [
                jsx("AlertDialogTitle", {}, "Delete the feature/tokens branch?"),
                jsx(
                  "AlertDialogDescription",
                  {},
                  "The branch is deleted on the server. Open pull requests from it will be closed."
                ),
              ]),
              jsx("AlertDialogFooter", {}, [
                jsx("AlertDialogCancel", { disabled: expr("pending") }, "Cancel"),
                jsx(
                  "AlertDialogAction",
                  { variant: "destructive", disabled: expr("pending"), focusableWhenDisabled: true, onClick: expr("handleDelete") },
                  [`{pending && <Spinner data-icon="inline-start" aria-hidden="true" />}`, `{pending ? "Deleting…" : "Delete branch"}`]
                ),
              ]),
            ]),
          ]),
        ].join("\n"),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Enter / Space", action: "On the trigger, opens the dialog." },
      { key: "Tab / Shift+Tab", action: "Cycles focus between the buttons inside the dialog. Focus is trapped while it is open." },
      { key: "Escape", action: "Closes the dialog, the same as Cancel. In the Async action scenario it does nothing while the request runs." },
    ],
    aria: [
      "The popup has `role=\"alertdialog\"` and `aria-modal=\"true\"`.",
      "`aria-labelledby` and `aria-describedby` point to AlertDialogTitle and AlertDialogDescription.",
      "On open, focus moves into the popup (the first focusable element). On close, it returns to the trigger.",
      "Content outside the dialog is made inert, so screen readers can't reach it while it is open.",
    ],
    notes: [
      "WCAG 2.4.3 Focus Order: focus stays inside the dialog and returns to the trigger on close. Set `focusableWhenDisabled` on an action you disable while it runs, so it keeps focus. Don't unmount the trigger as part of the action, or focus has nowhere to go back to.",
      "WCAG 3.3.4 Error Prevention: use an alert dialog to confirm deletions and other irreversible actions, and say what will be lost.",
      "WCAG 2.1.2 No Keyboard Trap: Escape and Cancel provide a way out. If you block them while a request runs, unblock them when it succeeds or fails.",
      "WCAG 4.1.3 Status Messages: while an async action runs, disable both buttons and change the action label (\"Deleting…\"), so the state isn't conveyed by the spinner alone. Hide the Spinner with `aria-hidden`, or the button is named \"Loading Deleting…\".",
      "Keep the description short. Screen readers announce it along with the title when the dialog opens.",
    ],
  },
})
