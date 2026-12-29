import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ctrl-k/lapis-react/components/card"
import { Input } from "@ctrl-k/lapis-react/components/input"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ctrl-k/lapis-react/components/table"
import { cn } from "@ctrl-k/lapis-react/lib/utils"
import { BulletList, DocPage, DocSection, InlineCode, Prose } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"
import { flatTokens } from "@/lib/tokens"

const BASE_RADIUS = String(flatTokens["radius.base"])
const BASE_RADIUS_PX = parseFloat(BASE_RADIUS) * 16

/** Mirrors `@theme inline` in `@ctrl-k/lapis-react/globals.css`. */
const RADII = [
  { name: "sm", factor: 0.6, className: "rounded-sm", use: "Kbd, small badges" },
  { name: "md", factor: 0.8, className: "rounded-md", use: "Menu items, xs and sm buttons" },
  { name: "lg", factor: 1, className: "rounded-lg", use: "Buttons, inputs, selects" },
  { name: "xl", factor: 1.4, className: "rounded-xl", use: "Cards, popovers, dialogs" },
  { name: "2xl", factor: 1.8, className: "rounded-2xl", use: "Large surfaces" },
  { name: "3xl", factor: 2.2, className: "rounded-3xl", use: "Hero panels" },
  { name: "4xl", factor: 2.6, className: "rounded-4xl", use: "Pills on large surfaces" },
] as const

/** Where `corner-shape` is supported, globals.css doubles every radius step. */
const SQUIRCLE_SCALE = 2

/** Spacing steps used across the component library (Tailwind's 0.25rem base unit). */
const SPACING = [
  { step: "0.5", className: "w-0.5", use: "Hairline offsets" },
  { step: "1", className: "w-1", use: "Icon to label in xs controls" },
  { step: "1.5", className: "w-1.5", use: "Icon to label in sm controls" },
  { step: "2", className: "w-2", use: "Icon to label in buttons, between related controls" },
  { step: "2.5", className: "w-2.5", use: "Label to control" },
  { step: "3", className: "w-3", use: "Control inline padding, popover padding" },
  { step: "4", className: "w-4", use: "Small card padding" },
  { step: "5", className: "w-5", use: "Card and dialog padding, between fields" },
  { step: "6", className: "w-6", use: "Between groups, page padding" },
  { step: "8", className: "w-8", use: "Between page sections" },
  { step: "10", className: "w-10", use: "Large page padding" },
  { step: "12", className: "w-12", use: "Between major sections" },
  { step: "16", className: "w-16", use: "Hero spacing" },
] as const

const CONTROL_HEIGHTS = [
  { size: "xs", height: "h-6", px: 24 },
  { size: "sm", height: "h-8", px: 32 },
  { size: "default", height: "h-9", px: 36 },
  { size: "lg", height: "h-10", px: 40 },
] as const

function trimNumber(value: number) {
  return Number(value.toFixed(3)).toString()
}

export function SpacingAndRadiusPage() {
  const meta = pageMeta("/foundations/spacing-and-radius")
  useDocumentTitle("Spacing and radius", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Foundations</Badge>}
        title="Spacing and radius"
        description="One radius token drives every corner, drawn as a squircle where the browser supports it. Spacing uses Tailwind's 0.25rem scale, applied with gap utilities."
      />

      <DocSection
        id="radius"
        title="Radius"
        description={
          <>
            Every step is computed from <InlineCode>--radius</InlineCode> ({BASE_RADIUS} ={" "}
            {BASE_RADIUS_PX}px, token <InlineCode>radius.base</InlineCode>). It is one shared value
            in <InlineCode>packages/tokens</InlineCode>, so all components follow it. With squircle corners each step is doubled.
          </>
        }
      >
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {RADII.map((radius) => {
            const px = BASE_RADIUS_PX * radius.factor
            const formula = radius.factor === 1 ? "--radius" : `--radius × ${radius.factor}`
            return (
              <li key={radius.name} className="flex flex-col gap-2">
                <div
                  aria-hidden="true"
                  className={cn(radius.className, "aspect-square w-full max-w-28 border-2 border-primary bg-primary/10")}
                />
                <div className="flex flex-col gap-0.5">
                  <span className="font-mono text-xs font-medium">rounded-{radius.name}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {formula} · {trimNumber(px)}px ({trimNumber(px * SQUIRCLE_SCALE)}px squircle)
                  </span>
                  <span className="text-xs text-muted-foreground">{radius.use}</span>
                </div>
              </li>
            )
          })}
        </ul>
      </DocSection>

      <DocSection
        id="squircles"
        title="Squircle corners"
        description="Corners are squircles at twice the radius in browsers that support corner-shape, and circular at the radius above everywhere else."
      >
        <Prose>
          <p>
            A squircle eases into its curve, so at the same radius it looks squarer than a circular
            corner. Doubling the radius makes it read about as round as the circular corner, with a
            smoother edge. In <InlineCode>@supports (corner-shape: squircle)</InlineCode>, globals.css
            doubles every radius step and gives every element, pseudo-elements
            included, <InlineCode>corner-shape: squircle</InlineCode>. Browsers without{" "}
            <InlineCode>corner-shape</InlineCode> (Safari and Firefox today) skip the block and keep
            circular corners at 1x, so the pages look as they did before.
          </p>
          <p>
            Pills and circles stay round: <InlineCode>rounded-full</InlineCode>,{" "}
            <InlineCode>rounded-4xl</InlineCode> and arbitrary <InlineCode>50%</InlineCode> or{" "}
            <InlineCode>9999px</InlineCode> radii set <InlineCode>corner-shape: round</InlineCode>. A
            squircle would square off the ends of avatars, switches, slider thumbs, radio dots and
            badges.
          </p>
        </Prose>
      </DocSection>

      <DocSection
        id="spacing"
        title="Spacing scale"
        description="The steps the components use. One step is 0.25rem (4px at the default font size), so spacing scales with the user's font size."
      >
        <Table>
          <TableCaption className="sr-only">Spacing steps with rem and pixel values</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Step</TableHead>
              <TableHead scope="col">rem</TableHead>
              <TableHead scope="col">px</TableHead>
              <TableHead scope="col" className="w-1/3">
                Size
              </TableHead>
              <TableHead scope="col" className="hidden sm:table-cell">
                Typical use
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SPACING.map((space) => {
              const rem = Number(space.step) * 0.25
              return (
                <TableRow key={space.step}>
                  <TableCell className="font-mono text-xs">{space.step}</TableCell>
                  <TableCell className="font-mono text-xs">{trimNumber(rem)}rem</TableCell>
                  <TableCell className="font-mono text-xs">{trimNumber(rem * 16)}</TableCell>
                  <TableCell>
                    <div aria-hidden="true" className={cn(space.className, "h-4 rounded-xs bg-primary")} />
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <span className="text-muted-foreground">{space.use}</span>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </DocSection>

      <DocSection id="guidance" title="Guidance">
        <BulletList>
          <li>
            Space siblings with <InlineCode>gap-*</InlineCode> on a flex or grid parent:{" "}
            <InlineCode>flex flex-col gap-4</InlineCode>. Don't use <InlineCode>space-x-*</InlineCode>{" "}
            or <InlineCode>space-y-*</InlineCode>.
          </li>
          <li>
            Use <InlineCode>size-*</InlineCode> when width and height match.
          </li>
          <li>
            Go up the scale as relationships loosen: 2–3 inside a control, 5 between related
            fields, 6–8 between groups, 8–12 between page sections.
          </li>
          <li>
            Don't override component padding or radius with <InlineCode>className</InlineCode>. Change{" "}
            <InlineCode>--radius</InlineCode> or pick a size variant instead.
          </li>
          <li>
            Give your own corners a <InlineCode>rounded-*</InlineCode> step, not a fixed{" "}
            <InlineCode>rounded-[4px]</InlineCode>: fixed values don't double with the scale and turn
            nearly square as squircles.
          </li>
        </BulletList>
      </DocSection>

      <DocSection
        id="control-heights"
        title="Control heights"
        description="Buttons, inputs, selects and toggles share four heights (nova style), so controls line up in a row."
      >
        <Card>
          <CardHeader>
            <CardTitle>
              <h3>Size ladder</h3>
            </CardTitle>
            <CardDescription>Same size prop on Button, Toggle and similar controls.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {CONTROL_HEIGHTS.map((control) => (
              <div key={control.size} className="flex flex-wrap items-center gap-3">
                <span className="w-full font-mono text-xs text-muted-foreground sm:w-32">
                  {control.size} · {control.height} · {control.px}px
                </span>
                <Button size={control.size}>Save changes</Button>
                <Button size={control.size} variant="outline">
                  Cancel
                </Button>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-3">
              <span className="w-full font-mono text-xs text-muted-foreground sm:w-32">Input · h-9 · 36px</span>
              <Input aria-label="Example input" placeholder="you@company.com" className="max-w-56" />
              <Button>Subscribe</Button>
            </div>
          </CardContent>
        </Card>
      </DocSection>
    </DocPage>
  )
}
