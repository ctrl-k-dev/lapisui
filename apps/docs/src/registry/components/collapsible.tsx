import { useId, useState } from "react"
import { ChevronsUpDownIcon } from "lucide-react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@ctrl-k/lapis-react/components/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleIndicator,
  CollapsibleTrigger,
} from "@ctrl-k/lapis-react/components/collapsible"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@ctrl-k/lapis-react/components/field"
import { Input } from "@ctrl-k/lapis-react/components/input"
import { Switch } from "@ctrl-k/lapis-react/components/switch"

import { control, defineComponent, defineScenario, expr, jsx } from "../define"

const REPOS = ["lapis/tokens", "lapis/react", "lapis/docs"]

function AdvancedSettingsCard(p: { defaultOpen: boolean; keepMounted: boolean }) {
  const id = useId()
  return (
    <Card className="w-80">
      <CardHeader>
        <CardTitle>Create webhook</CardTitle>
        <CardDescription>We send a POST request to this URL for every event.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Field>
          <FieldLabel htmlFor={`${id}-url`}>Payload URL</FieldLabel>
          <Input id={`${id}-url`} type="url" placeholder="https://example.com/hooks" />
        </Field>
        <Collapsible defaultOpen={p.defaultOpen} className="flex flex-col gap-4">
          <CollapsibleTrigger
            render={<Button variant="ghost" size="sm" className="-mx-2 self-start" />}
          >
            Advanced settings
            <CollapsibleIndicator />
          </CollapsibleTrigger>
          <CollapsibleContent keepMounted={p.keepMounted}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor={`${id}-secret`}>Secret</FieldLabel>
                <Input id={`${id}-secret`} type="password" autoComplete="off" />
                <FieldDescription>Used to sign each payload.</FieldDescription>
              </Field>
              <Field orientation="horizontal">
                <Switch id={`${id}-ssl`} defaultChecked />
                <FieldLabel htmlFor={`${id}-ssl`}>Verify SSL certificates</FieldLabel>
              </Field>
            </FieldGroup>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
      <CardFooter>
        <Button className="w-full">Add webhook</Button>
      </CardFooter>
    </Card>
  )
}

function ControlledDemo(p: { open: boolean }) {
  const [open, setOpen] = useState(p.open)
  return (
    <div className="flex w-80 flex-col gap-3">
      <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col gap-2 rounded-lg border p-3">
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm font-medium">Order #4120</span>
          <CollapsibleTrigger render={<Button variant="outline" size="sm" />}>
            {open ? "Hide details" : "Show details"}
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent>
          <dl className="grid grid-cols-2 gap-1 text-sm">
            <dt className="text-muted-foreground">Status</dt>
            <dd>Shipped</dd>
            <dt className="text-muted-foreground">Carrier</dt>
            <dd>DHL Express</dd>
            <dt className="text-muted-foreground">Arrives</dt>
            <dd>Thursday</dd>
          </dl>
        </CollapsibleContent>
      </Collapsible>
      <p className="text-sm text-muted-foreground">
        State: <span className="font-medium text-foreground">{open ? "open" : "closed"}</span>
      </p>
    </div>
  )
}

export const collapsibleDoc = defineComponent({
  slug: "collapsible",
  name: "Collapsible",
  description: "A single region of content that the user can show or hide.",
  category: "Layout",
  tags: ["disclosure", "expand", "collapse", "toggle", "show more"],
  importPath: "@ctrl-k/lapis",
  subpath: "collapsible",
  imports: ["Collapsible", "CollapsibleTrigger", "CollapsibleContent", "CollapsibleIndicator"],
  usage: [
    "Use to hide secondary details, such as advanced options or the rest of a list, behind a toggle.",
    "Collapsible is unstyled: render the trigger as a Button with `render={<Button />}` and lay out the content yourself.",
    "Use `defaultOpen` for uncontrolled state, or `open` with `onOpenChange` to control it.",
    "Keep content that is visible either way outside `CollapsibleContent`.",
    "A trigger with a text label (\"Advanced settings\") needs no `aria-label`. Put a `CollapsibleIndicator` after the label: a chevron that turns up while the panel is open, also when the trigger renders a Button.",
    "Closed panels unmount by default, so form fields inside lose their state. Set `keepMounted` on CollapsibleContent if values must survive closing or be submitted with the form.",
    "For several related sections, use Accordion.",
  ],
  anatomy: [
    { name: "Collapsible", description: "Root. Holds the open state." },
    { name: "CollapsibleTrigger", description: "Button that toggles the panel. Gets `data-panel-open` while open." },
    { name: "CollapsibleContent", description: "The panel that is shown or hidden. Takes `keepMounted` and `hiddenUntilFound`." },
    { name: "CollapsibleIndicator", description: "Chevron inside the trigger (`aria-hidden`, `data-icon=\"inline-end\"`). Rotates while the trigger has `data-panel-open`; no animation with reduced motion." },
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
    defineScenario({
      id: "in-card",
      name: "Advanced settings",
      description: "Optional form fields tucked into a card behind a text trigger with a `CollapsibleIndicator`.",
      controls: [
        control.boolean("defaultOpen", "Open by default", true, {
          description: "Whether the panel starts open (uncontrolled). Set on `Collapsible`.",
        }),
        control.boolean("keepMounted", "Keep mounted", false, {
          description: "Set on `CollapsibleContent`. Keeps the closed panel in the DOM (hidden), so field values and state survive closing.",
        }),
      ],
      render: (p) => <AdvancedSettingsCard key={`${p.defaultOpen}-${p.keepMounted}`} {...p} />,
      code: (p) =>
        jsx("Card", { className: "w-80" }, [
          jsx("CardHeader", {}, [
            "<CardTitle>Create webhook</CardTitle>",
            "<CardDescription>We send a POST request to this URL for every event.</CardDescription>",
          ]),
          jsx("CardContent", { className: "flex flex-col gap-4" }, [
            jsx("Field", {}, [
              `<FieldLabel htmlFor="url">Payload URL</FieldLabel>`,
              `<Input id="url" type="url" placeholder="https://example.com/hooks" />`,
            ]),
            jsx("Collapsible", { defaultOpen: p.defaultOpen, className: "flex flex-col gap-4" }, [
              jsx(
                "CollapsibleTrigger",
                { render: expr(`<Button variant="ghost" size="sm" className="-mx-2 self-start" />`) },
                ["Advanced settings", "<CollapsibleIndicator />"]
              ),
              jsx(
                "CollapsibleContent",
                { keepMounted: p.keepMounted },
                jsx("FieldGroup", {}, [
                  jsx("Field", {}, [
                    `<FieldLabel htmlFor="secret">Secret</FieldLabel>`,
                    `<Input id="secret" type="password" autoComplete="off" />`,
                    "<FieldDescription>Used to sign each payload.</FieldDescription>",
                  ]),
                  jsx("Field", { orientation: "horizontal" }, [
                    `<Switch id="ssl" defaultChecked />`,
                    `<FieldLabel htmlFor="ssl">Verify SSL certificates</FieldLabel>`,
                  ]),
                ])
              ),
            ]),
          ]),
          jsx("CardFooter", {}, `<Button className="w-full">Add webhook</Button>`),
        ]),
    }),
    defineScenario({
      id: "controlled",
      name: "Controlled",
      description: "`open` and `onOpenChange` keep the state in React, so the trigger label and other UI can follow it.",
      controls: [
        control.boolean("open", "Open", true, {
          description: "Controlled open state. Pair with `onOpenChange`. Here it sets the initial `useState` value.",
        }),
      ],
      render: (p) => <ControlledDemo key={String(p.open)} {...p} />,
      code: (p) =>
        [
          `const [open, setOpen] = useState(${p.open})`,
          "",
          jsx("div", { className: "flex w-80 flex-col gap-3" }, [
            jsx(
              "Collapsible",
              {
                open: expr("open"),
                onOpenChange: expr("setOpen"),
                className: "flex flex-col gap-2 rounded-lg border p-3",
              },
              [
                jsx("div", { className: "flex items-center justify-between gap-4" }, [
                  `<span className="text-sm font-medium">Order #4120</span>`,
                  jsx(
                    "CollapsibleTrigger",
                    { render: expr(`<Button variant="outline" size="sm" />`) },
                    `{open ? "Hide details" : "Show details"}`
                  ),
                ]),
                jsx(
                  "CollapsibleContent",
                  {},
                  jsx("dl", { className: "grid grid-cols-2 gap-1 text-sm" }, [
                    `<dt className="text-muted-foreground">Status</dt>`,
                    "<dd>Shipped</dd>",
                    `<dt className="text-muted-foreground">Carrier</dt>`,
                    "<dd>DHL Express</dd>",
                    `<dt className="text-muted-foreground">Arrives</dt>`,
                    "<dd>Thursday</dd>",
                  ])
                ),
              ]
            ),
            jsx("p", { className: "text-sm text-muted-foreground" }, [
              "State:",
              `<span className="font-medium text-foreground">{open ? "open" : "closed"}</span>`,
            ]),
          ]),
        ].join("\n"),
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
      "`CollapsibleIndicator` is `aria-hidden`: the trigger's `aria-expanded` already says whether the panel is open.",
    ],
    notes: [
      "WCAG 4.1.2 Name, Role, Value: the expanded state is exposed via `aria-expanded`. Don't swap the trigger's label to show state.",
      "WCAG 2.4.7 Focus Visible: when the trigger is a Button, it gets the standard focus ring.",
      "WCAG 2.3.3 Animation from Interactions: the indicator's turn is a 200ms transform and is skipped with `prefers-reduced-motion`.",
      "WCAG 1.3.2 Meaningful Sequence: put CollapsibleContent right after its trigger in the DOM so reading order matches the visual order.",
      "Use `hiddenUntilFound` on CollapsibleContent if the hidden text should be findable with the browser's find-in-page.",
    ],
  },
})
