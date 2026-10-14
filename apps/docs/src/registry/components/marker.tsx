import { HistoryIcon, LockIcon, UserPlusIcon } from "lucide-react"

import { Bubble, BubbleContent } from "@ctrl-k/lapis-react/components/bubble"
import { Marker, MarkerContent, MarkerIcon } from "@ctrl-k/lapis-react/components/marker"
import { Message, MessageContent } from "@ctrl-k/lapis-react/components/message"

import { control, defineComponent, defineScenario, expr, indent, jsx, nd } from "../define"

const VARIANTS = ["default", "separator", "border"] as const

const variant = control.select("variant", "Variant", VARIANTS, "default", {
  description:
    "`default` is a plain row, `separator` centres the label between two rules, `border` adds a bottom border.",
})

export const markerDoc = defineComponent({
  slug: "marker",
  name: "Marker",
  description: "A system note or labelled divider inside a conversation, such as a date or a join event.",
  category: "Chat",
  tags: ["chat", "system message", "divider", "date", "separator", "event", "status line", "conversation"],
  importPath: "@ctrl-k/lapis",
  subpath: "marker",
  imports: ["Marker", "MarkerIcon", "MarkerContent", "markerVariants"],
  usage: [
    "Use Marker for lines that belong to the conversation but are not said by anyone: date dividers (\"Today\"), events (\"Sarah joined the conversation\") and state changes (\"Conversation summarized\").",
    "Use `variant=\"separator\"` for date and section dividers instead of a `Separator` with a centred span. Use `default` for event lines and `border` for a heading-like row above a block.",
    "Put the label in `MarkerContent` and an optional leading icon in `MarkerIcon`. The icon is decorative, so the text must carry the meaning on its own.",
    "Inside a `MessageScroller`, wrap each Marker in its own `MessageScrollerItem`, like a message.",
    "Links inside `MarkerContent` are underlined automatically. Keep them short and descriptive (\"View summary\", not \"click here\").",
    "Use `render` to change the element, for example `render={<time dateTime=\"2026-10-13\" />}` for a date divider or `render={<li />}` inside a list.",
  ],
  anatomy: [
    { name: "Marker", description: "Root row. Renders a `<div>` by default; `render` swaps the element. `variant` sets the divider style." },
    { name: "MarkerIcon", description: "Optional leading icon wrapper. Always `aria-hidden=\"true\"`." },
    { name: "MarkerContent", description: "The label text. In the `separator` variant it is centred between the rules." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Marker",
      description: "A system note, with or without an icon, in any variant.",
      controls: [
        variant,
        control.boolean("icon", "Show icon", true, {
          description: "Adds a decorative `MarkerIcon`.",
          propType: "—",
        }),
        control.text("children", "Label", "Sarah joined the conversation", {
          description: "Content of `MarkerContent`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-md">
          <Marker variant={p.variant}>
            {p.icon && (
              <MarkerIcon>
                <UserPlusIcon />
              </MarkerIcon>
            )}
            <MarkerContent>{p.children}</MarkerContent>
          </Marker>
        </div>
      ),
      code: (p) =>
        jsx("Marker", { variant: nd(p.variant, "default") }, [
          p.icon ? jsx("MarkerIcon", {}, "<UserPlusIcon />") : null,
          jsx("MarkerContent", {}, p.children),
        ]),
    }),
    defineScenario({
      id: "date-divider",
      name: "Date divider",
      description: "A centred label between two rules, rendered as a `<time>` element.",
      controls: [
        control.text("children", "Label", "Today", { propType: "ReactNode" }),
        control.boolean("asTime", "Render as <time>", true, {
          description: "Uses `render={<time dateTime=\"…\" />}` so the date is machine readable.",
          propType: "ReactElement",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-md">
          <Marker variant="separator" render={p.asTime ? <time dateTime="2026-10-13" /> : undefined}>
            <MarkerContent>{p.children}</MarkerContent>
          </Marker>
        </div>
      ),
      code: (p) =>
        jsx(
          "Marker",
          {
            variant: "separator",
            render: p.asTime ? expr(`<time dateTime="2026-10-13" />`) : undefined,
          },
          jsx("MarkerContent", {}, p.children)
        ),
    }),
    defineScenario({
      id: "in-thread",
      name: "In a thread",
      description: "Markers between messages: a date divider and a system note with a link.",
      controls: [
        control.select("noteVariant", "Note variant", VARIANTS, "default", {
          description: "Variant of the system note between the messages.",
          propType: "—",
        }),
        control.boolean("link", "Show link", true, {
          description: "Adds an inline link to `MarkerContent`.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <div className="flex w-full max-w-md flex-col gap-4">
          <Marker variant="separator" render={<time dateTime="2026-10-12" />}>
            <MarkerContent>Yesterday</MarkerContent>
          </Marker>
          <Message align="end">
            <MessageContent>
              <Bubble>
                <BubbleContent>
                  <span className="sr-only">You said: </span>
                  Can you summarize the launch thread?
                </BubbleContent>
              </Bubble>
            </MessageContent>
          </Message>
          <Marker variant={p.noteVariant}>
            <MarkerIcon>
              <HistoryIcon />
            </MarkerIcon>
            <MarkerContent>
              Earlier messages were summarized.{" "}
              {p.link && <a href="#summary">View summary</a>}
            </MarkerContent>
          </Marker>
          <Marker variant={p.noteVariant}>
            <MarkerIcon>
              <LockIcon />
            </MarkerIcon>
            <MarkerContent>Only you can see this conversation</MarkerContent>
          </Marker>
        </div>
      ),
      code: (p) => {
        const v = p.noteVariant === "default" ? "" : ` variant="${p.noteVariant}"`
        return `<Marker variant="separator" render={<time dateTime="2026-10-12" />}>
  <MarkerContent>Yesterday</MarkerContent>
</Marker>
<Message align="end">
  <MessageContent>
    <Bubble>
      <BubbleContent>
        <span className="sr-only">You said: </span>
        Can you summarize the launch thread?
      </BubbleContent>
    </Bubble>
  </MessageContent>
</Message>
<Marker${v}>
  <MarkerIcon>
    <HistoryIcon />
  </MarkerIcon>
  <MarkerContent>
${indent(p.link ? `Earlier messages were summarized.{" "}\n<a href="#summary">View summary</a>` : "Earlier messages were summarized.", 2)}
  </MarkerContent>
</Marker>
<Marker${v}>
  <MarkerIcon>
    <LockIcon />
  </MarkerIcon>
  <MarkerContent>Only you can see this conversation</MarkerContent>
</Marker>`
      },
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves focus to a link inside `MarkerContent`, if there is one. The Marker itself is not focusable." },
    ],
    aria: [
      "Marker renders a plain `<div>` with no role, so screen readers read its text in reading order. It is not a `separator`: that role hides its content from assistive technology, so the label would be lost.",
      "The rules in the `separator` variant and the `border` variant are drawn with CSS (`::before`/`::after` and `border-bottom`) and are not exposed to assistive technology.",
      "`MarkerIcon` sets `aria-hidden=\"true\"`, so icons are never announced. The text in `MarkerContent` must make sense alone.",
      "Inside a `MessageScrollerContent` (`role=\"log\"`, `aria-relevant=\"additions\"`), a newly added Marker is announced like a new message, which suits events such as \"Sarah joined the conversation\".",
      "Render date dividers as `<time dateTime=\"…\">` via `render` so the date is machine readable.",
    ],
    notes: [
      "WCAG 1.4.3 Contrast: the label uses `text-muted-foreground`, which meets 4.5:1 against `--background` and `--card` in both themes. Don't lighten it further.",
      "WCAG 1.4.1 Use of Color: links inside the content are underlined, not just coloured.",
      "WCAG 1.3.1 Info and Relationships: if a date divider starts a section that users need to jump to, add a visually hidden heading rather than giving the Marker a heading role on every date.",
      "Don't use a Marker for errors that need action. Show them in the message with a `destructive` Bubble or an Alert so they get the right emphasis.",
    ],
  },
})
