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
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { flatTokens } from "@/lib/tokens"

const SIZES = ["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl"] as const
const WEIGHTS = ["regular", "medium", "semibold", "bold"] as const

function fontStack(name: "sans" | "mono") {
  const value = flatTokens[`font.${name}`]
  return Array.isArray(value) ? value.join(", ") : String(value)
}

export function TypographyPage() {
  useDocumentTitle("Typography")

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 p-6 lg:p-10">
      <PageHeader
        eyebrow={<Badge variant="secondary">Foundations</Badge>}
        title="Typography"
        description="Two variable families and an eight-step type scale. Sizes are in rem, so they follow the user's browser font size setting (WCAG 1.4.4)."
      />

      <div className="grid gap-4 md:grid-cols-2">
        {(["sans", "mono"] as const).map((family) => (
          <Card key={family}>
            <CardHeader>
              <CardTitle>
                <h2>{family === "sans" ? "Sans: Inter" : "Mono: JetBrains Mono"}</h2>
              </CardTitle>
              <CardDescription className="font-mono text-xs break-words">
                {fontStack(family)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className={family === "sans" ? "font-sans text-2xl" : "font-mono text-2xl"}>
                The quick brown fox jumps over the lazy dog 0123456789
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <section aria-labelledby="scale-heading" className="flex flex-col gap-4">
        <h2 id="scale-heading" className="font-heading text-xl font-semibold tracking-tight">
          Type scale
        </h2>
        <Table>
          <TableCaption>Font size and line height tokens.</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Token</TableHead>
              <TableHead scope="col">Size</TableHead>
              <TableHead scope="col">Line height</TableHead>
              <TableHead scope="col">Specimen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SIZES.map((size) => {
              const fontSize = String(flatTokens[`text.${size}.size`])
              const lineHeight = Number(flatTokens[`text.${size}.line-height`])
              return (
                <TableRow key={size}>
                  <TableCell className="font-mono text-xs">text-{size}</TableCell>
                  <TableCell className="font-mono text-xs">{fontSize}</TableCell>
                  <TableCell className="font-mono text-xs">{lineHeight}</TableCell>
                  <TableCell className="max-w-0 truncate" style={{ fontSize, lineHeight }}>
                    Design systems scale decisions
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </section>

      <section aria-labelledby="weight-heading" className="flex flex-col gap-4">
        <h2 id="weight-heading" className="font-heading text-xl font-semibold tracking-tight">
          Weights
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WEIGHTS.map((weight) => {
            const value = Number(flatTokens[`weight.${weight}`])
            return (
              <li key={weight} className="flex">
                <Card size="sm" className="w-full">
                  <CardHeader>
                    <CardTitle className="font-mono text-xs">
                      weight.{weight} · {value}
                    </CardTitle>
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
      </section>
    </div>
  )
}
