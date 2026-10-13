import { Spinner } from "@ctrl-k/lapis-react/components/spinner"

import { control, defineComponent, defineScenario, jsx } from "../define"

const SIZES = { sm: "size-4", md: "size-6", lg: "size-8" } as const

export const spinnerDoc = defineComponent({
  slug: "spinner",
  name: "Spinner",
  description: "An animated indicator for short, indeterminate waits.",
  category: "Feedback",
  tags: ["loading", "loader", "busy", "pending", "activity indicator"],
  importPath: "@ctrl-k/lapis-react/components/spinner",
  imports: ["Spinner"],
  usage: [
    "Use for short waits with no known duration, such as a request in flight or a button submitting.",
    "Inside a Button, add `data-icon=\"inline-start\"` and set `disabled`; the button sizes the spinner, so don't add size classes there.",
    "Standalone, size it with `className=\"size-6\"` etc. and colour it with semantic text colours (`text-muted-foreground`).",
    "For content with a known layout use Skeleton; for measurable work use Progress.",
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Spinner",
      description: "A standalone spinner, optionally with a visible label.",
      controls: [
        control.select("size", "Size", ["sm", "md", "lg"] as const, "sm", {
          description: "Demo-only: maps to `size-4` (default), `size-6` or `size-8` via `className`.",
          propType: "—",
        }),
        control.boolean("withLabel", "With label", false, {
          description: "Shows visible text next to the spinner.",
          propType: "—",
        }),
      ],
      render: (p) => {
        const className = p.size === "sm" ? undefined : SIZES[p.size]
        return p.withLabel ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner className={className} />
            Loading messages…
          </div>
        ) : (
          <Spinner className={className} />
        )
      },
      code: (p) => {
        const spinner = jsx("Spinner", { className: p.size === "sm" ? undefined : SIZES[p.size] })
        return p.withLabel
          ? jsx("div", { className: "flex items-center gap-2 text-sm text-muted-foreground" }, [
              spinner,
              "Loading messages…",
            ])
          : spinner
      },
    }),
  ],
  a11y: {
    keyboard: [],
    aria: [
      "Renders an SVG with `role=\"status\"` and `aria-label=\"Loading\"`, so it is announced as a status message.",
      "Override the label for context with `aria-label=\"Saving changes\"`.",
      "When visible text already describes the wait, add `aria-hidden` to the spinner to avoid a double announcement.",
    ],
    notes: [
      "WCAG 2.3.3 Animation from Interactions: `animate-spin` keeps running under `prefers-reduced-motion`. Add `motion-reduce:animate-none` (or slow it down) if motion is a concern for your audience.",
      "WCAG 2.2.2 Pause, Stop, Hide: a spinner that runs for more than 5 seconds counts as moving content. For long tasks show Progress or a text status instead.",
      "WCAG 4.1.3 Status Messages: `role=\"status\"` announces politely when the spinner is inserted. Also announce the result (success or error) when it disappears.",
      "WCAG 1.4.11 Non-text Contrast: the spinner inherits `currentColor`. Avoid very light text colours that drop below 3:1 against the background.",
    ],
  },
})
