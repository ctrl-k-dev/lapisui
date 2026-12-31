import { Button } from "@ctrl-k/lapis-react/components/button"
import { toast } from "@ctrl-k/lapis-react/components/toast"

import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const TYPES = ["default", "success", "info", "warning", "error", "loading"] as const

function wait(ms: number, fail: boolean) {
  return new Promise<{ name: string }>((resolve, reject) =>
    setTimeout(() => (fail ? reject(new Error("Network error")) : resolve({ name: "report.pdf" })), ms)
  )
}

function onClickCode(body: string[]) {
  return expr(`() => {\n${body.map((l) => "  " + l).join("\n")}\n}`)
}

export const toastDoc = defineComponent({
  slug: "toast",
  name: "Toast",
  description: "A brief, non-blocking notification that appears in a corner. Confirmations dismiss themselves; errors and toasts with an action stay until closed.",
  category: "Feedback",
  tags: ["notification", "snackbar", "alert", "message", "feedback", "sonner"],
  importPath: "@ctrl-k/lapis",
  subpath: "toast",
  imports: ["toast", "Toaster"],
  usage: [
    "Mount `<Toaster />` once near the app root, then call `toast.add({ title, description, type })` from anywhere.",
    "Use for confirmations and background events (\"Changes saved\", \"Upload failed\"). Errors that block a task belong inline or in an Alert. A new feature belongs in a [Callout](/components/callout), which points at its control and stays until dismissed.",
    "`type` picks the icon: `success`, `info`, `warning`, `error` or `loading`. `toast.promise()` drives loading → success/error from a promise.",
    "Toasts close after 5 seconds by default, except `type: \"error\"` and toasts with `actionProps`, which stay until closed. The `timeout` prop on `Toaster` changes the 5 seconds; a `timeout` on the toast itself always wins (`0` keeps it open).",
    "Use `priority: \"high\"` only for urgent messages.",
    "`toast.add` returns an id; use `toast.update(id, …)` or `toast.close(id)` to change or dismiss it.",
    "Add a button with `actionProps: { children, onClick }` (for example Undo). The toast stays open after the action runs, so close it in `onClick` with `toast.close(id)`.",
    "`toast.promise(promise, { loading, success, error })` returns the original promise; `success` and `error` can be functions of the result or error. Handle the rejection yourself.",
    "There is no position prop: `Toaster` stacks toasts in the bottom-right corner (bottom-centre on small screens).",
  ],
  anatomy: [
    { name: "Toaster", description: "Provider plus portalled viewport that renders the toast stack. Mount once." },
    { name: "toast", description: "Global manager: `add`, `update`, `close` and `promise`." },
    { name: "Toast / ToastContent / ToastTitle / ToastDescription / ToastAction / ToastClose", description: "Parts used by the Toaster. Exported for building a custom toast list." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Toast",
      description: "A button that adds a toast to the global Toaster.",
      controls: [
        control.select("type", "Type", TYPES, "success", {
          description: "Toast type. Controls the leading icon; `default` shows none.",
          propType: "string",
        }),
        control.text("title", "Title", "Changes saved", {
          description: "Title passed to `toast.add`.",
          propType: "ReactNode",
        }),
        control.text("description", "Description", "Your profile has been updated.", {
          description: "Description passed to `toast.add`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Button
          variant="outline"
          onClick={() =>
            toast.add({
              title: p.title,
              description: p.description || undefined,
              type: p.type === "default" ? undefined : p.type,
            })
          }
        >
          Show toast
        </Button>
      ),
      code: (p) => {
        const options = [
          `title: ${JSON.stringify(p.title)}`,
          p.description ? `description: ${JSON.stringify(p.description)}` : null,
          p.type === "default" ? null : `type: ${JSON.stringify(p.type)}`,
        ].filter(Boolean)
        return jsx(
          "Button",
          {
            variant: "outline",
            onClick: expr(
              `() =>\n  toast.add({\n${options.map((o) => `    ${o},`).join("\n")}\n  })`
            ),
          },
          "Show toast"
        )
      },
    }),
    defineScenario({
      id: "with-action",
      name: "With action",
      description: "An undo action via `actionProps`. The toast stays until dismissed so there is time to use it.",
      controls: [
        control.text("actionLabel", "Action label", "Undo", {
          description: "Children of `actionProps`, rendered as the toast's action button.",
          propType: "ReactNode",
        }),
        control.number("timeout", "Timeout (ms)", 0, {
          min: 0,
          step: 1000,
          description: "Auto-dismiss delay passed to `toast.add`. `0` keeps the toast open until it is closed, the default for a toast with an action.",
          propType: "number",
        }),
      ],
      render: (p) => (
        <Button
          variant="outline"
          onClick={() => {
            const id = toast.add({
              title: "Message archived",
              description: "Moved to Archive.",
              timeout: p.timeout,
              actionProps: {
                children: p.actionLabel,
                onClick: () => {
                  toast.close(id)
                  toast.add({ title: "Message restored", type: "success" })
                },
              },
            })
          }}
        >
          Archive message
        </Button>
      ),
      code: (p) =>
        jsx(
          "Button",
          {
            variant: "outline",
            onClick: onClickCode([
              "const id = toast.add({",
              `  title: "Message archived",`,
              `  description: "Moved to Archive.",`,
              ...(p.timeout ? [`  timeout: ${p.timeout},`] : []),
              "  actionProps: {",
              `    children: ${JSON.stringify(p.actionLabel)},`,
              "    onClick: () => {",
              "      toast.close(id)",
              `      toast.add({ title: "Message restored", type: "success" })`,
              "    },",
              "  },",
              "})",
            ]),
          },
          "Archive message"
        ),
    }),
    defineScenario({
      id: "promise",
      name: "Promise",
      description: "`toast.promise` shows a loading toast, then updates it to success or error when the promise settles.",
      controls: [
        control.boolean("fail", "Reject the promise", false, {
          description: "Not a prop: makes the simulated upload fail so you can see the error state.",
          propType: "—",
        }),
        control.range("delay", "Delay (ms)", 2000, {
          min: 500,
          max: 5000,
          step: 500,
          description: "Not a prop: how long the simulated upload takes.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Button
          variant="outline"
          onClick={() => {
            toast
              .promise(wait(p.delay, p.fail), {
                loading: { title: "Uploading…", description: "report.pdf" },
                success: (file) => ({ title: "Upload complete", description: `${file.name} is ready to share.` }),
                error: (error: Error) => ({ title: "Upload failed", description: error.message }),
              })
              .catch(() => {})
          }}
        >
          Upload file
        </Button>
      ),
      code: (p) =>
        [
          `// uploadFile() resolves with { name } after ~${p.delay}ms${p.fail ? " (and rejects in this demo)" : ""}`,
          jsx(
            "Button",
            {
              variant: "outline",
              onClick: onClickCode([
                "toast.promise(uploadFile(), {",
                `  loading: { title: "Uploading…", description: "report.pdf" },`,
                "  success: (file) => ({ title: \"Upload complete\", description: `${file.name} is ready to share.` }),",
                `  error: (error) => ({ title: "Upload failed", description: error.message }),`,
                "})",
              ]),
            },
            "Upload file"
          ),
        ].join("\n"),
    }),
    defineScenario({
      id: "high-priority",
      name: "High priority error",
      description: "An urgent error with `priority: \"high\"`, announced assertively. Like every error, it stays open until dismissed.",
      controls: [
        control.select("priority", "Priority", ["low", "high"] as const, "high", {
          description: "`high` uses `role=\"alertdialog\"` and an assertive announcement; `low` (default) is announced politely.",
          propType: `"low" | "high"`,
        }),
        control.text("title", "Title", "Payment failed", {
          description: "Title passed to `toast.add`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Button
          variant="destructive"
          onClick={() =>
            toast.add({
              title: p.title,
              description: "Your card was declined. Update your billing details to keep your plan.",
              type: "error",
              priority: p.priority,
            })
          }
        >
          Simulate failed payment
        </Button>
      ),
      code: (p) =>
        jsx(
          "Button",
          {
            variant: "destructive",
            onClick: expr(
              [
                "() =>",
                "  toast.add({",
                `    title: ${JSON.stringify(p.title)},`,
                `    description: "Your card was declined. Update your billing details to keep your plan.",`,
                `    type: "error",`,
                p.priority === "low" ? null : `    priority: "high",`,
                "  })",
              ]
                .filter(Boolean)
                .join("\n")
            ),
          },
          "Simulate failed payment"
        ),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "F6", action: "Moves focus to the toast viewport (landmark) and pauses all timers." },
      { key: "Tab / Shift + Tab", action: "Moves between toasts and their action and close buttons. Shift + Tab from the viewport returns focus to where it was." },
      { key: "Escape", action: "Dismisses the focused toast." },
    ],
    aria: [
      "The viewport is a `role=\"region\"` landmark labelled \"Notifications\" (translate it with `label` on `Toaster`, and the × buttons with `closeLabel`) with `aria-live=\"polite\"`, so new toasts are announced without interrupting.",
      "Each toast renders `role=\"dialog\"` (non-modal), labelled by its title and described by its description.",
      "`priority: \"high\"` toasts use `role=\"alertdialog\"` and are also announced assertively via a hidden `role=\"alert\"` element.",
      "The close button is labelled \"Close toast\"; type icons are `aria-hidden`.",
      "The toast sets `aria-hidden` on the close button until the stack is expanded (hover or F6) or the button itself has focus, and on a `priority: \"high\"` toast until it is focused. This is intentional: the content is already announced through the live region or the assertive `role=\"alert\"` copy, so screen readers don't hear the controls twice. Focusing via F6 or Tab removes `aria-hidden`, so the controls are never focused while hidden.",
    ],
    notes: [
      "WCAG 2.2.1 Timing Adjustable: errors and toasts with an action have no time limit by default. Other toasts close after 5s, so only use them for information the user can also find on the page. Timers pause on hover, on focus (F6) and when the window loses focus, but pausing alone doesn't satisfy this criterion. Setting a `timeout` on an error or an action brings the time limit back.",
      "WCAG 4.1.3 Status Messages: toasts are announced through the polite live region without moving focus. Don't put the only copy of important information in a toast.",
      "WCAG 2.4.7 Focus Visible: after F6, every toast in the region shows the focus ring; Tab then moves the ring to one toast.",
      "WCAG 2.1.1 Keyboard: actions inside toasts are reachable with F6 then Tab. Make sure the same action is available elsewhere, since a user may close the toast first.",
      "WCAG 2.2.1 Timing Adjustable: `toast.promise` and `type: \"loading\"` toasts don't auto-dismiss while loading; a success update then starts the normal timer, and an error stays open.",
      "WCAG 2.3.3 Animation from Interactions: toasts slide and scale in. Consider reducing transforms under `prefers-reduced-motion`.",
    ],
  },
})
