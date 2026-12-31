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

  it("checks runtime exports against the selected Lapis subpath", async () => {
    const { findings } = await review({
      code: `import { A2uiSurface, type A2uiNode } from "@ctrl-k/lapis/a2ui"
import { A2uiChart, type A2uiChartResult } from "@ctrl-k/lapis/a2ui-chart"
import { A2uiSurface as WrongSubpath } from "@ctrl-k/lapis/a2ui-chart"
import { A2uiChart as WrongBarrel } from "@ctrl-k/lapis"
export const widgets = [A2uiSurface, A2uiChart, WrongSubpath, WrongBarrel]
export type SurfaceConfig = A2uiNode | A2uiChartResult`,
    })
    const unknown = findings.filter((f) => f.ruleId === "imports/unknown-export")
    expect(unknown.map((f) => f.line)).toEqual([3, 4])
    expect(unknown[0]!.message).toContain("@ctrl-k/lapis/a2ui-chart")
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

describe("review_code accessible names and links", () => {
  const found = async (code: string, ruleId: string) =>
    (await review({ code })).findings.filter((finding) => finding.ruleId === ruleId)

  it.each([
    `<Button nativeButton={false} render={<a href="/docs" />}>Docs</Button>`,
    `<Button variant="outline" render={<a href="/docs" />}>Docs</Button>`,
    `<Button nativeButton={false} render={<Link to="/docs" />}>Docs</Button>`,
    `<InputGroupButton render={<a href="/docs" />}>Docs</InputGroupButton>`,
  ])("flags a button rendered as a link: %s", async (code) => {
    const [finding] = await found(code, "accessibility/link-not-button")
    expect(finding).toMatchObject({ severity: "error" })
    expect(finding!.suggestion).toContain("buttonVariants()")
  })

  it.each([
    `<a href="/docs" className={buttonVariants()}>Docs</a>`,
    `<DialogTrigger render={<Button variant="outline" />}>Open</DialogTrigger>`,
    `<Badge render={<a href="/docs" />}>Docs</Badge>`,
    `<BreadcrumbLink render={<Link to="/docs" />}>Docs</BreadcrumbLink>`,
  ])("accepts %s", async (code) => {
    expect(await found(code, "accessibility/link-not-button")).toEqual([])
  })

  it.each([
    `<Slider defaultValue={50} />`,
    `<Slider value={volume} />`,
    `<><FieldLabel htmlFor="other">Volume</FieldLabel><Slider id="v" /></>`,
    `<Slider aria-label="" />`,
    `<RadioGroup><label><RadioGroupItem value="a" />A</label></RadioGroup>`,
    `<Field><FieldLabel htmlFor="g">Plan</FieldLabel><RadioGroup id="g" /></Field>`,
    `<Progress value={40} />`,
    `<Progress value={40} aria-label={""}><ProgressValue /></Progress>`,
    `<Meter value={3} max={5} />`,
  ])("flags an unnamed widget: %s", async (code) => {
    const [finding] = await found(code, "accessibility/widget-name")
    expect(finding).toMatchObject({ severity: "error" })
  })

  it.each([
    `<Slider aria-label="Volume" />`,
    `<Slider aria-labelledby={labelId} />`,
    `<Slider getAriaLabel={() => "Volume"} />`,
    `<><FieldLabel htmlFor="v">Volume</FieldLabel><Slider id="v" /></>`,
    `<Slider defaultValue={[20, 80]} />`,
    `<label>Volume<Slider /></label>`,
    `<Slider {...props} />`,
    `<RadioGroup aria-labelledby="plan" />`,
    `<FieldSet><FieldLegend>Plan</FieldLegend><RadioGroup /></FieldSet>`,
    `<fieldset><legend>Plan</legend><RadioGroup /></fieldset>`,
    `<RadioGroup {...props} />`,
    `<Progress value={40}><ProgressLabel>Uploading</ProgressLabel></Progress>`,
    `<Progress value={40} aria-label="Uploading" />`,
    `<Progress value={40}>{label}</Progress>`,
    `<Meter value={3}><MeterLabel>Seats</MeterLabel><MeterValue /></Meter>`,
    `<Meter {...props} />`,
  ])("accepts a named widget: %s", async (code) => {
    expect(await found(code, "accessibility/widget-name")).toEqual([])
  })

  const NAME_RULES = ["accessibility/widget-name", "forms/control-label", "accessibility/icon-button-label"]
  const unnamed = async (code: string) =>
    (await review({ code })).findings.filter((finding) => NAME_RULES.includes(finding.ruleId))

  it.each([
    // Meter and Progress can't take focus.
    `<Meter aria-hidden value={1} max={2} />`,
    `<Meter aria-hidden="true" value={1} />`,
    `<Progress aria-hidden={true} value={40} />`,
    `<Progress aria-hidden={"true"} value={40} />`,
    `<div aria-hidden><Meter value={1} /></div>`,
    `<div aria-hidden><div aria-hidden={false}><Progress value={40} /></div></div>`,
    // Controls must be out of the tab order as well.
    `<Input aria-hidden disabled />`,
    `<Input aria-hidden tabIndex={-1} />`,
    `<div aria-hidden><Checkbox disabled={true} /></div>`,
    `<Switch aria-hidden tabIndex="-1" />`,
    `<RadioGroupItem aria-hidden tabIndex={-1} value="a" />`,
    `<Button size="icon" aria-hidden tabIndex={-1}><XIcon /></Button>`,
    `<div aria-hidden><Button size="icon" disabled><XIcon /></Button></div>`,
    `<Toggle aria-hidden tabIndex={"-1"}><BoldIcon /></Toggle>`,
    `<Slider aria-hidden disabled />`,
    `<RadioGroup aria-hidden disabled />`,
    `<RadioGroup aria-hidden disabled><RadioGroupItem value="a" /></RadioGroup>`,
    `<div aria-hidden><RadioGroup disabled={true}><RadioGroupItem value="a" /></RadioGroup></div>`,
    `<FieldSet disabled aria-hidden><Checkbox /></FieldSet>`,
    `<div aria-hidden><FieldSet disabled={true}><FieldSet><Slider /></FieldSet></FieldSet></div>`,
    `<FieldSet disabled aria-hidden><RadioGroup><RadioGroupItem value="a" /></RadioGroup></FieldSet>`,
    `<FieldSet disabled aria-hidden><Button size="icon"><XIcon /></Button></FieldSet>`,
  ])("asks for no name on a hidden element: %s", async (code) => {
    expect(await unnamed(code)).toEqual([])
  })

  it.each([
    [`<Meter aria-hidden={false} value={1} />`, "accessibility/widget-name"],
    [`<Meter aria-hidden="false" value={1} />`, "accessibility/widget-name"],
    [`<Meter aria-hidden={decorative} value={1} />`, "accessibility/widget-name"],
    [`<Progress aria-hidden={a || true} value={40} />`, "accessibility/widget-name"],
    [`<div aria-hidden={false}><Meter value={1} /></div>`, "accessibility/widget-name"],
    [`<div aria-hidden={decorative}><Progress value={40} /></div>`, "accessibility/widget-name"],
    [`<div aria-hidden><Dialog><DialogContent aria-label="Usage"><Meter value={1} /></DialogContent></Dialog></div>`, "accessibility/widget-name"],
    [`<Input aria-hidden={false} disabled />`, "forms/control-label"],
    [`<Input aria-hidden={decorative} tabIndex={-1} />`, "forms/control-label"],
    [`<div aria-hidden={false}><Checkbox disabled /></div>`, "forms/control-label"],
    [`<Button size="icon" aria-hidden={false} tabIndex={-1}><XIcon /></Button>`, "accessibility/icon-button-label"],
    [`<Button size="icon" aria-hidden={decorative} disabled><XIcon /></Button>`, "accessibility/icon-button-label"],
    [`<Slider aria-hidden={"false"} disabled />`, "accessibility/widget-name"],
    [`<RadioGroup aria-hidden={decorative} />`, "accessibility/widget-name"],
  ])("still asks for a name when not certainly hidden: %s", async (code, ruleId) => {
    const findings = await unnamed(code)
    expect(findings.map((finding) => finding.ruleId)).toEqual([ruleId])
    expect(findings[0]!.message).not.toContain("tab order")
  })

  it.each([
    [`<Input aria-hidden />`, "forms/control-label"],
    [`<div aria-hidden><Checkbox /></div>`, "forms/control-label"],
    [`<Input aria-hidden disabled={false} />`, "forms/control-label"],
    [`<Input aria-hidden disabled={pending} />`, "forms/control-label"],
    [`<Input aria-hidden tabIndex={index} />`, "forms/control-label"],
    [`<Switch aria-hidden tabIndex={0} />`, "forms/control-label"],
    [`<div tabIndex={-1} aria-hidden><Input /></div>`, "forms/control-label"],
    [`<RadioGroupItem aria-hidden disabled value="a" />`, "forms/control-label"],
    [`<Button size="icon" aria-hidden><XIcon /></Button>`, "accessibility/icon-button-label"],
    [`<Button size="icon" aria-hidden disabled focusableWhenDisabled><XIcon /></Button>`, "accessibility/icon-button-label"],
    [`<Slider aria-hidden />`, "accessibility/widget-name"],
    [`<Slider aria-hidden tabIndex={-1} />`, "accessibility/widget-name"],
    [`<RadioGroup aria-hidden tabIndex={-1} />`, "accessibility/widget-name"],
    [`<RadioGroup aria-hidden disabled={pending} />`, "accessibility/widget-name"],
    [`<RadioGroup aria-label="Plan" aria-hidden><RadioGroupItem disabled value="a" /></RadioGroup>`, "forms/control-label"],
    [`<RadioGroup aria-label="Plan" aria-hidden disabled={pending}><RadioGroupItem value="a" /></RadioGroup>`, "forms/control-label"],
    [`<RadioGroup aria-hidden disabled><RadioGroupItem tabIndex={0} value="a" /></RadioGroup>`, "forms/control-label"],
    [`<FieldSet disabled={pending} aria-hidden><Checkbox /></FieldSet>`, "forms/control-label"],
    [`<FieldSet disabled aria-hidden><FieldLegend><Checkbox /></FieldLegend></FieldSet>`, "forms/control-label"],
    [`<FieldSet disabled aria-hidden><Button size="icon" focusableWhenDisabled><XIcon /></Button></FieldSet>`, "accessibility/icon-button-label"],
    [`<RadioGroup aria-label="Plan" aria-hidden><FieldSet disabled><RadioGroupItem value="a" /></FieldSet></RadioGroup>`, "forms/control-label"],
    [`<FieldSet disabled><Dialog><DialogContent aria-label="Plan"><Input aria-hidden /></DialogContent></Dialog></FieldSet>`, "forms/control-label"],
  ])("says why a hidden but focusable control needs a name: %s", async (code, ruleId) => {
    const findings = await unnamed(code)
    expect(findings.map((finding) => finding.ruleId)).toEqual([ruleId])
    expect(findings[0]!.message).toContain("aria-hidden doesn't take it out of the tab order")
  })

  it.each([
    `<Combobox><ComboboxInput placeholder="Fruit" /></Combobox>`,
    `<Combobox multiple><ComboboxChips><ComboboxChipsInput /></ComboboxChips></Combobox>`,
    `<RadioGroup aria-label="Plan"><RadioGroupItem value="a" /></RadioGroup>`,
    `<Input aria-label="" />`,
    `<Checkbox aria-labelledby="" />`,
  ])("flags an unlabelled control: %s", async (code) => {
    expect(await found(code, "forms/control-label")).toHaveLength(1)
  })

  it.each([
    `<Combobox><ComboboxInput aria-label="Fruit" /></Combobox>`,
    `<><FieldLabel htmlFor="f">Fruit</FieldLabel><Combobox><ComboboxInput id="f" /></Combobox></>`,
    `<><FieldLabel htmlFor="f">Fruit</FieldLabel><Combobox id="f"><ComboboxInput /></Combobox></>`,
    `<><label htmlFor="a">A</label><RadioGroupItem id="a" value="a" /></>`,
    `<FieldLabel><RadioGroupItem value="a" />A</FieldLabel>`,
  ])("accepts a labelled control: %s", async (code) => {
    expect(await found(code, "forms/control-label")).toEqual([])
  })

  it.each([
    `<Button size="icon"><span><SearchIcon /></span></Button>`,
    `<Button><span aria-hidden="true"><SearchIcon /></span></Button>`,
    `<Button size="icon"><div><span>{open ? <XIcon /> : <MenuIcon />}</span></div></Button>`,
    `<Button size="icon" aria-label=""><SearchIcon /></Button>`,
  ])("flags an icon button with no name: %s", async (code) => {
    expect(await found(code, "accessibility/icon-button-label")).toHaveLength(1)
  })

  it.each([
    `<Button size="icon"><span className="sr-only">Search</span><SearchIcon /></Button>`,
    `<Button size="icon"><span><SearchIcon /><span className="sr-only">Search</span></span></Button>`,
    `<Button size="icon"><span role="img" aria-label="Search"><SearchIcon /></span></Button>`,
    `<Button><span>{label}</span></Button>`,
    `<Button size="icon" aria-label="Search"><span><SearchIcon /></span></Button>`,
  ])("accepts a named icon button: %s", async (code) => {
    expect(await found(code, "accessibility/icon-button-label")).toEqual([])
  })

  it("flags an overlay named by an empty string", async () => {
    expect(await found(`<DialogContent aria-label="">Hi</DialogContent>`, "composition/overlay-title")).toHaveLength(1)
  })
})
