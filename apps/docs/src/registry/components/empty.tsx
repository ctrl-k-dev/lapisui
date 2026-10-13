import {
  ArrowUpRightIcon,
  FolderOpenIcon,
  InboxIcon,
  KeyRoundIcon,
  MessageSquareIcon,
  PlusIcon,
  UserPlusIcon,
} from "lucide-react"

import { Avatar, AvatarFallback, AvatarGroup } from "@ctrl-k/lapis-react/components/avatar"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@ctrl-k/lapis-react/components/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@ctrl-k/lapis-react/components/empty"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const PEOPLE = [
  { initials: "AL", name: "Ada Lovelace" },
  { initials: "GH", name: "Grace Hopper" },
  { initials: "AT", name: "Alan Turing" },
] as const

export const emptyDoc = defineComponent({
  slug: "empty",
  name: "Empty",
  description: "A placeholder for views with no data yet, with an optional next step.",
  category: "Feedback",
  tags: ["empty state", "placeholder", "no results", "blank slate", "zero state"],
  importPath: "@ctrl-k/lapis-react/components/empty",
  imports: ["Empty", "EmptyHeader", "EmptyMedia", "EmptyTitle", "EmptyDescription", "EmptyContent"],
  usage: [
    "Use when a list, table or page has nothing to show, whether it's new or filtered down to zero results.",
    "Say why it's empty and what to do next. Put the primary action in `EmptyContent`.",
    "Use `EmptyMedia variant=\"icon\"` for a small icon tile, or the default variant for larger artwork.",
    "Add `className=\"border\"` for a dashed outline when the empty state sits inside a larger layout.",
    "Use Spinner or Skeleton for loading states, not Empty.",
    "Keep to one primary action. Put a secondary action next to it as an `outline` Button, and links to docs below as a `link` Button.",
    "Inside a Card, place Empty in `CardContent` so the card keeps its title and the empty state explains the missing content.",
    "For people-related states, put an Avatar or AvatarGroup in `EmptyMedia` (default variant) instead of an icon.",
  ],
  anatomy: [
    { name: "Empty", description: "Centered container." },
    { name: "EmptyHeader", description: "Groups the media, title and description." },
    { name: "EmptyMedia", description: "Icon or illustration. `variant`: `default` | `icon`." },
    { name: "EmptyTitle", description: "Short headline." },
    { name: "EmptyDescription", description: "Explanation; may contain links." },
    { name: "EmptyContent", description: "Actions or other content below the header." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Empty",
      description: "An empty project list with a call to action.",
      controls: [
        control.text("title", "Title", "No projects yet", {
          description: "Content of `EmptyTitle`.",
          propType: "ReactNode",
        }),
        control.text("description", "Description", "Create your first project to start organizing your work.", {
          description: "Content of `EmptyDescription`.",
          propType: "ReactNode",
        }),
        control.select("media", "Media variant", ["icon", "default"] as const, "icon", {
          description: "`EmptyMedia` variant. `icon` adds a muted tile behind the icon.",
          propType: `"default" | "icon"`,
        }),
        control.boolean("action", "Show action", true, {
          description: "Renders a Button in `EmptyContent`.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant={p.media}>
              <FolderOpenIcon />
            </EmptyMedia>
            <EmptyTitle>{p.title}</EmptyTitle>
            <EmptyDescription>{p.description}</EmptyDescription>
          </EmptyHeader>
          {p.action && (
            <EmptyContent>
              <Button>
                <PlusIcon data-icon="inline-start" />
                New project
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ),
      code: (p) =>
        jsx("Empty", { className: "border" }, [
          jsx("EmptyHeader", {}, [
            jsx("EmptyMedia", { variant: nd(p.media, "default") }, "<FolderOpenIcon />"),
            jsx("EmptyTitle", {}, p.title),
            jsx("EmptyDescription", {}, p.description),
          ]),
          p.action
            ? jsx("EmptyContent", {}, jsx("Button", {}, [`<PlusIcon data-icon="inline-start" />`, "New project"]))
            : null,
        ]),
    }),
    defineScenario({
      id: "actions",
      name: "With actions",
      description: "A primary and a secondary action, plus a link to documentation.",
      controls: [
        control.boolean("secondary", "Secondary action", true, {
          description: "Not a prop: adds an `outline` Button next to the primary action.",
          propType: "—",
        }),
        control.boolean("learnMore", "Learn more link", true, {
          description: "Not a prop: adds a `link` Button rendered as an anchor below the actions.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <KeyRoundIcon />
            </EmptyMedia>
            <EmptyTitle>No API keys</EmptyTitle>
            <EmptyDescription>
              API keys let your services call the Lapis API. Create one, or import keys from another workspace.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <div className="flex gap-2">
              <Button>Create API key</Button>
              {p.secondary && <Button variant="outline">Import keys</Button>}
            </div>
            {p.learnMore && (
              <Button variant="link" size="sm" render={<a href="#api-keys" />} nativeButton={false}>
                Learn more about API keys
                <ArrowUpRightIcon data-icon="inline-end" />
              </Button>
            )}
          </EmptyContent>
        </Empty>
      ),
      code: (p) =>
        jsx("Empty", {}, [
          jsx("EmptyHeader", {}, [
            jsx("EmptyMedia", { variant: "icon" }, "<KeyRoundIcon />"),
            jsx("EmptyTitle", {}, "No API keys"),
            jsx(
              "EmptyDescription",
              {},
              "API keys let your services call the Lapis API. Create one, or import keys from another workspace."
            ),
          ]),
          jsx("EmptyContent", {}, [
            jsx("div", { className: "flex gap-2" }, [
              jsx("Button", {}, "Create API key"),
              p.secondary ? jsx("Button", { variant: "outline" }, "Import keys") : null,
            ]),
            p.learnMore
              ? jsx(
                  "Button",
                  { variant: "link", size: "sm", render: expr(`<a href="#api-keys" />`), nativeButton: expr("false") },
                  ["Learn more about API keys", `<ArrowUpRightIcon data-icon="inline-end" />`]
                )
              : null,
          ]),
        ]),
    }),
    defineScenario({
      id: "in-card",
      name: "In a card",
      description: "An empty state filling the content area of a Card, with an optional dashed border.",
      controls: [
        control.boolean("bordered", "Bordered", true, {
          description: "Not a prop: adds `className=\"border\"` for a dashed outline (Empty sets `border-dashed`).",
          propType: "—",
        }),
        control.select("media", "Media variant", ["icon", "default"] as const, "icon", {
          description: "`EmptyMedia` variant. `default` renders the icon without a tile.",
          propType: `"default" | "icon"`,
        }),
      ],
      render: (p) => (
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Events from your team in the last 7 days.</CardDescription>
          </CardHeader>
          <CardContent>
            <Empty className={p.bordered ? "border" : undefined}>
              <EmptyHeader>
                <EmptyMedia variant={p.media}>
                  <InboxIcon />
                </EmptyMedia>
                <EmptyTitle>Nothing here yet</EmptyTitle>
                <EmptyDescription>Activity shows up when someone comments, deploys or changes settings.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ),
      code: (p) =>
        jsx("Card", { className: "w-full max-w-md" }, [
          jsx("CardHeader", {}, [
            jsx("CardTitle", {}, "Recent activity"),
            jsx("CardDescription", {}, "Events from your team in the last 7 days."),
          ]),
          jsx(
            "CardContent",
            {},
            jsx("Empty", { className: p.bordered ? "border" : undefined }, [
              jsx("EmptyHeader", {}, [
                jsx("EmptyMedia", { variant: nd(p.media, "default") }, "<InboxIcon />"),
                jsx("EmptyTitle", {}, "Nothing here yet"),
                jsx("EmptyDescription", {}, "Activity shows up when someone comments, deploys or changes settings."),
              ]),
            ])
          ),
        ]),
    }),
    defineScenario({
      id: "with-avatar",
      name: "With avatars",
      description: "Avatars as the media, for people-related empty states.",
      controls: [
        control.select("media", "Media", ["group", "single"] as const, "group", {
          description: "Not a prop: an `AvatarGroup` or a single large `Avatar` inside `EmptyMedia`.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia>
              {p.media === "group" ? (
                <AvatarGroup>
                  {PEOPLE.map((person) => (
                    <Avatar key={person.initials} size="lg">
                      <AvatarFallback title={person.name}>{person.initials}</AvatarFallback>
                    </Avatar>
                  ))}
                </AvatarGroup>
              ) : (
                <Avatar size="lg">
                  <AvatarFallback title="Ada Lovelace">AL</AvatarFallback>
                </Avatar>
              )}
            </EmptyMedia>
            <EmptyTitle>{p.media === "group" ? "No teammates yet" : "Ada is away"}</EmptyTitle>
            <EmptyDescription>
              {p.media === "group"
                ? "Invite people to this project so you can review and ship together."
                : "Ada hasn't been active for 3 days. Leave a message and she'll see it when she's back."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline">
              {p.media === "group" ? <UserPlusIcon data-icon="inline-start" /> : <MessageSquareIcon data-icon="inline-start" />}
              {p.media === "group" ? "Invite members" : "Leave a message"}
            </Button>
          </EmptyContent>
        </Empty>
      ),
      code: (p) => {
        const group = p.media === "group"
        return jsx("Empty", { className: "border" }, [
          jsx("EmptyHeader", {}, [
            jsx(
              "EmptyMedia",
              {},
              group
                ? jsx(
                    "AvatarGroup",
                    {},
                    PEOPLE.map((person) =>
                      jsx("Avatar", { size: "lg" }, jsx("AvatarFallback", { title: person.name }, person.initials))
                    )
                  )
                : jsx("Avatar", { size: "lg" }, jsx("AvatarFallback", { title: "Ada Lovelace" }, "AL"))
            ),
            jsx("EmptyTitle", {}, group ? "No teammates yet" : "Ada is away"),
            jsx(
              "EmptyDescription",
              {},
              group
                ? "Invite people to this project so you can review and ship together."
                : "Ada hasn't been active for 3 days. Leave a message and she'll see it when she's back."
            ),
          ]),
          jsx(
            "EmptyContent",
            {},
            jsx("Button", { variant: "outline" }, [
              group ? `<UserPlusIcon data-icon="inline-start" />` : `<MessageSquareIcon data-icon="inline-start" />`,
              group ? "Invite members" : "Leave a message",
            ])
          ),
        ])
      },
    }),
  ],
  a11y: {
    keyboard: [{ key: "Tab", action: "Moves focus to any actions in EmptyContent. Empty itself isn't focusable." }],
    aria: [
      "Empty renders plain `<div>`s with no implicit role.",
      "EmptyTitle is a `<div>`, not a heading. Put an `<h2>` (or the right level) inside it if it should appear in the heading outline.",
      "The icon in EmptyMedia is decorative; the title and description carry the meaning.",
    ],
    notes: [
      "WCAG 4.1.3 Status Messages: if the empty state appears after a search or filter, announce it (e.g. put the result count in a `role=\"status\"` region) so screen reader users know the results changed.",
      "WCAG 1.3.1 Info and Relationships: use a real heading for the title when the empty state replaces a page's main content.",
      "WCAG 1.4.3 Contrast: the description uses `text-muted-foreground`, which meets 4.5:1 on the background.",
      "Make the next step obvious: an empty state with no action leaves keyboard users with nothing to do.",
    ],
  },
})
