import { Badge } from "@ctrl-k/lapis-react/components/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@ctrl-k/lapis-react/components/card"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ctrl-k/lapis-react/components/table"
import { Link } from "react-router"

import { PageHeader } from "@/components/page-header"
import { useTheme } from "@/hooks/use-theme"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"
import {
  CHART_PAIRS,
  CVD_THRESHOLDS,
  PRIMITIVE_SCALES,
  SEMANTIC_PAIRS,
  TONE_PAIRS,
  contrast,
  scaleSteps,
  chartVisionRows,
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
        <div className="flex flex-col gap-1 pt-2">
          <h3 id="cvd-heading" className="font-heading text-base font-semibold tracking-tight">
            Color-vision simulation
          </h3>
          <p className="text-sm text-muted-foreground">
            The same five colors as seen with protanopia, deuteranopia and tritanopia (Machado 2009,
            full severity) and in grayscale, for both themes. Each row shows its closest pair. The
            tokens test fails the build if any simulated pair drops below CIEDE2000{" "}
            {CVD_THRESHOLDS.ciede2000} or OKLab ΔE {CVD_THRESHOLDS.oklabSimulated}, or if any color falls
            below 3:1 against the background under a simulation. Grayscale is held to the same ΔE
            bar and fails on purpose: with every color kept at 3:1, lightness alone cannot separate
            five series, which is why charts add patterns, markers and labels.
          </p>
        </div>
        <div className="grid gap-4 xl:grid-cols-2" data-testid="cvd-strip">
          {(["light", "dark"] as const).map((theme) => (
            <VisionStrip key={theme} theme={theme} />
          ))}
        </div>
      </section>

      <section aria-labelledby="tone-heading" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="tone-heading" className="font-heading text-xl font-semibold tracking-tight">
            Categorical tones
          </h2>
          <p className="text-sm text-muted-foreground">
            Five accent colors for items that must be told apart, such as releases, teams or
            projects. Not for status: <code className="font-mono">destructive</code>,{" "}
            <code className="font-mono">success</code> and{" "}
            <code className="font-mono">warning</code> mean something, a tone only says which one.
            Tone N has the hue of chart-N, at a lightness that reaches 4.5:1 as text on the page and
            behind <code className="font-mono">tone-foreground</code>, and 3:1 as a graphic on{" "}
            <code className="font-mono">muted</code>, in both themes. Set{" "}
            <code className="font-mono">data-tone=&quot;1&quot;</code> to{" "}
            <code className="font-mono">&quot;5&quot;</code> on any element, or the{" "}
            <code className="font-mono">tone</code> prop on{" "}
            <Link to="/components/toggle-group" className="font-medium text-foreground underline underline-offset-4">
              Toggle Group
            </Link>
            ,{" "}
            <Link to="/components/badge" className="font-medium text-foreground underline underline-offset-4">
              Badge
            </Link>
            ,{" "}
            <Link to="/components/meter" className="font-medium text-foreground underline underline-offset-4">
              Meter
            </Link>{" "}
            and Card: everything inside reads <code className="font-mono">--tone</code> (
            <code className="font-mono">bg-tone</code>, <code className="font-mono">border-tone</code>,{" "}
            <code className="font-mono">text-tone</code>). Tone 2 is orange, which can read as a
            warning next to status colors; skip it there. Never rely on the tone alone: keep a name
            or a number next to it.
          </p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" data-testid="tone-pairs">
          {TONE_PAIRS.map((pair) => (
            <li key={`${pair.background}/${pair.foreground}`} className="flex">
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
        <CardTitle>
          <code className="text-xs">
            {pair.foreground} / {pair.background}
          </code>
        </CardTitle>
        <CardDescription>
          <code className="flex flex-col gap-0.5 text-xs">
            <span>fg {foreground}</span>
            <span>bg {background}</span>
          </code>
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

function VisionStrip({ theme }: { theme: "light" | "dark" }) {
  const rows = chartVisionRows(theme)
  const background = semantic(theme, "background")
  const captionId = `cvd-${theme}-caption`

  return (
    <Card size="sm" className="w-full">
      <CardHeader>
        <CardTitle>{theme === "dark" ? "Dark" : "Light"} theme</CardTitle>
        <CardDescription>
          Swatches drawn on the {theme} background ({background}).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table aria-describedby={captionId}>
          <TableCaption id={captionId} className="sr-only">
            Chart colors 1 to 5 in the {theme} theme under each vision mode, with the smallest
            CIEDE2000 difference between any two colors.
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Vision</TableHead>
              <TableHead scope="col">chart-1 to chart-5</TableHead>
              <TableHead scope="col" className="text-right">
                Min ΔE
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const gated = row.mode !== "grayscale"
              return (
                <TableRow key={row.mode} data-vision={row.mode}>
                  <TableHead scope="row" className="font-medium">
                    {row.label}
                  </TableHead>
                  <TableCell>
                    <div
                      className="flex w-fit gap-1 rounded-md border p-1"
                      style={{ background }}
                    >
                      {row.swatches.map((swatch) => (
                        <span
                          key={swatch.name}
                          className="size-6 rounded-sm"
                          style={{ background: swatch.hex }}
                          title={`${swatch.name} ${swatch.hex}`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <span className="sr-only">
                      {row.swatches.map((swatch) => `${swatch.name} ${swatch.hex}`).join(", ")}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-col items-end gap-1">
                      <Badge
                        variant={!gated ? "outline" : row.passes ? "secondary" : "destructive"}
                        data-testid="cvd-min-delta"
                        data-pass={gated ? String(row.passes) : undefined}
                      >
                        <span className="tabular-nums">{row.minCiede2000.toFixed(1)}</span>
                        {row.passes ? " Pass" : " Fail"}
                      </Badge>
                      <span className="font-mono text-[0.6875rem] text-muted-foreground">
                        {row.worstPair[0].replace("chart-", "")} vs {row.worstPair[1].replace("chart-", "")} · OKLab{" "}
                        {row.minOklab.toFixed(1)}
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>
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
