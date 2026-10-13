import { Badge } from "@ctrl-k/lapis-react/components/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@ctrl-k/lapis-react/components/card"
import { Link } from "react-router"

import { PageHeader } from "@/components/page-header"
import { useTheme } from "@/components/theme-provider"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"
import {
  CHART_PAIRS,
  PRIMITIVE_SCALES,
  SEMANTIC_PAIRS,
  contrast,
  scaleSteps,
  semantic,
  textLevel,
  token,
  type SemanticPair,
} from "@/lib/tokens"

function formatRatio(ratio: number) {
  return `${ratio.toFixed(2)}:1`
}

export function ColorsPage() {
  useDocumentTitle("Colors", pageMeta("/foundations/colors")?.description)
  const { resolvedTheme } = useTheme()

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 p-6 lg:p-10">
      <PageHeader
        eyebrow={<Badge variant="secondary">Foundations</Badge>}
        title="Colors"
        description="Primitive scales are raw OKLCH values. Components never use them directly: they use semantic tokens, which map to primitives per theme and are checked for WCAG contrast."
      />

      <section aria-labelledby="semantic-heading" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="semantic-heading" className="font-heading text-xl font-semibold tracking-tight">
            Semantic pairs
          </h2>
          <p className="text-sm text-muted-foreground">
            Showing the <strong className="font-medium text-foreground">{resolvedTheme}</strong> theme.
            Toggle the theme (or press <kbd className="font-mono">d</kbd>) to check the other. Text
            pairs need 4.5:1 (WCAG 1.4.3); UI pairs such as borders and focus rings need 3:1 against
            the background (WCAG 1.4.11).
          </p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="semantic-pairs">
          {SEMANTIC_PAIRS.map((pair) => (
            <li key={`${pair.background}/${pair.foreground}`} className="flex">
              <SemanticSwatch pair={pair} theme={resolvedTheme} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="chart-heading" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="chart-heading" className="font-heading text-xl font-semibold tracking-tight">
            Chart palette
          </h2>
          <p className="text-sm text-muted-foreground">
            Five distinct hues for categorical series, assigned in this order and never cycled. Each
            mark color needs 3:1 against the background in both themes (WCAG 1.4.11). See the{" "}
            <Link to="/components/chart" className="font-medium text-foreground underline underline-offset-4">
              Chart
            </Link>{" "}
            component.
          </p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" data-testid="chart-pairs">
          {CHART_PAIRS.map((pair) => (
            <li key={pair.foreground} className="flex">
              <SemanticSwatch pair={pair} theme={resolvedTheme} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="primitive-heading" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="primitive-heading" className="font-heading text-xl font-semibold tracking-tight">
            Primitive scales
          </h2>
          <p className="text-sm text-muted-foreground">
            Each step lists its OKLCH value and contrast against white and black.
          </p>
        </div>
        {PRIMITIVE_SCALES.map((scale) => (
          <Card key={scale}>
            <CardHeader>
              <CardTitle>
                <h3 className="capitalize">{scale}</h3>
              </CardTitle>
              <CardDescription>
                <code className="font-mono">--color-{scale}-50</code> to{" "}
                <code className="font-mono">--color-{scale}-950</code>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-11">
                {scaleSteps(scale).map(({ step, value }) => (
                  <PrimitiveSwatch key={step} scale={scale} step={step} value={value} />
                ))}
              </ol>
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  )
}

function SemanticSwatch({ pair, theme }: { pair: SemanticPair; theme: "light" | "dark" }) {
  const background = semantic(theme, pair.background)
  const foreground = semantic(theme, pair.foreground)
  const ratio = contrast(foreground, background)
  const required = pair.kind === "text" ? 4.5 : 3
  const passes = ratio >= required
  const level = pair.kind === "text" ? textLevel(ratio) : passes ? "Pass" : "Fail"

  return (
    <Card size="sm" className="w-full">
      <div
        className="mx-(--card-spacing) flex h-20 items-center justify-center rounded-lg border text-2xl font-semibold"
        style={{ background, color: foreground }}
        aria-hidden="true"
      >
        {pair.kind === "text" ? "Aa" : <span className="h-1 w-2/3 rounded-full" style={{ background: foreground }} />}
      </div>
      <CardHeader>
        <CardTitle className="font-mono text-xs">
          {pair.foreground} / {pair.background}
        </CardTitle>
        <CardDescription className="flex flex-col gap-0.5 font-mono text-xs">
          <span>fg {foreground}</span>
          <span>bg {background}</span>
        </CardDescription>
        <div className="col-span-full flex items-center gap-2 pt-1">
          <span className="font-mono text-sm tabular-nums" data-testid="contrast-ratio">
            {formatRatio(ratio)}
          </span>
          <Badge variant={passes ? "secondary" : "destructive"}>
            {pair.kind === "ui" ? `UI ${level}` : level}
          </Badge>
          <span className="sr-only">
            {passes ? "Meets" : "Does not meet"} the {required}:1 minimum.
          </span>
        </div>
      </CardHeader>
    </Card>
  )
}

function PrimitiveSwatch({ scale, step, value }: { scale: string; step: string; value: string }) {
  const onWhite = contrast(token("white"), value)
  const onBlack = contrast(token("black"), value)
  const textColor = onWhite >= onBlack ? token("white") : token("black")

  return (
    <li className="flex flex-col gap-1.5">
      <div
        className="flex h-14 items-end rounded-lg border p-1.5 font-mono text-xs"
        style={{ background: value, color: textColor }}
        aria-hidden="true"
      >
        {step}
      </div>
      <div className="flex flex-col font-mono text-[0.6875rem] leading-tight">
        <span className="font-medium">
          {scale}.{step}
        </span>
        <span className="break-all text-muted-foreground">{value}</span>
        <span className="text-muted-foreground tabular-nums">
          W {onWhite.toFixed(1)} · B {onBlack.toFixed(1)}
        </span>
      </div>
    </li>
  )
}
