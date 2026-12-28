import { useId } from "react"
import { MoreHorizontalIcon } from "lucide-react"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@ctrl-k/lapis-react/components/card"
import { Field, FieldGroup, FieldLabel } from "@ctrl-k/lapis-react/components/field"
import { Input } from "@ctrl-k/lapis-react/components/input"

import { control, defineComponent, defineScenario, jsx, nd } from "../define"

const size = control.select("size", "Size", ["default", "sm"] as const, "default", {
  description: "Padding and gap inside the card. `sm` also shrinks the title.",
})

function LoginCard(p: { size: "default" | "sm"; title: string; showSignUp: boolean }) {
  const id = useId()
  return (
    <Card size={p.size} className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{p.title}</CardTitle>
        <CardDescription>Enter your email to sign in to your account.</CardDescription>
        {p.showSignUp && (
          <CardAction>
            <Button variant="link">Sign up</Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <form id={`${id}-form`}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`${id}-email`}>Email</FieldLabel>
              <Input id={`${id}-email`} type="email" autoComplete="email" placeholder="m@example.com" required />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-password`}>Password</FieldLabel>
              <Input id={`${id}-password`} type="password" autoComplete="current-password" required />
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter className="flex-col gap-2">
        <Button type="submit" form={`${id}-form`} className="w-full">
          Sign in
        </Button>
        <Button variant="outline" className="w-full">
          Sign in with SSO
        </Button>
      </CardFooter>
    </Card>
  )
}

export const cardDoc = defineComponent({
  slug: "card",
  name: "Card",
  description: "A surface that groups related content and actions about a single subject.",
  category: "Layout",
  tags: ["container", "panel", "surface", "tile", "box", "section"],
  importPath: "@ctrl-k/lapis",
  subpath: "card",
  imports: ["Card", "CardHeader", "CardTitle", "CardDescription", "CardAction", "CardContent", "CardFooter"],
  usage: [
    "Use the full composition: `CardHeader` with `CardTitle` and `CardDescription`, the body in `CardContent`, actions in `CardFooter`. Don't put everything in `CardContent`.",
    "One card should cover one subject. Use several cards in a grid for a dashboard, not one card with sections.",
    "A card about one item of a category (a release, a team) can take a categorical `tone` (1–5): the frame takes the tone, and toned parts inside (Badge, Meter, Toggle) follow it.",
    "Put a single secondary action (a menu, a link, a badge) in `CardAction`; it sits top-right of the header.",
    "Use `size=\"sm\"` for dense layouts such as sidebars or grids of stats.",
    "`CardTitle` is a `<div>`. If the card title should be a heading in the page outline, render a heading inside it (`<CardTitle><h2>…</h2></CardTitle>`).",
    "Avoid nesting cards. For subsections inside a card, use a Separator or a FieldGroup.",
  ],
  anatomy: [
    { name: "Card", description: "Root surface with ring, radius and spacing. Accepts `size`." },
    { name: "CardHeader", description: "Grid holding the title, description and optional action." },
    { name: "CardTitle", description: "Main label of the card." },
    { name: "CardDescription", description: "Supporting muted text below the title." },
    { name: "CardAction", description: "Optional element pinned to the top-right of the header." },
    { name: "CardContent", description: "Main body of the card." },
    { name: "CardFooter", description: "Muted bar at the bottom with a top border, usually for actions." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Card",
      description: "The full composition with optional description, action and footer.",
      controls: [
        size,
        control.text("title", "Title", "Team members", {
          description: "Content of `CardTitle`.",
          propType: "ReactNode",
        }),
        control.boolean("showDescription", "Description", true, {
          description: "Renders `CardDescription` below the title.",
          propType: "—",
        }),
        control.boolean("showAction", "Action", true, {
          description: "Renders a menu button in `CardAction`.",
          propType: "—",
        }),
        control.boolean("showFooter", "Footer", true, {
          description: "Renders `CardFooter` with actions.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Card size={p.size} className="w-full max-w-sm">
          <CardHeader>
            <CardTitle>{p.title}</CardTitle>
            {p.showDescription && <CardDescription>Invite people to collaborate on this project.</CardDescription>}
            {p.showAction && (
              <CardAction>
                <Button variant="ghost" size="icon-sm" aria-label="More options">
                  <MoreHorizontalIcon />
                </Button>
              </CardAction>
            )}
          </CardHeader>
          <CardContent>
            <p>3 of 5 seats used. Members can edit every page in this project.</p>
          </CardContent>
          {p.showFooter && (
            <CardFooter className="justify-end gap-2">
              <Button variant="outline">Cancel</Button>
              <Button>Invite</Button>
            </CardFooter>
          )}
        </Card>
      ),
      code: (p) =>
        jsx("Card", { size: nd(p.size, "default"), className: "w-full max-w-sm" }, [
          jsx("CardHeader", {}, [
            jsx("CardTitle", {}, p.title),
            p.showDescription
              ? jsx("CardDescription", {}, "Invite people to collaborate on this project.")
              : null,
            p.showAction
              ? jsx(
                  "CardAction",
                  {},
                  jsx(
                    "Button",
                    { variant: "ghost", size: "icon-sm", "aria-label": "More options" },
                    "<MoreHorizontalIcon />"
                  )
                )
              : null,
          ]),
          jsx("CardContent", {}, "<p>3 of 5 seats used. Members can edit every page in this project.</p>"),
          p.showFooter
            ? jsx("CardFooter", { className: "justify-end gap-2" }, [
                `<Button variant="outline">Cancel</Button>`,
                "<Button>Invite</Button>",
              ])
            : null,
        ]),
    }),
    defineScenario({
      id: "with-form",
      name: "With form",
      description: "A sign-in card with a FieldGroup in the content and actions in the footer.",
      controls: [
        size,
        control.text("title", "Title", "Sign in", {
          description: "Content of `CardTitle`.",
          propType: "ReactNode",
        }),
        control.boolean("showSignUp", "Sign-up action", true, {
          description: "Renders a link button in `CardAction`.",
          propType: "—",
        }),
      ],
      render: (p) => <LoginCard size={p.size} title={p.title} showSignUp={p.showSignUp} />,
      code: (p) =>
        jsx("Card", { size: nd(p.size, "default"), className: "w-full max-w-sm" }, [
          jsx("CardHeader", {}, [
            jsx("CardTitle", {}, p.title),
            jsx("CardDescription", {}, "Enter your email to sign in to your account."),
            p.showSignUp ? jsx("CardAction", {}, `<Button variant="link">Sign up</Button>`) : null,
          ]),
          jsx(
            "CardContent",
            {},
            jsx(
              "form",
              { id: "login-form" },
              jsx("FieldGroup", {}, [
                jsx("Field", {}, [
                  `<FieldLabel htmlFor="email">Email</FieldLabel>`,
                  `<Input id="email" type="email" autoComplete="email" placeholder="m@example.com" required />`,
                ]),
                jsx("Field", {}, [
                  `<FieldLabel htmlFor="password">Password</FieldLabel>`,
                  `<Input id="password" type="password" autoComplete="current-password" required />`,
                ]),
              ])
            )
          ),
          jsx("CardFooter", { className: "flex-col gap-2" }, [
            jsx("Button", { type: "submit", form: "login-form", className: "w-full" }, "Sign in"),
            jsx("Button", { variant: "outline", className: "w-full" }, "Sign in with SSO"),
          ]),
        ]),
    }),
    defineScenario({
      id: "stat",
      name: "Stat",
      description: "A compact metric card for dashboards, with a badge in the action slot.",
      controls: [
        control.select("size", "Size", ["default", "sm"] as const, "sm", {
          description: "Padding and gap inside the card. `sm` also shrinks the title.",
        }),
        control.text("label", "Label", "Monthly revenue", {
          description: "Content of `CardDescription`, used as the metric label.",
          propType: "ReactNode",
        }),
        control.text("value", "Value", "$12,480", {
          description: "Content of `CardTitle`, the metric itself.",
          propType: "ReactNode",
        }),
        control.text("change", "Change", "+12.5%", {
          description: "Content of the Badge in `CardAction`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Card size={p.size} className="w-full max-w-xs">
          <CardHeader>
            <CardDescription>{p.label}</CardDescription>
            <CardTitle>
              <p className="text-2xl font-semibold tabular-nums">{p.value}</p>
            </CardTitle>
            <CardAction>
              <Badge variant="outline">{p.change}</Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">Compared with last month</p>
          </CardContent>
        </Card>
      ),
      code: (p) =>
        jsx("Card", { size: nd(p.size, "default"), className: "w-full max-w-xs" }, [
          jsx("CardHeader", {}, [
            jsx("CardDescription", {}, p.label),
            jsx("CardTitle", {}, jsx("p", { className: "text-2xl font-semibold tabular-nums" }, p.value)),
            jsx("CardAction", {}, jsx("Badge", { variant: "outline" }, p.change)),
          ]),
          jsx("CardContent", {}, jsx("p", { className: "text-muted-foreground" }, "Compared with last month")),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves through the interactive elements inside the card in DOM order. The card itself is not focusable." },
    ],
    aria: [
      "Every part renders a plain `<div>` with a `data-slot`; the card has no role and isn't announced as a region.",
      "`CardTitle` is not a heading. Render an `<h2>`/`<h3>` inside it when cards are scanned by heading navigation.",
      "To expose a card as a landmark, add `role=\"region\"` (or render a `<section>`) with `aria-labelledby` pointing to the title's `id`.",
      "Avoid making the whole card clickable. If you must, use a single link inside the title and stretch its hit area, so screen readers announce one link rather than the whole card text.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships: the visual grouping must be reflected in the markup, through headings or a labelled region, not only through the ring and background.",
      "WCAG 1.4.11 Non-text Contrast: the card outline is a decorative 10% ring and isn't required to meet 3:1, so don't depend on it to separate interactive regions.",
      "WCAG 2.4.6 Headings and Labels: card titles should describe the content (\"Team members\"), not be generic (\"Details\").",
      "WCAG 1.3.2 Meaningful Sequence: `CardAction` is placed visually top-right but stays after the title in DOM order. Keep it there so reading order matches what's on screen.",
      "WCAG 1.4.10 Reflow: cards are full-width flex columns. Constrain them with `max-w-*` and don't set fixed heights that clip content at 320px wide or 400% zoom.",
    ],
  },
})
