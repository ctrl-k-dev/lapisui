/**
 * Turns a scenario's generated snippet (JSX, sometimes with setup statements
 * or a full component) into a self-contained module for the editor and the
 * sandbox:
 *
 *   import { Button } from "@ctrl-k/lapis"
 *
 *   export default function Example() {
 *     return (
 *       <Button>Save</Button>
 *     )
 *   }
 *
 * Imports come from the entry's `imports`, plus anything the snippet uses that
 * is recognisably from React, lucide-react or recharts. Kept free of heavy
 * dependencies: it runs on the detail page.
 */

const REACT_HOOKS = [
  "useState",
  "useEffect",
  "useLayoutEffect",
  "useRef",
  "useMemo",
  "useCallback",
  "useId",
  "useReducer",
  "useTransition",
  "useDeferredValue",
  "useActionState",
  "useOptimistic",
  "startTransition",
  "Fragment",
]

const RECHARTS = [
  "Area",
  "AreaChart",
  "Bar",
  "BarChart",
  "Brush",
  "CartesianGrid",
  "Cell",
  "ComposedChart",
  "Label",
  "LabelList",
  "Legend",
  "Line",
  "LineChart",
  "Pie",
  "PieChart",
  "PolarAngleAxis",
  "PolarGrid",
  "PolarRadiusAxis",
  "Radar",
  "RadarChart",
  "RadialBar",
  "RadialBarChart",
  "ReferenceArea",
  "ReferenceLine",
  "ResponsiveContainer",
  "Scatter",
  "ScatterChart",
  "Sector",
  "Tooltip",
  "XAxis",
  "YAxis",
  "ZAxis",
]
/**
 * Lapis charts that share a name with a Recharts chart. Inside `ChartContainer`
 * (or `ResponsiveContainer`) the name is Recharts'; on its own it is Lapis'.
 */
const LAPIS_CHARTS = ["BarChart", "LineChart", "AreaChart"]
/** Recharts names that Lapis exports too. Next to a Lapis chart alone they are Lapis'. */
const SHARED_NAMES = ["Label", "Tooltip"]
const RECHARTS_TYPES = ["PieLabelRenderProps", "TooltipProps", "LegendProps"]

/** Lowercase Lapis exports a snippet may use without listing them in `imports`. */
const LAPIS_VALUES = ["toast", "cn", "useForm", "buttonVariants"]

interface ImportLine {
  specifier: string
  names: string[]
  namespace?: string
}

function words(code: string) {
  // Ignore string contents and comments so `"Save"` doesn't import `Save`.
  const stripped = code
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1")
    .replace(/(["'])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
  return new Set(stripped.match(/[A-Za-z_$][\w$]*/g) ?? [])
}

/** Names bound by the snippet itself (declarations and existing imports). */
function declared(code: string) {
  const names = new Set<string>()
  for (const m of code.matchAll(/\b(?:const|let|var|function|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/g)) {
    names.add(m[1]!)
  }
  // Destructuring: const [a, setA] = …, const { a, b } = …
  for (const m of code.matchAll(/\b(?:const|let|var)\s*[[{]([^\]}=]*)[\]}]/g)) {
    for (const part of m[1]!.split(",")) {
      const name = part.split(":").pop()!.trim().replace(/^\.\.\./, "")
      if (/^[A-Za-z_$][\w$]*$/.test(name)) names.add(name)
    }
  }
  for (const m of code.matchAll(/^import\s+([\s\S]*?)\s+from\s+["'][^"']+["']/gm)) {
    for (const part of m[1]!.replace(/[{}]/g, ",").split(",")) {
      const name = part.replace(/^\s*type\s+/, "").split(/\s+as\s+/).pop()!.replace(/^\*\s*/, "").trim()
      if (/^[A-Za-z_$][\w$]*$/.test(name)) names.add(name)
    }
  }
  return names
}

function jsxTags(code: string) {
  // `<Foo` not preceded by an identifier or `)`/`]`, so `useRef<HTMLElement>` is a type, not a tag.
  return new Set([...code.matchAll(/(?<![\w$)\]])<([A-Z][\w$]*)/g)].map((m) => m[1]!))
}

/** Imports the snippet needs that it doesn't already have. */
export function inferImports(code: string, entryImports: readonly string[]): ImportLine[] {
  const used = words(code)
  const own = declared(code)
  const tags = jsxTags(code)
  const need = (name: string) => used.has(name) && !own.has(name)

  const lapis = new Set<string>()
  const lapisTypes = new Set<string>()
  const react = new Set<string>()
  const icons = new Set<string>()
  const charts = new Set<string>()
  const chartTypes = new Set<string>()

  for (const raw of entryImports) {
    const isType = raw.startsWith("type ")
    const name = raw.replace(/^type\s+/, "")
    if (!need(name)) continue
    if (isType) lapisTypes.add(name)
    else lapis.add(name)
  }
  for (const name of LAPIS_VALUES) if (need(name)) lapis.add(name)
  for (const name of REACT_HOOKS) if (need(name)) react.add(name)
  for (const name of RECHARTS_TYPES) if (need(name)) chartTypes.add(name)
  // `Label`, `Tooltip` and `Legend` exist in both: recharts only inside a recharts chart.
  // `BarChart`, `LineChart` and `AreaChart` too: see LAPIS_CHARTS.
  const composed = tags.has("ChartContainer") || tags.has("ResponsiveContainer")
  const isLapisChart = (name: string) => !composed && LAPIS_CHARTS.includes(name)
  const usesRecharts = [...tags].some((tag) => tag.endsWith("Chart") && RECHARTS.includes(tag) && !isLapisChart(tag))
  // Elements passed to a Lapis chart as children (a `ReferenceLine`) come from recharts too.
  const usesLapisChart = [...tags].some(isLapisChart)
  const fromRecharts = (name: string) =>
    RECHARTS.includes(name) && tags.has(name) && (usesRecharts || (usesLapisChart && !SHARED_NAMES.includes(name)))
  for (const name of used) {
    if (own.has(name) || lapis.has(name) || name === "React") continue
    if (/^[A-Z][A-Za-z0-9]*Icon$/.test(name)) icons.add(name)
    else if (isLapisChart(name) && tags.has(name)) lapis.add(name)
    else if (fromRecharts(name)) charts.add(name)
    else if (/^[A-Z]/.test(name) && tags.has(name)) lapis.add(name)
  }

  const lines: ImportLine[] = []
  if (need("React")) lines.push({ specifier: "react", names: [], namespace: "React" })
  if (react.size) lines.push({ specifier: "react", names: [...react].sort() })
  if (icons.size) lines.push({ specifier: "lucide-react", names: [...icons].sort() })
  if (charts.size || chartTypes.size) {
    lines.push({
      specifier: "recharts",
      names: [...[...charts].sort(), ...[...chartTypes].sort().map((n) => `type ${n}`)],
    })
  }
  if (lapis.size || lapisTypes.size) {
    lines.push({
      specifier: "@ctrl-k/lapis",
      names: [...[...lapis].sort(), ...[...lapisTypes].sort().map((n) => `type ${n}`)],
    })
  }
  return lines
}

function formatImport({ specifier, names, namespace }: ImportLine) {
  if (namespace) return `import * as ${namespace} from "${specifier}"`
  const single = `import { ${names.join(", ")} } from "${specifier}"`
  if (single.length <= 100) return single
  return `import {\n${names.map((n) => `  ${n},`).join("\n")}\n} from "${specifier}"`
}

function indent(source: string, depth: number) {
  const pad = "  ".repeat(depth)
  return source
    .split("\n")
    .map((line) => (line.trim() ? pad + line : ""))
    .join("\n")
}

/** `import … from "…"` statements at column 0 (possibly multi-line), hoisted out of the body. */
function splitImports(code: string) {
  const re = /^import\s(?:[^"';]*?\sfrom\s+)?["'][^"']+["'];?[ \t]*$\n?/gm
  const head = (code.match(re) ?? []).map((line) => line.trim()).join("\n")
  return { head, body: code.replace(re, "") }
}

/** Splits `body` into setup statements and the trailing top-level JSX. */
function splitJsx(body: string) {
  const lines = body.split("\n")
  const start = lines.findIndex((line) => /^(<|\{\/\*)/.test(line))
  if (start === -1) return { setup: body.trim(), jsx: "" }
  const setup = lines.slice(0, start).join("\n").trim()
  const jsx = lines.slice(start).join("\n").trim()
  return { setup, jsx }
}

/** Number of top-level JSX nodes (lines at column 0 that open an element or expression). */
function rootCount(jsx: string) {
  return jsx.split("\n").filter((line) => /^(<[A-Za-z>]|\{)/.test(line)).length
}

export function toExampleModule(snippet: string, entryImports: readonly string[], name = "Example"): string {
  const code = snippet.replace(/\r\n/g, "\n").trim()
  const { head, body } = splitImports(code + "\n")

  let module: string
  if (/^export\s+default\b/m.test(body)) {
    module = body.trim()
  } else if (/^export\s+function\s+([A-Z][\w$]*)\s*\(\s*\)/m.test(body)) {
    // A complete component without props: export it as the default.
    const component = /^export\s+function\s+([A-Z][\w$]*)\s*\(\s*\)/m.exec(body)![1]!
    module = `${body.trim()}\n\nexport default ${component}`
  } else if (/^export\s+(?:function|const)\s/m.test(body)) {
    module = body.trim()
  } else {
    const { setup, jsx } = splitJsx(body)
    const root = !jsx ? "null" : rootCount(jsx) > 1 ? `<>\n${indent(jsx, 1)}\n</>` : jsx
    const parts = [setup && indent(setup, 1), `  return (\n${indent(root, 2)}\n  )`].filter(Boolean)
    module = `export default function ${name}() {\n${parts.join("\n\n")}\n}`
  }

  const inferred = inferImports(`${head}\n${module}`, entryImports).map(formatImport)
  const header = [head, ...inferred].filter(Boolean).join("\n")
  return `${header ? `${header}\n\n` : ""}${module}\n`
}
