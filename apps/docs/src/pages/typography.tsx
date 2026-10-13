import { Badge } from "@ctrl-k/lapis-react/components/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@ctrl-k/lapis-react/components/card"
import { BulletList, DocPage, DocSection, InlineCode } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"
import { flatTokens } from "@/lib/tokens"

const SCALE = [
  { size: "4xl", use: "Marketing hero", specimen: "Clarity at every size" },
  { size: "3xl", use: "Page title (h1)", specimen: "Billing and invoices" },
  { size: "2xl", use: "Large section titles", specimen: "Payment methods" },
  { size: "xl", use: "Section heading (h2)", specimen: "Upcoming renewals" },
  { size: "lg", use: "Subsection heading (h3), lead text", specimen: "Your plan renews on 1 November." },
  { size: "base", use: "Long-form body copy", specimen: "Invoices are emailed to the account owner." },
  { size: "sm", use: "UI text: controls, tables, cards", specimen: "Download the PDF or forward it to finance." },
  { size: "xs", use: "Captions, badges, metadata", specimen: "Last updated 3 minutes ago" },
] as const

const WEIGHTS = [
  { name: "regular", use: "Body copy" },
  { name: "medium", use: "Labels, buttons, emphasis" },
  { name: "semibold", use: "Headings" },
  { name: "bold", use: "Rarely: numbers that must stand out" },
] as const

const FAMILIES = [
  {
    key: "sans",
    title: "Inter",
    utility: "font-sans",
    use: "Everything by default: UI, headings and body.",
    sample: "Ship faster with fewer decisions. 0123456789",
  },
  {
    key: "mono",
    title: "JetBrains Mono",
    utility: "font-mono",
    use: "Code, tokens, keyboard shortcuts and tabular IDs.",
    sample: "const radius = tokens.radius.base // 0.5rem",
  },
] as const

function fontStack(name: "sans" | "mono") {
  const value = flatTokens[`font.${name}`]
  return Array.isArray(value) ? value.join(", ") : String(value)
}

export function TypographyPage() {
  const meta = pageMeta("/foundations/typography")
  useDocumentTitle("Typography", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Foundations</Badge>}
        title="Typography"
        description="Two variable families and an eight-step type scale. Sizes are in rem, so they follow the user's browser font size setting (WCAG 1.4.4)."
      />

      <DocSection id="families" title="Font families" description="Both are self-hosted by @ctrl-k/lapis-fonts.">
        <div className="grid gap-4 md:grid-cols-2">
          {FAMILIES.map((family) => (
            <Card key={family.key}>
              <CardHeader>
                <CardTitle>
                  <h3>{family.title}</h3>
                </CardTitle>
                <CardDescription>{family.use}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <p className={family.key === "sans" ? "font-sans text-2xl" : "font-mono text-xl"}>
                  {family.sample}
                </p>
                <p className="font-mono text-xs break-words text-muted-foreground">
                  <span className="text-foreground">{family.utility}</span> · font.{family.key}:{" "}
                  {fontStack(family.key)}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </DocSection>

      <DocSection
        id="scale"
        title="Type scale"
        description="Each step pairs a size with a line height. Tailwind's text-* utilities use the same values."
      >
        <ul className="flex flex-col" aria-label="Type scale specimens">
          {SCALE.map(({ size, use, specimen }) => {
            const fontSize = String(flatTokens[`text.${size}.size`])
            const lineHeight = Number(flatTokens[`text.${size}.line-height`])
            return (
              <li
                key={size}
                className="flex flex-col gap-2 border-b py-4 last:border-b-0 sm:flex-row sm:items-baseline sm:gap-6"
              >
                <div className="flex shrink-0 flex-col gap-0.5 sm:w-44">
                  <span className="font-mono text-xs font-medium">text-{size}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {fontSize} · {parseFloat(fontSize) * 16}px / {lineHeight}
                  </span>
                  <span className="text-xs text-muted-foreground">{use}</span>
                </div>
                <p className="min-w-0 text-pretty" style={{ fontSize, lineHeight }}>
                  {specimen}
                </p>
              </li>
            )
          })}
        </ul>
      </DocSection>

      <DocSection id="weights" title="Weights">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WEIGHTS.map(({ name, use }) => {
            const value = Number(flatTokens[`weight.${name}`])
            return (
              <li key={name} className="flex">
                <Card size="sm" className="w-full">
                  <CardHeader>
                    <CardTitle>
                      <code className="text-xs">
                        weight.{name} · {value}
                      </code>
                    </CardTitle>
                    <CardDescription>{use}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-3xl" style={{ fontWeight: value }}>
                      Lapis
                    </p>
                  </CardContent>
                </Card>
              </li>
            )
          })}
        </ul>
      </DocSection>

      <DocSection id="hierarchy" title="Heading hierarchy">
        <Card>
          <CardContent className="flex flex-col gap-3">
            <p className="font-heading text-3xl font-semibold tracking-tight">
              Team settings
            </p>
            <p className="text-base text-muted-foreground">
              Manage who can access the workspace and what they can change.
            </p>
            <p className="pt-2 font-heading text-xl font-semibold tracking-tight">Members</p>
            <p className="text-sm leading-relaxed">
              Invite people by email. New members join as <strong className="font-medium">Viewers</strong>{" "}
              until an admin changes their role. Read the{" "}
              <a href="#hierarchy" className="font-medium text-primary underline underline-offset-4">
                roles reference
              </a>{" "}
              or run <InlineCode>lapis members list</InlineCode> to export them.
            </p>
            <p className="pt-1 font-heading text-lg font-semibold tracking-tight">Pending invites</p>
            <p className="text-xs text-muted-foreground">Invites expire after 7 days.</p>
          </CardContent>
        </Card>
        <BulletList>
          <li>
            One <InlineCode>h1</InlineCode> per page (<InlineCode>text-3xl font-semibold</InlineCode>),
            then <InlineCode>h2</InlineCode> sections (<InlineCode>text-xl</InlineCode>) and{" "}
            <InlineCode>h3</InlineCode> subsections (<InlineCode>text-base</InlineCode> or{" "}
            <InlineCode>text-lg</InlineCode>). Don't skip levels.
          </li>
          <li>
            Choose the heading level for document structure and the size for visual weight. A card
            title is still an <InlineCode>h3</InlineCode> even when it's set in{" "}
            <InlineCode>text-base</InlineCode>.
          </li>
          <li>
            Headings use <InlineCode>font-heading</InlineCode> (Inter) with{" "}
            <InlineCode>tracking-tight</InlineCode>. Add <InlineCode>text-balance</InlineCode> to
            multi-line headings and <InlineCode>text-pretty</InlineCode> to paragraphs.
          </li>
          <li>
            Keep body text at <InlineCode>text-sm</InlineCode> or larger and limit lines to about 65
            characters (<InlineCode>max-w-prose</InlineCode>).
          </li>
          <li>
            De-emphasize with <InlineCode>text-muted-foreground</InlineCode>, not by shrinking text
            below <InlineCode>text-xs</InlineCode> or lowering opacity.
          </li>
        </BulletList>
      </DocSection>
    </DocPage>
  )
}
