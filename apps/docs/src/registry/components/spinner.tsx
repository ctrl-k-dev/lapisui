import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@ctrl-k/lapis-react/components/empty"
import { Spinner } from "@ctrl-k/lapis-react/components/spinner"

import { control, defineComponent, defineScenario, jsx, nd } from "../define"

const SIZES = { sm: "size-4", md: "size-6", lg: "size-8" } as const

export const spinnerDoc = defineComponent({
  slug: "spinner",
  name: "Spinner",
  description: "An animated indicator for short, indeterminate waits.",
  category: "Feedback",
  tags: ["loading", "loader", "busy", "pending", "activity indicator"],
  importPath: "@ctrl-k/lapis",
  subpath: "spinner",
  imports: ["Spinner"],
  usage: [
    "Use for short waits with no known duration, such as a request in flight or a button submitting.",
    "Inside a Button, add `data-icon=\"inline-start\"` and set `disabled`; the button sizes the spinner, so don't add size classes there.",
    "Standalone, size it with `className=\"size-6\"` etc. and colour it with semantic text colours (`text-muted-foreground`).",
    "For content with a known layout use Skeleton; for measurable work use Progress.",
    "In a Badge, add `data-icon=\"inline-start\"`; the badge shrinks the spinner to 12px.",
    "For a whole area that is waiting, put the spinner in `EmptyMedia variant=\"icon\"` with a title and, for long tasks, a way to cancel.",
    "When visible text already describes the wait (\"Syncing\", an EmptyTitle), add `aria-hidden` to the spinner so it isn't announced twice.",
  ],
  anatomy: [
    { name: "Spinner", description: "A `Loader2Icon` SVG with `animate-spin`, `role=\"status\"` and `aria-label=\"Loading\"`. Sized `size-4` by default." },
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
        // Static strings so the size classes stay lint-checkable.
        const spinner = <Spinner className={p.size === "lg" ? "size-8" : p.size === "md" ? "size-6" : undefined} />
        return p.withLabel ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {spinner}
            Loading messages…
          </div>
        ) : (
          spinner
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
    defineScenario({
      id: "button",
      name: "In a button",
      description: "Loading state for a Button: a Spinner with `data-icon` plus `disabled`. Button has no loading prop.",
      controls: [
        control.select("variant", "Button variant", ["default", "secondary", "outline"] as const, "default", {
          description: "Not a Spinner prop: the Button's `variant`. The spinner inherits the text colour.",
          propType: "—",
        }),
        control.select("position", "Position", ["inline-start", "inline-end"] as const, "inline-start", {
          description: "`data-icon` on the Spinner, so the Button adjusts its padding.",
          propType: `"inline-start" | "inline-end"`,
        }),
        control.text("label", "Label", "Saving…", {
          description: "Not a prop: the button text while loading.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Button variant={p.variant} disabled>
          {p.position === "inline-start" && <Spinner data-icon="inline-start" />}
          {p.label}
          {p.position === "inline-end" && <Spinner data-icon="inline-end" />}
        </Button>
      ),
      code: (p) =>
        jsx("Button", { variant: nd(p.variant, "default"), disabled: true }, [
          p.position === "inline-start" ? `<Spinner data-icon="inline-start" />` : null,
          p.label,
          p.position === "inline-end" ? `<Spinner data-icon="inline-end" />` : null,
        ]),
    }),
    defineScenario({
      id: "badge",
      name: "In a badge",
      description: "A small inline status, such as a sync in progress. Badge sizes the spinner to 12px.",
      controls: [
        control.select("variant", "Badge variant", ["secondary", "outline", "default"] as const, "secondary", {
          description: "Not a Spinner prop: the Badge's `variant`.",
          propType: "—",
        }),
        control.text("label", "Label", "Syncing", {
          description: "Not a prop: badge text.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Badge variant={p.variant}>
          <Spinner data-icon="inline-start" aria-hidden="true" />
          {p.label}
        </Badge>
      ),
      code: (p) =>
        jsx("Badge", { variant: nd(p.variant, "default") }, [`<Spinner data-icon="inline-start" aria-hidden="true" />`, p.label]),
    }),
    defineScenario({
      id: "empty",
      name: "In an empty state",
      description: "A full-area wait, using Empty with the spinner as media and a way to cancel.",
      controls: [
        control.text("title", "Title", "Processing your export", {
          description: "Not a prop: `EmptyTitle` text.",
          propType: "—",
        }),
        control.boolean("cancel", "Cancel action", true, {
          description: "Not a prop: an `outline` Button to cancel the task.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Spinner aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{p.title}</EmptyTitle>
            <EmptyDescription>This can take a minute. You can leave this page; we'll email you when it's ready.</EmptyDescription>
          </EmptyHeader>
          {p.cancel && (
            <EmptyContent>
              <Button variant="outline" size="sm">
                Cancel
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ),
      code: (p) =>
        jsx("Empty", { className: "border" }, [
          jsx("EmptyHeader", {}, [
            jsx("EmptyMedia", { variant: "icon" }, `<Spinner aria-hidden="true" />`),
            jsx("EmptyTitle", {}, p.title),
            jsx(
              "EmptyDescription",
              {},
              "This can take a minute. You can leave this page; we'll email you when it's ready."
            ),
          ]),
          p.cancel ? jsx("EmptyContent", {}, jsx("Button", { variant: "outline", size: "sm" }, "Cancel")) : null,
        ]),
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
