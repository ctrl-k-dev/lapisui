// Generates packages/mcp/data/index.json, the knowledge base of the Lapis MCP
// server (@ctrl-k/lapis-mcp), from:
// - the docs registry (src/registry): every component with its usage, anatomy,
//   a11y notes, a control -> prop table and each scenario's code evaluated with
//   its default control values, prefixed with the imports it needs;
// - the guide, foundation and example pages, rendered with renderToStaticMarkup
//   inside the app's providers and reduced to text sections (src/mcp/collect.tsx);
// - docs/research/ai-ux-patterns.md;
// - packages/tokens/dist/tokens.json (semantic tokens for light and dark, primitives);
// - the usage rules in ./mcp-rules.mjs (checked against the oxlint preset).
//
// Runs in the docs `build` and on demand: pnpm --filter @ctrl-k/lapis-docs mcp-index
// The file is only rewritten when its content (ignoring `generatedAt`) changes.
import { readdir, readFile, writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { runnerImport } from "vite"

import { RULES } from "./mcp-rules.mjs"

const url = (path) => fileURLToPath(new URL(path, import.meta.url))
const root = url("..")
const outFile = url("../../../packages/mcp/data/index.json")

const { module } = await runnerImport("/src/mcp/collect.tsx", {
  root,
  configFile: false,
  logLevel: "warn",
  resolve: {
    alias: [
      { find: /^@\//, replacement: url("../src/") },
      // Same source aliases as vite.config.ts, so this works without a built dist.
      {
        find: /^@ctrl-k\/lapis-react\/(components|lib|hooks)\//,
        replacement: url("../../../packages/react/src/$1/"),
      },
      { find: /^@ctrl-k\/lapis-react$/, replacement: url("../../../packages/react/src/index.ts") },
      // `?raw` example sources are not needed here.
      { find: /^@ctrl-k\/lapis$/, replacement: url("../../../packages/react/src/index.ts") },
      { find: /^@ctrl-k\/lapis\/(?!globals\.css$)([^/]+)$/, replacement: url("../../../packages/react/src/components/$1.tsx") },
    ],
  },
})

const { collectComponents, collectArticles, LAPIS_EXPORTS } = module

/* Components and articles ------------------------------------------------ */

const components = collectComponents()
const articles = collectArticles()

const research = await readFile(url("../../../docs/research/ai-ux-patterns.md"), "utf8")
articles.push(markdownArticle(research, {
  slug: "ai-ux-patterns",
  kind: "research",
  path: "/guides/ai",
  description: "Research notes behind the AI guide and components: patterns, sources and accessibility of AI features.",
}))

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
}

/** Splits markdown at `#`–`###` headings. */
function markdownArticle(source, meta) {
  const sections = []
  let current = { id: "intro", heading: "", lines: [] }
  let title = meta.slug
  let fenced = false
  for (const line of source.split("\n")) {
    if (line.startsWith("```")) fenced = !fenced
    const match = !fenced && /^(#{1,3})\s+(.*)$/.exec(line)
    if (match) {
      if (match[1] === "#") title = match[2].trim()
      sections.push(current)
      current = { id: match[1] === "#" ? "intro" : slugify(match[2]), heading: match[2].trim(), lines: [] }
    } else {
      current.lines.push(line)
    }
  }
  sections.push(current)
  return {
    ...meta,
    title,
    sections: sections
      .map(({ id, heading, lines }) => ({ id, heading, text: lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() }))
      .filter((section) => section.text),
  }
}

/* Tokens ---------------------------------------------------------------- */

const tokensJson = JSON.parse(await readFile(url("../../../packages/tokens/dist/tokens.json"), "utf8"))
const tokensCss = await readFile(url("../../../packages/tokens/dist/css/tokens.css"), "utf8")
const definedVars = new Set([...tokensCss.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))
const cssVar = (...candidates) => candidates.find((name) => definedVars.has(name))

const COLOR = /^oklch\(|^#|^rgb/
const semantic = new Map()
const primitives = []
for (const [key, value] of Object.entries(tokensJson)) {
  const m = /^semantic\.(light|dark)\.(.+)$/.exec(key)
  if (m) {
    const [, theme, name] = m
    const entry = semantic.get(name) ?? { name, light: undefined, dark: undefined }
    entry[theme] = value
    semantic.set(name, entry)
    continue
  }
  const group = key.split(".")[0]
  const dashed = key.replace(/\./g, "-")
  primitives.push({
    name: key,
    group,
    value,
    cssVar: cssVar(`--lapis-${dashed}`, `--${dashed}`, group === "radius" ? "--radius" : ""),
  })
}

const semanticGroup = (name) =>
  name.startsWith("shadow.") ? "shadow"
  : name.startsWith("elevation-border.") ? "elevation-border"
  : name.startsWith("chart-") ? "chart"
  : name.startsWith("sidebar") ? "sidebar"
  : name.startsWith("ai") ? "ai"
  : "color"

const tokens = {
  semantic: [...semantic.values()].map(({ name, light, dark }) => {
    const dashed = name.replace(/\./g, "-")
    const isColor = COLOR.test(light ?? "")
    return {
      name: dashed,
      group: semanticGroup(name),
      light,
      dark,
      cssVar: cssVar(`--${dashed}`),
      ...(isColor && !name.includes(".") ? { utilities: [`bg-${dashed}`, `text-${dashed}`, `border-${dashed}`] } : {}),
      ...(name.startsWith("shadow.") ? { utilities: [`shadow-${name.slice(7)}`] } : {}),
    }
  }),
  primitives,
  notes: [
    "Use semantic tokens in app code (bg-background, text-muted-foreground, border-border, bg-primary text-primary-foreground). They switch between light and dark automatically.",
    "Primitive palette steps (blue.500, neutral.200, ...) back the semantic tokens; don't use them as Tailwind classes (bg-blue-500) in app code.",
    "Layers (z-index) and shadows are owned by the components; see the Elevation foundation page.",
  ],
}

/* Rules ----------------------------------------------------------------- */

const preset = JSON.parse(await readFile(url("../../../packages/oxlint-config/index.json"), "utf8"))
const covered = new Set(RULES.flatMap((rule) => rule.lint ?? []))
const lintCode = (key) => (key.includes("/") ? key.replace(/^([\w-]+)\/(.+)$/, "$1($2)") : `eslint(${key})`)
for (const key of Object.keys(preset.rules)) {
  if (!/^(shadcn|lapis)\/|^no-restricted-imports$/.test(key)) continue
  if (!covered.has(lintCode(key))) throw new Error(`mcp-rules.mjs has no rule for the preset's ${key}`)
}
const ids = new Set()
for (const rule of RULES) {
  if (ids.has(rule.id)) throw new Error(`Duplicate rule id ${rule.id}`)
  ids.add(rule.id)
}

/* Write ----------------------------------------------------------------- */

// Type-only exports (props, form APIs…), so `import { type ButtonProps }` isn't reported as unknown.
const reactSrc = url("../../../packages/react/src/")
const typeExports = new Set()
const typeFiles = ["index.ts"]
for (const dir of ["components", "lib", "hooks"]) {
  for (const file of await readdir(`${reactSrc}${dir}`)) {
    if (/\.tsx?$/.test(file) && !file.includes(".test.")) typeFiles.push(`${dir}/${file}`)
  }
}
for (const file of typeFiles) {
  const source = await readFile(`${reactSrc}${file}`, "utf8")
  for (const m of source.matchAll(/export\s+(?:declare\s+)?(?:interface|type)\s+([A-Z]\w*)/g)) typeExports.add(m[1])
  for (const m of source.matchAll(/export\s+type\s*\{([^}]*)\}/g))
    for (const name of m[1].split(",")) if (name.trim()) typeExports.add(name.trim().split(/\s+as\s+/).pop())
}

const lapisPkg = JSON.parse(await readFile(url("../../../packages/lapis/package.json"), "utf8"))

const conventions = {
  package: "@ctrl-k/lapis",
  importExample: 'import { Button, Dialog, DialogContent, DialogTitle } from "@ctrl-k/lapis"',
  subpathPattern: "@ctrl-k/lapis/<slug>",
  subpathExample: 'import { Button } from "@ctrl-k/lapis/button"',
  stylesheet: '@import "@ctrl-k/lapis/globals.css"; (in the app stylesheet that imports Tailwind v4)',
  providers: "If the app uses toasts, wrap it in <Toaster> (from @ctrl-k/lapis). For light and dark themes, use <ThemeProvider> (see the theming guide).",
  forbiddenImports: [
    "@ctrl-k/lapis-react (internal package)",
    "@ctrl-k/lapis-react/components/* and @ctrl-k/lapis/components/* (shadcn CLI paths only)",
    "@/components/ui/* (vendored shadcn copies)",
  ],
  primitives: "Base UI: compose with the `render` prop (render={<Button />}), never `asChild`.",
  icons: "lucide-react. Inside Button, icons take data-icon=\"inline-start\" | \"inline-end\" and no size classes.",
  forms: "TanStack Form via useForm from @ctrl-k/lapis; layout with FieldGroup + Field + FieldLabel.",
  lint: "Apps lint with oxlint + @ctrl-k/lapis-oxlint-config (see /guides/linting).",
  exports: LAPIS_EXPORTS,
  typeExports: [...typeExports].filter((name) => !LAPIS_EXPORTS.includes(name)).sort(),
}

const body = {
  library: { name: "@ctrl-k/lapis", version: lapisPkg.version },
  conventions,
  components,
  articles,
  tokens,
  rules: RULES,
}

const previous = await readFile(outFile, "utf8").catch(() => "")
const strip = (json) => json.replace(/"generatedAt": "[^"]*",\n\s*/, "")
const next = JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), ...body }, null, 1) + "\n"
if (strip(previous) !== strip(next)) {
  await writeFile(outFile, next)
}
const kb = (Buffer.byteLength(next) / 1024).toFixed(0)
console.log(
  `mcp index: ${components.length} components, ${articles.length} articles, ${tokens.semantic.length + primitives.length} tokens, ${RULES.length} rules (${kb} kB)` +
    (strip(previous) === strip(next) ? ", unchanged" : ""),
)
