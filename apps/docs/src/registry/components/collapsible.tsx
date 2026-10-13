import { ChevronsUpDownIcon } from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@ctrl-k/lapis-react/components/collapsible"

import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const REPOS = ["lapis/tokens", "lapis/react", "lapis/docs"]

export const collapsibleDoc = defineComponent({
  slug: "collapsible",
  name: "Collapsible",
  description: "A single region of content that the user can show or hide.",
  category: "Layout",
  tags: ["disclosure", "expand", "collapse", "toggle", "show more"],
  importPath: "@ctrl-k/lapis-react/components/collapsible",
  imports: ["Collapsible", "CollapsibleTrigger", "CollapsibleContent"],
  usage: [
    "Use to hide secondary details, such as advanced options or the rest of a list, behind a toggle.",
    "Collapsible is unstyled: render the trigger as a Button with `render={<Button />}` and lay out the content yourself.",
    "Use `defaultOpen` for uncontrolled state, or `open` with `onOpenChange` to control it.",
    "Keep content that is visible either way outside `CollapsibleContent`.",
    "For several related sections, use Accordion.",
  ],
  anatomy: [
    { name: "Collapsible", description: "Root. Holds the open state." },
    { name: "CollapsibleTrigger", description: "Button that toggles the panel." },
    { name: "CollapsibleContent", description: "The panel that is shown or hidden." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Collapsible",
      description: "A list that shows one item and reveals the rest on demand.",
      controls: [
        control.boolean("defaultOpen", "Open by default", false, {
          description: "Whether the panel starts open (uncontrolled).",
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Prevents the trigger from toggling the panel.",
        }),
        control.text("title", "Heading", "3 repositories", {
          description: "Demo heading shown next to the trigger.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Collapsible
          key={String(p.defaultOpen)}
          defaultOpen={p.defaultOpen}
          disabled={p.disabled}
          className="flex w-72 flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium">{p.title}</span>
            <CollapsibleTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Toggle repositories" />}>
              <ChevronsUpDownIcon />
            </CollapsibleTrigger>
          </div>
          <div className="rounded-md border px-3 py-2 font-mono text-sm">{REPOS[0]}</div>
          <CollapsibleContent className="flex flex-col gap-2">
            {REPOS.slice(1).map((repo) => (
              <div key={repo} className="rounded-md border px-3 py-2 font-mono text-sm">
                {repo}
              </div>
            ))}
          </CollapsibleContent>
        </Collapsible>
      ),
      code: (p) => {
        const row = (repo: string) => jsx("div", { className: "rounded-md border px-3 py-2 font-mono text-sm" }, repo)
        return jsx(
          "Collapsible",
          { defaultOpen: p.defaultOpen, disabled: p.disabled, className: "flex w-72 flex-col gap-2" },
          [
            jsx("div", { className: "flex items-center justify-between gap-4" }, [
              jsx("span", { className: "text-sm font-medium" }, p.title),
              jsx(
                "CollapsibleTrigger",
                { render: expr(`<Button variant="ghost" size="icon-sm" aria-label="Toggle repositories" />`) },
                "<ChevronsUpDownIcon />"
              ),
            ]),
            row(REPOS[0]!),
            jsx("CollapsibleContent", { className: "flex flex-col gap-2" }, REPOS.slice(1).map(row)),
          ]
        )
      },
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Enter / Space", action: "Toggles the panel when the trigger has focus." },
      { key: "Tab", action: "Moves focus to the trigger, then into the panel's content when open." },
    ],
    aria: [
      "The trigger has `aria-expanded` and, while open, `aria-controls` pointing to the panel.",
      "The closed panel is removed from the DOM (or hidden), so assistive tech skips it.",
      "Icon-only triggers need an `aria-label`, as in this example.",
    ],
    notes: [
      "WCAG 4.1.2 Name, Role, Value: the expanded state is exposed via `aria-expanded`. Don't swap the trigger's label to show state.",
      "WCAG 2.4.7 Focus Visible: when the trigger is a Button, it gets the standard focus ring.",
      "WCAG 1.3.2 Meaningful Sequence: put CollapsibleContent right after its trigger in the DOM so reading order matches the visual order.",
      "Use `hiddenUntilFound` on CollapsibleContent if the hidden text should be findable with the browser's find-in-page.",
    ],
  },
})
