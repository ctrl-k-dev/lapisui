import { Button } from "@ctrl-k/lapis-react/components/button"
import { toast } from "@ctrl-k/lapis-react/components/toast"

import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const TYPES = ["default", "success", "info", "warning", "error", "loading"] as const

export const toastDoc = defineComponent({
  slug: "toast",
  name: "Toast",
  description: "A brief, non-blocking notification that appears in a corner and dismisses itself.",
  category: "Feedback",
  tags: ["notification", "snackbar", "alert", "message", "feedback", "sonner"],
  importPath: "@ctrl-k/lapis-react/components/toast",
  imports: ["toast", "Toaster"],
  usage: [
    "Mount `<Toaster />` once near the app root, then call `toast.add({ title, description, type })` from anywhere.",
    "Use for confirmations and background events (\"Changes saved\", \"Upload failed\"). Errors that block a task belong inline or in an Alert.",
    "`type` picks the icon: `success`, `info`, `warning`, `error` or `loading`. `toast.promise()` drives loading → success/error from a promise.",
    "Toasts close after 5 seconds by default. Pass `timeout: 0` for messages users must act on, and `priority: \"high\"` only for urgent ones.",
    "`toast.add` returns an id; use `toast.update(id, …)` or `toast.close(id)` to change or dismiss it.",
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
  ],
  a11y: {
    keyboard: [
      { key: "F6", action: "Moves focus to the toast viewport (landmark) and pauses all timers." },
      { key: "Tab / Shift + Tab", action: "Moves between toasts and their action and close buttons. Shift + Tab from the viewport returns focus to where it was." },
      { key: "Escape", action: "Dismisses the focused toast." },
    ],
    aria: [
      "The viewport is a `role=\"region\"` landmark labelled \"Notifications\" with `aria-live=\"polite\"`, so new toasts are announced without interrupting.",
      "Each toast renders `role=\"dialog\"` (non-modal), labelled by its title and described by its description.",
      "`priority: \"high\"` toasts use `role=\"alertdialog\"` and are also announced assertively via a hidden `role=\"alert\"` element.",
      "The close button is labelled \"Close toast\"; type icons are `aria-hidden`.",
    ],
    notes: [
      "WCAG 2.2.1 Timing Adjustable: toasts auto-dismiss after 5s, but timers pause on hover, on focus (F6) and when the window loses focus. Use `timeout: 0` for anything with an action.",
      "WCAG 4.1.3 Status Messages: toasts are announced through the polite live region without moving focus. Don't put the only copy of important information in a toast.",
      "WCAG 2.1.1 Keyboard: actions inside toasts are reachable with F6 then Tab. Make sure the same action is available elsewhere, since a toast may disappear before a user gets there.",
      "WCAG 2.3.3 Animation from Interactions: toasts slide and scale in. Consider reducing transforms under `prefers-reduced-motion`.",
    ],
  },
})
