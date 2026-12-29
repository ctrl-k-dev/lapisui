import { describe, expect, it } from "vitest"

import { registry } from "@/registry/manifest"
import { defaultValues } from "@/registry/scenario"
import { PlaygroundError, compile } from "./compile"
import { toExampleModule } from "./example-module"
import { scope } from "./scope"

function error(fn: () => unknown) {
  try {
    fn()
  } catch (e) {
    return e as PlaygroundError
  }
  throw new Error("expected an error")
}

describe("compile", () => {
  it("compiles TypeScript + JSX against the scope", () => {
    const Component = compile(
      'import { Button } from "@ctrl-k/lapis"\nexport default function App(): JSX.Element { return <Button>Hi</Button> }',
      scope
    )
    expect(typeof Component).toBe("function")
  })

  it("accepts a named App export", () => {
    expect(typeof compile("export function App() { return null }", scope)).toBe("function")
  })

  it("reports syntax errors with a line", () => {
    const e = error(() => compile("export default function App() {\n  return <div>\n}", scope))
    expect(e.message).toMatch(/^Syntax error/)
    expect(e.line).toBe(3)
  })

  it("reports missing exports and unknown modules readably", () => {
    expect(error(() => compile('import { Nope } from "@ctrl-k/lapis"\nexport default () => <Nope />', scope)).message).toBe(
      '"Nope" is not exported by "@ctrl-k/lapis".'
    )
    const unknown = error(() => compile('\nimport x from "left-pad"\nexport default () => x', scope))
    expect(unknown.message).toContain('Can\'t import "left-pad"')
    expect(unknown.line).toBe(2)
  })

  it("requires a component export", () => {
    expect(error(() => compile("const a = 1", scope)).message).toMatch(/^Export a component/)
  })
})

describe("toExampleModule", () => {
  it("wraps JSX in a default export with imports", () => {
    const module = toExampleModule('<Button variant="outline">\n  <MailIcon data-icon="inline-start" />\n  Save\n</Button>', [
      "Button",
      "buttonVariants",
    ])
    expect(module).toBe(
      [
        'import { MailIcon } from "lucide-react"',
        'import { Button } from "@ctrl-k/lapis"',
        "",
        "export default function Example() {",
        "  return (",
        '    <Button variant="outline">',
        '      <MailIcon data-icon="inline-start" />',
        "      Save",
        "    </Button>",
        "  )",
        "}",
        "",
      ].join("\n")
    )
  })

  it("puts setup statements inside the component and wraps sibling roots", () => {
    const module = toExampleModule("const [open, setOpen] = useState(false)\n\n<Switch checked={open} />\n<Label>On</Label>", [
      "Switch",
    ])
    expect(module).toContain('import { useState } from "react"')
    expect(module).toContain('import { Label, Switch } from "@ctrl-k/lapis"')
    expect(module).toContain("  const [open, setOpen] = useState(false)")
    expect(module).toContain("    <>\n      <Switch checked={open} />")
  })

  it("imports BarChart and friends from Lapis, and a ReferenceLine from recharts, in the data-first pages", () => {
    const lapis = toExampleModule(
      'const latency = [{ day: "Mon", api: 182 }]\n\n<LineChart title="p95" data={latency} category="day" series={["api"]}>\n  <ReferenceLine y={250} />\n</LineChart>',
      ["LineChart"]
    )
    expect(lapis).toContain('import { ReferenceLine } from "recharts"')
    expect(lapis).toContain('import { LineChart } from "@ctrl-k/lapis"')

    const bar = toExampleModule('<BarChart title="Visitors" data={[]} category="month" series={["new"]} />', ["BarChart"])
    expect(bar).toContain('import { BarChart } from "@ctrl-k/lapis"')
    expect(bar).not.toContain("recharts")
    // Without the entry's imports the tag alone decides.
    expect(toExampleModule('<AreaChart data={[]} category="q" series={["a"]} />', [])).toContain(
      'import { AreaChart } from "@ctrl-k/lapis"'
    )
  })

  it("keeps BarChart from recharts in snippets composed with ChartContainer", () => {
    const module = toExampleModule(
      '<ChartContainer config={chartConfig}>\n  <BarChart data={data}>\n    <XAxis dataKey="month" />\n    <Bar dataKey="new" />\n  </BarChart>\n</ChartContainer>',
      ["ChartContainer"]
    )
    expect(module).toContain('import { Bar, BarChart, XAxis } from "recharts"')
    expect(module).toContain('import { ChartContainer } from "@ctrl-k/lapis"')
  })

  it("takes names Lapis also exports, and Recharts types, from recharts in a composed pie", () => {
    const module = toExampleModule(
      "const label = ({ x, y }: PieLabelRenderProps) => <text x={x} y={y} />\n\n<ChartContainer config={chartConfig}>\n  <PieChart>\n    <Pie data={data} dataKey=\"visitors\" label={label}>\n      <Cell />\n      <LabelList />\n      <Label />\n    </Pie>\n  </PieChart>\n</ChartContainer>",
      ["ChartContainer"]
    )
    expect(module).toContain('import { Cell, Label, LabelList, Pie, PieChart, type PieLabelRenderProps } from "recharts"')
    expect(module).toContain('import { ChartContainer } from "@ctrl-k/lapis"')
  })

  it("compiles the generated module for every registry scenario", () => {
    const failures: string[] = []
    for (const doc of registry) {
      for (const scenario of doc.scenarios) {
        const module = toExampleModule(scenario.code(defaultValues(scenario.controls)), doc.imports)
        try {
          compile(module, scope)
        } catch (e) {
          const message = (e as Error).message
          // Snippets that document a component with props (e.g. `ChatPanel({ messages })`)
          // can't be rendered on their own, and some reference app placeholders.
          if (/^Export a component|is not exported by "@ctrl-k\/lapis"/.test(message)) continue
          failures.push(`${doc.slug}/${scenario.id}: ${message}`)
        }
      }
    }
    expect(failures).toEqual([])
  })
})

describe("templates", () => {
  it("every playground template compiles", async () => {
    const { TEMPLATES } = await import("./templates")
    for (const template of TEMPLATES) {
      expect(() => compile(template.code, scope), template.id).not.toThrow()
    }
  })
})
