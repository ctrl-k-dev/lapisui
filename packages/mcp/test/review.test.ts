import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { createThemeApp } from "../../oxlint-config/test/theme-app"
import { createReviewer, type Finding } from "../src/review/index"
import { BASE, fixture, index } from "./helpers"

const review = createReviewer(index, BASE)
const source = (name: string) => readFileSync(fixture(name), "utf8")
const ruleIds = (findings: Finding[]) => findings.map((finding) => finding.ruleId)

describe("review_code", () => {
  it("flags internal @ctrl-k/lapis-react imports", async () => {
    const { findings, summary } = await review({ code: source("bad-import.tsx") })
    const finding = findings.find((f) => f.ruleId === "imports/use-lapis-package")
    expect(finding).toMatchObject({ severity: "error", line: 1, column: 1, docsUrl: `${BASE}/guides/installation` })
    expect(finding!.suggestion).toBe('import { Button } from "@ctrl-k/lapis"')
    expect(summary.oxlint).toBe("ran")
    // oxlint's no-restricted-imports reports the same line; it is merged, not duplicated.
    expect(ruleIds(findings).filter((id) => id === "imports/use-lapis-package")).toHaveLength(1)
  })

  it("flags a dialog without a title", async () => {
    const { findings } = await review({ code: source("bad-dialog.tsx") })
    expect(findings.find((f) => f.ruleId === "composition/overlay-title")).toMatchObject({ severity: "error", line: 7 })
  })

  it("flags space-y-* utilities", async () => {
    const { findings } = await review({ code: source("bad-space.tsx") })
    expect(findings.find((f) => f.ruleId === "styling/no-space-utilities")).toMatchObject({ severity: "error", line: 3 })
  })

  it("flags raw palette colors with a token suggestion", async () => {
    const { findings } = await review({ code: source("bad-color.tsx") })
    const finding = findings.find((f) => f.ruleId === "styling/no-raw-colors")
    expect(finding).toMatchObject({ severity: "error", line: 2 })
    expect(finding!.message).toContain("bg-blue-500")
    expect(finding!.suggestion).toContain("bg-primary")
  })

  it("suggests the success token for raw green, emerald and teal classes", async () => {
    for (const cls of ["text-green-600", "bg-emerald-50", "text-teal-700"]) {
      const { findings } = await review({ code: `export const Delta = () => <span className="${cls}">+20.1%</span>` })
      const finding = findings.find((f) => f.ruleId === "styling/no-raw-colors")
      expect(finding, cls).toBeDefined()
      expect(finding!.suggestion).toContain("text-success")
    }
  })

  it("accepts the success token classes", async () => {
    const { findings } = await review({
      code: `export const Status = () => <span className="bg-success/8 text-success">Healthy</span>`,
    })
    expect(findings.find((f) => f.ruleId === "styling/no-raw-colors")).toBeUndefined()
  })

  it("suggests the warning token for raw amber and yellow classes", async () => {
    for (const cls of ["text-amber-600", "bg-yellow-50"]) {
      const { findings } = await review({ code: `export const Status = () => <span className="${cls}">Degraded</span>` })
      const finding = findings.find((f) => f.ruleId === "styling/no-raw-colors")
      expect(finding, cls).toBeDefined()
      expect(finding!.suggestion).toContain("text-warning")
    }
  })

  it("accepts the warning token classes", async () => {
    const { findings } = await review({
      code: `export const Status = () => <span className="bg-warning/8 text-warning">Degraded</span>`,
    })
    expect(findings.find((f) => f.ruleId === "styling/no-raw-colors")).toBeUndefined()
  })

  it("flags an icon button without aria-label", async () => {
    const { findings } = await review({ code: source("bad-icon-button.tsx") })
    expect(findings.find((f) => f.ruleId === "accessibility/icon-button-label")).toMatchObject({ severity: "error", line: 6 })
  })

  it("flags composition and labelling mistakes", async () => {
    const { findings, score, topSuggestions } = await review({ code: source("bad-composition.tsx") })
    const ids = ruleIds(findings)
    for (const id of [
      "composition/tabs-trigger-in-list",
      "forms/control-label",
      "composition/items-in-group",
      "composition/no-button-loading",
      "icons/data-icon",
      "composition/no-as-child",
    ]) {
      expect(ids, id).toContain(id)
    }
    // The Select trigger has an aria-label, so only the Input is unlabelled.
    expect(ids.filter((id) => id === "forms/control-label")).toHaveLength(1)
    expect(score).toBeLessThan(60)
    expect(topSuggestions[0]!.severity).toBe("error")
  })

  it("flags suppressHydrationWarning on <html>", async () => {
    const { findings } = await review({
      code: `export const Root = ({ children }) => <html lang="en" suppressHydrationWarning><body>{children}</body></html>`,
    })
    const finding = findings.find((f) => f.ruleId === "composition/theme-html")
    expect(finding).toMatchObject({ severity: "warning", docsUrl: `${BASE}/guides/theming` })
    expect(finding!.suggestion).toContain("ThemeHtml")
  })

  it("points raw category colors at the categorical tone", async () => {
    const { findings } = await review({ code: `export const P = () => <span className="bg-pink-600 text-white">R42</span>` })
    const finding = findings.find((f) => f.ruleId === "styling/no-raw-colors" && f.message.includes("bg-pink-600"))
    expect(finding!.suggestion).toContain("data-tone")
  })

  it("suggests CollapsibleIndicator for a hand-rotated chevron in a CollapsibleTrigger", async () => {
    const { findings } = await review({
      code: `import { Button, CollapsibleTrigger } from "@ctrl-k/lapis"\nimport { ChevronDownIcon } from "lucide-react"\nexport const T = () => <CollapsibleTrigger render={<Button variant="ghost" />}>By stage<ChevronDownIcon data-icon="inline-end" className="transition-transform group-data-panel-open/trigger:rotate-180" /></CollapsibleTrigger>`,
    })
    const finding = findings.find((f) => f.ruleId === "composition/collapsible-indicator")
    expect(finding).toMatchObject({ severity: "info", docsUrl: `${BASE}/components/collapsible` })
    expect(finding!.suggestion).toContain("CollapsibleIndicator")
  })

  it("accepts CollapsibleIndicator", async () => {
    const { findings } = await review({
      code: `import { Button, CollapsibleIndicator, CollapsibleTrigger } from "@ctrl-k/lapis"\nexport const T = () => <CollapsibleTrigger render={<Button variant="ghost" />}>By stage<CollapsibleIndicator /></CollapsibleTrigger>`,
    })
    expect(findings.filter((f) => f.ruleId === "composition/collapsible-indicator" || f.ruleId === "imports/unknown-export")).toEqual([])
  })

  it("accepts ThemeHtml", async () => {
    const { findings } = await review({
      code: `import { ThemeHtml, ThemeProvider } from "@ctrl-k/lapis"\nexport const Root = ({ children }) => <ThemeProvider><ThemeHtml lang="en"><body>{children}</body></ThemeHtml></ThemeProvider>`,
    })
    expect(findings.filter((f) => f.ruleId === "composition/theme-html" || f.ruleId === "imports/unknown-export")).toEqual([])
  })

  it("passes clean code", async () => {
    const result = await review({ code: source("good.tsx") })
    expect(result.findings.filter((f) => f.severity === "error")).toEqual([])
    expect(result.score).toBeGreaterThanOrEqual(95)
    expect(result.summary.oxlint).toBe("ran")
  })

  it("reviews bare JSX snippets and maps lines back", async () => {
    const { findings } = await review({
      code: `const [open, setOpen] = useState(false)\n\n<Button size="icon-sm"><XIcon /></Button>\n<Modal open={open} />`,
    })
    expect(findings.find((f) => f.ruleId === "accessibility/icon-button-label")).toMatchObject({ line: 3 })
    const unknown = findings.find((f) => f.ruleId === "imports/unknown-export")
    expect(unknown).toMatchObject({ line: 4, severity: "warning" })
    expect(unknown!.suggestion).toContain("Dialog")
    // Partial snippets don't get unused-variable or undefined-component lint noise.
    expect(findings.every((f) => f.source === "review")).toBe(true)
  })

  it("reports unknown imports from @ctrl-k/lapis but accepts type exports", async () => {
    const { findings } = await review({
      code: `import { Buton, type ButtonProps } from "@ctrl-k/lapis"\nexport const x: ButtonProps | null = null\nexport const y = Buton`,
    })
    const unknown = findings.filter((f) => f.ruleId === "imports/unknown-export")
    expect(unknown).toHaveLength(1)
    expect(unknown[0]!.suggestion).toContain("Button")
  })

  it("reviews files on disk", async () => {
    const result = await review({ files: [fixture("bad-dialog.tsx"), fixture("good.tsx")] })
    expect(result.summary.files).toBe(2)
    const titles = result.findings.filter((f) => f.ruleId === "composition/overlay-title")
    expect(titles).toHaveLength(1)
    expect(titles[0]!.file).toBe(fixture("bad-dialog.tsx"))
  })

  it("counts Lapis tokens in an app that declares its own", async () => {
    const app = await createThemeApp({
      "src/promo.tsx": `export function Promo() {
  return (
    <div className="bg-primary text-muted-foreground">
      <p className="bg-promotion-on text-destructive">Promo</p>
      <p className="bg-promtion-on">Typo</p>
    </div>
  )
}
`,
    })
    try {
      const { findings, summary } = await review({ files: [`${app.dir}/src/promo.tsx`] })
      expect(summary.oxlint).toBe("ran")
      // Only the misspelled app token is undeclared; the Lapis tokens come from @ctrl-k/lapis/globals.css.
      expect(findings.map((f) => [f.ruleId, f.line])).toEqual([["styling/no-raw-colors", 5]])
      expect(findings[0]!.message).toContain('Did you mean "bg-promotion-on"')
    } finally {
      await app.cleanup()
    }
  })
})
