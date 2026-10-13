import { FolderOpenIcon, PlusIcon } from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@ctrl-k/lapis-react/components/empty"

import { control, defineComponent, defineScenario, jsx, nd } from "../define"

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
