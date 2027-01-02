import { PlayIcon, RotateCcwIcon } from "lucide-react"
import { useState } from "react"

import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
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
import { Code } from "@ctrl-k/lapis-react/components/code"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ctrl-k/lapis-react/components/table"
import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group"
import { cn } from "@ctrl-k/lapis-react/lib/utils"
import { BulletList, DocPage, DocSection, InlineCode } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { pageMeta } from "@/lib/site"
import { flatTokens } from "@/lib/tokens"

const DURATIONS = [
  { name: "fast", use: "Hover and press feedback, color changes" },
  { name: "normal", use: "Menus and popovers appearing" },
  { name: "slow", use: "Sheets, dialogs and larger surfaces" },
] as const

const EASINGS = [
  { name: "standard", use: "Most transitions: quick start, gentle settle" },
  { name: "emphasized", use: "Entrances that should feel more deliberate" },
] as const

const DWELLS = [
  { name: "tooltip", step: 300, use: "Tooltips, where the pointer may only be passing" },
  { name: "submenu", step: 100, use: "Submenus, where it is already heading for the item" },
] as const

type DurationName = (typeof DURATIONS)[number]["name"]
type EasingName = (typeof EASINGS)[number]["name"]

function duration(name: DurationName) {
  return String(flatTokens[`duration.${name}`])
}

function bezier(name: EasingName) {
  return flatTokens[`easing.${name}`] as number[]
}

function cubicBezier(name: EasingName) {
  return `cubic-bezier(${bezier(name).join(", ")})`
}

/** Small plot of a cubic-bezier curve (progress over time). */
function EasingCurve({ name }: { name: EasingName }) {
  const [x1, y1, x2, y2] = bezier(name)
  const size = 64
  const point = (x: number, y: number) => `${x * size} ${size - y * size}`
  return (
    <svg
      viewBox={`-2 -2 ${size + 4} ${size + 4}`}
      className="size-16 shrink-0 text-primary"
      aria-hidden="true"
    >
      <rect x="0" y="0" width={size} height={size} className="fill-muted stroke-border" />
      <path
        d={`M ${point(0, 0)} C ${point(x1, y1)} ${point(x2, y2)} ${point(1, 1)}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  )
}

function MotionDemo() {
  const reducedMotion = useReducedMotion()
  const [durationName, setDurationName] = useState<DurationName>("slow")
  const [easingName, setEasingName] = useState<EasingName>("standard")
  const [moved, setMoved] = useState(false)

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h3>Try it</h3>
        </CardTitle>
        <CardDescription>
          Pick a duration and easing, then move the block. With reduced motion on, it jumps
          without animating.
        </CardDescription>
        <CardAction>
          <Badge variant={reducedMotion ? "default" : "outline"}>
            Reduced motion {reducedMotion ? "on" : "off"}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-4">
          <ToggleGroup
            variant="outline"
            size="sm"
            aria-label="Duration"
            className="flex-wrap"
            value={[durationName]}
            onValueChange={(value) => value[0] && setDurationName(value[0] as DurationName)}
          >
            {DURATIONS.map(({ name }) => (
              <ToggleGroupItem key={name} value={name}>
                {name} · {duration(name)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <ToggleGroup
            variant="outline"
            size="sm"
            aria-label="Easing"
            className="flex-wrap"
            value={[easingName]}
            onValueChange={(value) => value[0] && setEasingName(value[0] as EasingName)}
          >
            {EASINGS.map(({ name }) => (
              <ToggleGroupItem key={name} value={name}>
                {name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <div className="@container rounded-lg border bg-muted/50 p-2">
          <div
            data-testid="motion-demo-box"
            data-moved={moved || undefined}
            className={cn(
              "size-10 rounded-md bg-primary transition-transform motion-reduce:transition-none",
              "data-moved:translate-x-[calc(100cqw-100%)]"
            )}
            style={{
              transitionDuration: duration(durationName),
              transitionTimingFunction: cubicBezier(easingName),
            }}
          />
        </div>
      </CardContent>
      <CardFooter>
        <Button variant="outline" onClick={() => setMoved((value) => !value)} aria-pressed={moved}>
          {moved ? <RotateCcwIcon data-icon="inline-start" /> : <PlayIcon data-icon="inline-start" />}
          {moved ? "Move back" : "Move block"}
        </Button>
      </CardFooter>
    </Card>
  )
}

const USAGE = `/* Tokens are CSS variables on :root (from @ctrl-k/lapis-tokens/css). */
<div className="transition-colors duration-(--lapis-duration-fast) ease-(--lapis-easing-standard)" />

/* Larger movement: only animate when the user hasn't asked for less motion. */
<div className="motion-safe:transition-transform motion-safe:duration-(--lapis-duration-slow)" />`

export function MotionPage() {
  const meta = pageMeta("/foundations/motion")
  useDocumentTitle("Motion", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Foundations</Badge>}
        title="Motion"
        description="Motion in Lapis is short and functional: it confirms an action or shows where a surface came from. Three durations and two easings cover it, plus two dwell times for what opens on hover."
      />

      <DocSection id="durations" title="Durations">
        <Table>
          <TableCaption className="sr-only">Duration tokens</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Token</TableHead>
              <TableHead scope="col" className="hidden sm:table-cell">
                CSS variable
              </TableHead>
              <TableHead scope="col">Value</TableHead>
              <TableHead scope="col" className="hidden sm:table-cell">
                Use
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {DURATIONS.map(({ name, use }) => (
              <TableRow key={name}>
                <TableCell className="font-mono text-xs">duration.{name}</TableCell>
                <TableCell className="hidden font-mono text-xs sm:table-cell">
                  --lapis-duration-{name}
                </TableCell>
                <TableCell className="font-mono text-xs">{duration(name)}</TableCell>
                <TableCell className="hidden sm:table-cell">
                  <span className="text-muted-foreground">{use}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DocSection>

      <DocSection id="easings" title="Easing">
        <ul className="grid gap-4 sm:grid-cols-2">
          {EASINGS.map(({ name, use }) => (
            <li key={name} className="flex">
              <Card size="sm" className="w-full">
                <CardContent className="flex items-center gap-4">
                  <EasingCurve name={name} />
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="font-mono text-xs font-medium">easing.{name}</span>
                    <span className="font-mono text-xs break-all text-muted-foreground">
                      {cubicBezier(name)}
                    </span>
                    <span className="text-sm text-muted-foreground">{use}</span>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection id="dwell" title="Dwell">
        <p>
          Dwell is how long the pointer rests on something before it opens, often called hover delay. It
          keeps things from flashing under a pointer that is only passing. Use the token
          named after what opens, not the step it points at, so each can be retuned on its own. Don't wait
          on keyboard focus or a click.
        </p>
        <Table>
          <TableCaption className="sr-only">Dwell tokens</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Token</TableHead>
              <TableHead scope="col" className="hidden sm:table-cell">
                CSS variable
              </TableHead>
              <TableHead scope="col">Step</TableHead>
              <TableHead scope="col">Value</TableHead>
              <TableHead scope="col" className="hidden sm:table-cell">
                Use
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {DWELLS.map(({ name, step, use }) => (
              <TableRow key={name}>
                <TableCell className="font-mono text-xs">dwell.{name}</TableCell>
                <TableCell className="hidden font-mono text-xs sm:table-cell">--lapis-dwell-{name}</TableCell>
                <TableCell className="font-mono text-xs">dwell.{step}</TableCell>
                <TableCell className="font-mono text-xs">{String(flatTokens[`dwell.${name}`])}</TableCell>
                <TableCell className="hidden sm:table-cell">
                  <span className="text-muted-foreground">{use}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DocSection>

      <DocSection id="demo" title="Demo">
        <MotionDemo />
      </DocSection>

      <DocSection id="guidance" title="Guidance">
        <BulletList>
          <li>Animate opacity and transform. Avoid animating layout properties such as width or top.</li>
          <li>
            Use <InlineCode>fast</InlineCode> for feedback on something the pointer is touching, and{" "}
            <InlineCode>slow</InlineCode> only for surfaces that enter the screen.
          </li>
          <li>
            Nothing should wait on an animation: content stays usable while it runs and nothing
            loops or auto-plays for more than 5 seconds (WCAG 2.2.2).
          </li>
          <li>
            Respect <InlineCode>prefers-reduced-motion</InlineCode>. Wrap movement in{" "}
            <InlineCode>motion-safe:</InlineCode>, or remove it with{" "}
            <InlineCode>motion-reduce:transition-none</InlineCode>. Opacity fades may stay.
          </li>
        </BulletList>
        <Alert>
          <AlertTitle>Component transitions</AlertTitle>
          <AlertDescription>
            Lapis components use durations of 100–250ms, in the same range as these tokens. Use the tokens for any motion you add.
          </AlertDescription>
        </Alert>
        <Code code={USAGE} language="tsx" label="Motion token usage" />
      </DocSection>
    </DocPage>
  )
}
