import { Link } from "react-router"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ctrl-k/lapis-react/components/card"
import { Input } from "@ctrl-k/lapis-react/components/input"
import { CodeBlock } from "@/components/code-block"
import { BulletList, DocPage, DocSection, InlineCode, Prose } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { ButtonLink } from "@/components/button-link"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"
import { registryMeta } from "@/registry/meta"

const COMMITMENTS = [
  {
    title: "WCAG 2.2 AA",
    body: "The target for every component and for this site. Automated scans use the wcag2a, wcag2aa, wcag21a, wcag21aa and wcag22aa rule sets.",
  },
  {
    title: "Contrast-tested tokens",
    body: "A Vitest suite checks every semantic pair in light and dark: 4.5:1 for text, 3:1 for inputs and the focus ring.",
  },
  {
    title: "axe in CI",
    body: "Every scenario is scanned with axe in a real browser, in both themes, alongside unit tests that run axe in jsdom.",
  },
  {
    title: "Screenshot CI",
    body: "Each scenario is screenshotted in light and dark and diffed against committed baselines, so visual regressions to focus or contrast are caught.",
  },
] as const

const COMMANDS = `pnpm test:unit                                  # token contrast + component tests (axe in jsdom)
pnpm --filter @ctrl-k/lapis-docs test:a11y     # axe scan of every scenario, light and dark
pnpm --filter @ctrl-k/lapis-docs test:e2e      # screenshots + axe + docs smoke tests`

const LABELS = `// Visible label, wired with htmlFor/id
<Field>
  <FieldLabel htmlFor="email">Email</FieldLabel>
  <Input id="email" type="email" autoComplete="email" />
</Field>

// Icon-only button: aria-label, plus a tooltip for pointer users
<Tooltip>
  <TooltipTrigger render={<Button size="icon" variant="ghost" aria-label="Delete file" />}>
    <Trash2Icon />
  </TooltipTrigger>
  <TooltipContent>Delete file</TooltipContent>
</Tooltip>

// Overlays always have a title (visually hidden if needed)
<SheetContent>
  <SheetHeader>
    <SheetTitle className="sr-only">Navigation</SheetTitle>
  </SheetHeader>
</SheetContent>`

export function AccessibilityPage() {
  const meta = pageMeta("/guides/accessibility")
  useDocumentTitle("Accessibility", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Getting started</Badge>}
        title="Accessibility"
        description="Lapis components build on Base UI for keyboard support, focus management and ARIA. These are the commitments on top of that, and what you still own when you use them."
      />

      <DocSection id="commitments" title="Commitments">
        <ul className="grid gap-4 sm:grid-cols-2">
          {COMMITMENTS.map((item) => (
            <li key={item.title} className="flex">
              <Card size="sm" className="w-full">
                <CardHeader>
                  <CardTitle>
                    <h3>{item.title}</h3>
                  </CardTitle>
                  <CardDescription>{item.body}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
        <CodeBlock code={COMMANDS} lang="bash" label="Accessibility test commands" />
      </DocSection>

      <DocSection
        id="focus"
        title="Focus"
        description="Every interactive component shows a focus ring on keyboard focus only (:focus-visible)."
      >
        <Card size="sm">
          <CardContent className="flex flex-wrap items-center gap-3" inert aria-hidden="true">
            {/* Static specimen: the components' own focus-visible classes, applied unconditionally. */}
            {/* oxlint-disable-next-line shadcn/no-restyle -- specimen of Button's built-in focus ring */}
            <Button className="border-ring ring-3 ring-ring/75">Focused button</Button>
            {/* oxlint-disable-next-line shadcn/no-restyle -- specimen of Input's built-in focus ring */}
            <Input defaultValue="Focused input" readOnly className="max-w-48 border-ring ring-3 ring-ring/75" />
          </CardContent>
        </Card>
        <BulletList>
          <li>
            The ring is <InlineCode>focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/75</InlineCode>
            : a solid <InlineCode>--ring</InlineCode> border plus a 3px halo, each at least 3:1
            against the background.
          </li>
          <li>
            Don't remove outlines or rings. Custom interactive elements should reuse the same classes.
          </li>
          <li>
            Dialogs and sheets trap focus while open and return it to the trigger on close. Menus
            and toggle groups use roving focus with the arrow keys.
          </li>
          <li>
            Keep focus visible: the sticky header must not cover a focused element (WCAG 2.4.11).
          </li>
        </BulletList>
      </DocSection>

      <DocSection
        id="labelling"
        title="Labelling"
        description="Components can't name themselves; you supply the text."
      >
        <BulletList>
          <li>
            Every form control needs a visible label: <InlineCode>FieldLabel</InlineCode> with{" "}
            <InlineCode>htmlFor</InlineCode>. Placeholders aren't labels.
          </li>
          <li>
            Fields that ask for the user's own details name their purpose with{" "}
            <InlineCode>autoComplete</InlineCode> (<InlineCode>name</InlineCode>,{" "}
            <InlineCode>email</InlineCode>, <InlineCode>tel</InlineCode>,{" "}
            <InlineCode>current-password</InlineCode>, <InlineCode>new-password</InlineCode>…) so
            browsers can fill them (WCAG 1.3.5).
          </li>
          <li>
            Icon-only buttons and toggles need <InlineCode>aria-label</InlineCode>. Groups of toggles
            need a group label.
          </li>
          <li>
            <InlineCode>Dialog</InlineCode>, <InlineCode>Sheet</InlineCode> and{" "}
            <InlineCode>AlertDialog</InlineCode> need a title, even if it is{" "}
            <InlineCode>sr-only</InlineCode>.
          </li>
          <li>
            Show errors with <InlineCode>data-invalid</InlineCode> on <InlineCode>Field</InlineCode>,{" "}
            <InlineCode>aria-invalid</InlineCode> on the control, and a{" "}
            <InlineCode>FieldError</InlineCode> message. Don't rely on color alone.
          </li>
        </BulletList>
        <CodeBlock code={LABELS} label="Labelling examples" />
      </DocSection>

      <DocSection id="motion" title="Reduced motion and zoom">
        <BulletList>
          <li>
            Wrap any movement you add in <InlineCode>motion-safe:</InlineCode> or cancel it with{" "}
            <InlineCode>motion-reduce:</InlineCode>. See{" "}
            <Link to="/foundations/motion" className="font-medium text-primary underline underline-offset-4">
              Motion
            </Link>
            .
          </li>
          <li>
            Type and spacing are in rem, so layouts follow the browser font size. Pages must reflow
            at 320px wide without horizontal scrolling (WCAG 1.4.10).
          </li>
          <li>Targets are at least 24×24px (WCAG 2.5.8): the smallest button size is h-6.</li>
        </BulletList>
      </DocSection>

      <DocSection
        id="per-component"
        title="Per-component notes"
        description="Each component page has an Accessibility tab with its keyboard map, ARIA wiring and WCAG notes."
      >
        <Prose>
          <p>Jump straight to a component's Accessibility tab:</p>
        </Prose>
        <ul className="flex flex-wrap gap-2">
          {registryMeta.map((doc) => (
            <li key={doc.slug}>
              <ButtonLink
                to={`/components/${doc.slug}?tab=a11y`}
                variant="outline"
                size="sm"
                aria-label={`${doc.name} accessibility notes`}
              >
                {doc.name}
              </ButtonLink>
            </li>
          ))}
        </ul>
      </DocSection>
    </DocPage>
  )
}
