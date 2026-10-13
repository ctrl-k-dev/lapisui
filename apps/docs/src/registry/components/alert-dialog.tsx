import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ctrl-k/lapis-react/components/alert-dialog"
import { Button } from "@ctrl-k/lapis-react/components/button"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

export const alertDialogDoc = defineComponent({
  slug: "alert-dialog",
  name: "Alert Dialog",
  description: "A modal dialog that interrupts the user to confirm an important or destructive action.",
  category: "Overlay",
  tags: ["confirm", "modal", "dialog", "delete", "destructive", "warning"],
  importPath: "@ctrl-k/lapis-react/components/alert-dialog",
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
  ],
  usage: [
    "Use only for decisions that need a response, such as deleting data or discarding unsaved changes. For other content, use Dialog.",
    "Always include `AlertDialogTitle` and `AlertDialogDescription`; the description should state the consequence.",
    "Label the action with a verb that names the result (\"Delete project\"), not \"OK\" or \"Yes\".",
    "Unlike Dialog, clicking the backdrop does not close it. The user must choose Cancel or the action.",
    "Render the trigger with `render={<Button />}` instead of nesting a button inside it.",
  ],
  anatomy: [
    { name: "AlertDialog", description: "Root. Controls the open state." },
    { name: "AlertDialogTrigger", description: "Opens the dialog. Use `render` to show it as a Button." },
    { name: "AlertDialogContent", description: "Portal, backdrop and popup. Accepts `size` (`default` | `sm`)." },
    { name: "AlertDialogHeader", description: "Holds the title, description and optional AlertDialogMedia." },
    { name: "AlertDialogTitle / AlertDialogDescription", description: "Give the dialog its accessible name and description." },
    { name: "AlertDialogFooter", description: "Action row. Holds AlertDialogCancel and AlertDialogAction." },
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
  ],
  a11y: {
    keyboard: [
      { key: "Enter / Space", action: "On the trigger, opens the dialog." },
      { key: "Tab / Shift+Tab", action: "Cycles focus between the buttons inside the dialog. Focus is trapped while it is open." },
      { key: "Escape", action: "Closes the dialog, the same as Cancel." },
    ],
    aria: [
      "The popup has `role=\"alertdialog\"` and `aria-modal=\"true\"`.",
      "`aria-labelledby` and `aria-describedby` point to AlertDialogTitle and AlertDialogDescription.",
      "On open, focus moves into the popup (the first focusable element). On close, it returns to the trigger.",
      "Content outside the dialog is made inert, so screen readers can't reach it while it is open.",
    ],
    notes: [
      "WCAG 2.4.3 Focus Order: focus stays inside the dialog and returns to the trigger on close. Don't unmount the trigger as part of the action, or focus has nowhere to go back to.",
      "WCAG 3.3.4 Error Prevention: use an alert dialog to confirm deletions and other irreversible actions, and say what will be lost.",
      "WCAG 2.1.2 No Keyboard Trap: Escape and Cancel always provide a way out.",
      "Keep the description short. Screen readers announce it along with the title when the dialog opens.",
    ],
  },
})
