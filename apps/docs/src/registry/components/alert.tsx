import { CircleAlertIcon, InfoIcon, TriangleAlertIcon } from "lucide-react"

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
import { Button } from "@ctrl-k/lapis-react/components/button"

import { control, defineComponent, defineScenario, jsx, nd } from "../define"

const VARIANTS = ["default", "destructive"] as const

const variant = control.select("variant", "Variant", VARIANTS, "default", {
  description: "`destructive` colours the text and icon for errors and failures.",
})
const icon = control.boolean("icon", "Show icon", true, {
  description: "Not a prop: an svg placed as the first child gets its own column and is sized automatically.",
  propType: "—",
})

function iconFor(v: (typeof VARIANTS)[number]) {
  return v === "destructive"
    ? { Icon: CircleAlertIcon, name: "CircleAlertIcon" }
    : { Icon: InfoIcon, name: "InfoIcon" }
}

export const alertDoc = defineComponent({
  slug: "alert",
  name: "Alert",
  description: "A message in the page that draws attention to important information, a warning or an error.",
  category: "Feedback",
  tags: ["banner", "notice", "message", "error", "warning", "info"],
  importPath: "@ctrl-k/lapis",
  subpath: "alert",
  imports: ["Alert", "AlertTitle", "AlertDescription", "AlertAction"],
  usage: [
    "Use an Alert for persistent, in-page messages about the current context: a failed sync, an expiring trial, a form-level error. For transient confirmations (\"Saved\") use a [Toast](/components/toast).",
    "To point at a control and introduce something new or in beta, use a [Callout](/components/callout).",
    "Give every alert an `AlertTitle` that states the issue in a few words, and put details or next steps in `AlertDescription`.",
    "Use `variant=\"destructive\"` only for errors that block the user or report a failure. Don't use it for warnings that just need attention.",
    "Place an icon as the first child (no size classes). It sits in its own column next to the title and description.",
    "Put at most one small action in `AlertAction` (e.g. `size=\"xs\"` Button). For several actions, put them in the description or near the alert.",
    "Alert renders `role=\"alert\"`. Show it in response to something that just happened; don't render many alerts on page load.",
  ],
  anatomy: [
    { name: "Alert", description: "Root `<div role=\"alert\">`. Takes `variant`." },
    { name: "Icon (optional)", description: "A lucide icon as the first child, spanning both rows." },
    { name: "AlertTitle", description: "Short summary of the message." },
    { name: "AlertDescription", description: "Details and next steps. Links get an underline." },
    { name: "AlertAction (optional)", description: "Positioned top-right; holds a small Button." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Alert",
      description: "Title, description and an optional icon.",
      controls: [
        variant,
        control.text("title", "Title", "Heads up!", {
          description: "Content of `AlertTitle`.",
          propType: "ReactNode",
        }),
        control.text(
          "description",
          "Description",
          "You can add components to your app using the CLI.",
          {
            description: "Content of `AlertDescription`.",
            propType: "ReactNode",
          }
        ),
        icon,
      ],
      render: (p) => {
        const { Icon } = iconFor(p.variant)
        return (
          <Alert variant={p.variant} className="max-w-md">
            {p.icon && <Icon />}
            <AlertTitle>{p.title}</AlertTitle>
            <AlertDescription>{p.description}</AlertDescription>
          </Alert>
        )
      },
      code: (p) =>
        jsx("Alert", { variant: nd(p.variant, "default"), className: "max-w-md" }, [
          p.icon ? `<${iconFor(p.variant).name} />` : null,
          jsx("AlertTitle", {}, p.title),
          jsx("AlertDescription", {}, p.description),
        ]),
    }),
    defineScenario({
      id: "destructive",
      name: "Destructive",
      description: "Reports an error, with a list of what to fix.",
      controls: [
        control.text("title", "Title", "Your payment failed", {
          description: "Content of `AlertTitle`.",
          propType: "ReactNode",
        }),
        icon,
        control.boolean("list", "Show list", true, {
          description: "Not a prop: renders the description as a short list of causes.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Alert variant="destructive" className="max-w-md">
          {p.icon && <CircleAlertIcon />}
          <AlertTitle>{p.title}</AlertTitle>
          <AlertDescription>
            <p>Update your billing details to keep your workspace active.</p>
            {p.list && (
              <ul className="list-inside list-disc">
                <li>Check the card number and expiry date</li>
                <li>Make sure the billing address matches</li>
              </ul>
            )}
          </AlertDescription>
        </Alert>
      ),
      code: (p) =>
        jsx("Alert", { variant: "destructive", className: "max-w-md" }, [
          p.icon ? "<CircleAlertIcon />" : null,
          jsx("AlertTitle", {}, p.title),
          jsx("AlertDescription", {}, [
            "<p>Update your billing details to keep your workspace active.</p>",
            p.list
              ? jsx("ul", { className: "list-inside list-disc" }, [
                  "<li>Check the card number and expiry date</li>",
                  "<li>Make sure the billing address matches</li>",
                ])
              : null,
          ]),
        ]),
    }),
    defineScenario({
      id: "with-action",
      name: "With action",
      description: "A single follow-up action in the top-right corner.",
      controls: [
        variant,
        control.text("title", "Title", "Your trial ends in 3 days", {
          description: "Content of `AlertTitle`.",
          propType: "ReactNode",
        }),
        control.text("description", "Description", "Upgrade to keep access to all projects.", {
          description: "Content of `AlertDescription`.",
          propType: "ReactNode",
        }),
        control.text("action", "Action label", "Upgrade", {
          description: "Label of the Button inside `AlertAction`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Alert variant={p.variant} className="max-w-md">
          <TriangleAlertIcon />
          <AlertTitle>{p.title}</AlertTitle>
          <AlertDescription>{p.description}</AlertDescription>
          <AlertAction>
            <Button size="xs" variant={p.variant === "destructive" ? "destructive" : "default"}>
              {p.action}
            </Button>
          </AlertAction>
        </Alert>
      ),
      code: (p) =>
        jsx("Alert", { variant: nd(p.variant, "default"), className: "max-w-md" }, [
          "<TriangleAlertIcon />",
          jsx("AlertTitle", {}, p.title),
          jsx("AlertDescription", {}, p.description),
          jsx(
            "AlertAction",
            {},
            jsx(
              "Button",
              { size: "xs", variant: p.variant === "destructive" ? "destructive" : undefined },
              p.action
            )
          ),
        ]),
    }),
    defineScenario({
      id: "title-only",
      name: "Title only",
      description: "A compact one-line notice.",
      controls: [
        variant,
        control.text("title", "Title", "This project is read-only.", {
          description: "Content of `AlertTitle`.",
          propType: "ReactNode",
        }),
        icon,
      ],
      render: (p) => {
        const { Icon } = iconFor(p.variant)
        return (
          <Alert variant={p.variant} className="max-w-md">
            {p.icon && <Icon />}
            <AlertTitle>{p.title}</AlertTitle>
          </Alert>
        )
      },
      code: (p) =>
        jsx("Alert", { variant: nd(p.variant, "default"), className: "max-w-md" }, [
          p.icon ? `<${iconFor(p.variant).name} />` : null,
          jsx("AlertTitle", {}, p.title),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "The alert itself isn't focusable; Tab reaches links or the action button inside it." },
      { key: "Enter / Space", action: "Activates the button in `AlertAction`." },
    ],
    aria: [
      "Alert renders `role=\"alert\"`, an assertive live region. Screen readers interrupt the user to announce its content when it is inserted into the page.",
      "Alerts present on initial page load are usually not announced; the role only takes effect for content added or changed later.",
      "The icon is decorative (lucide icons render `aria-hidden=\"true\"`), so the title must say what kind of message it is, not just the colour or icon.",
      "`role` can be overridden because props are spread after it: pass `role=\"status\"` for polite, non-urgent announcements, or `role=\"note\"` for static notes that are part of the page from the start.",
    ],
    notes: [
      "WCAG 4.1.3 Status Messages: `role=\"alert\"` announces the message without moving focus. Use it for errors and time-sensitive warnings; use `role=\"status\"` for success or progress messages.",
      "Avoid alert fatigue: several `role=\"alert\"` regions inserted at once are read back-to-back and interrupt the user each time. Combine related messages into one alert.",
      "WCAG 1.4.1 Use of Color: `destructive` differs from `default` mainly by colour. Always pair it with a clear title (\"Payment failed\") and an icon.",
      "WCAG 1.4.3 Contrast: destructive description text is `text-destructive/90` on `bg-card`; check contrast if you theme `--destructive` lighter.",
      "WCAG 3.3.1 Error Identification: for form errors, a summary alert should name each failing field and link to it; keep inline `FieldError`s next to the fields too.",
      "Don't auto-dismiss alerts. If they must go away, give the user a close button and enough time (WCAG 2.2.1 Timing Adjustable).",
    ],
  },
})
