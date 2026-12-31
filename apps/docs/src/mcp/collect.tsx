/**
 * Collects the docs content that `scripts/generate-mcp-index.mjs` writes to
 * `packages/mcp/data/index.json`: every registry entry (scenario code evaluated
 * with its default control values) and the text of the guide, foundation and
 * example pages, rendered to static markup and split into sections by heading.
 *
 * Loaded in Node through Vite's `runnerImport`, never by the site itself.
 */
import type { ComponentType, ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router"

import * as lapis from "@ctrl-k/lapis-react"
import { Toaster } from "@ctrl-k/lapis-react/components/toast"
import AssistantExample from "@/examples/assistant"
import AuthExample from "@/examples/auth"
import DashboardExample from "@/examples/dashboard"
import { EXAMPLES } from "@/examples/meta"
import OnboardingExample from "@/examples/onboarding"
import SettingsExample from "@/examples/settings"
import { ThemeProvider } from "@/components/theme-provider"
import { SITE_SECTIONS } from "@/lib/site"
import { ColorsPage } from "@/pages/colors"
import { ElevationPage } from "@/pages/foundations/elevation"
import { IconographyPage } from "@/pages/foundations/iconography"
import { MotionPage } from "@/pages/foundations/motion"
import { SpacingAndRadiusPage } from "@/pages/foundations/spacing-and-radius"
import { AccessibilityPage } from "@/pages/guides/accessibility"
import { AiPage } from "@/pages/guides/ai"
import { GenerativeUiPage } from "@/pages/guides/generative-ui"
import { FormsPage } from "@/pages/guides/forms"
import { InstallationPage } from "@/pages/guides/installation"
import { LintingPage } from "@/pages/guides/linting"
import { McpPage } from "@/pages/guides/mcp"
import { ThemingPage } from "@/pages/guides/theming"
import { TypographyPage } from "@/pages/typography"
import { registry } from "@/registry"
import { defaultValues } from "@/registry/scenario"
import type { ComponentDoc, Control } from "@/registry/types"

/* ------------------------------------------------------------------ */
/* Components                                                          */
/* ------------------------------------------------------------------ */

export interface IndexControl {
  name: string
  label: string
  type: Control["type"]
  default: boolean | string | number
  options?: readonly string[]
  description?: string
  propType?: string
}

export interface IndexProp {
  name: string
  type: string
  default: string
  description?: string
}

export interface IndexScenario {
  id: string
  name: string
  description?: string
  controls: IndexControl[]
  /** Ready-to-paste code: import lines plus the JSX with default control values. */
  code: string
}

export interface IndexComponent
  extends Pick<ComponentDoc, "slug" | "name" | "description" | "category" | "tags" | "importPath" | "imports" | "usage" | "a11y"> {
  subpath?: string
  anatomy: { name: string; description: string }[]
  /** `import { … } from "@ctrl-k/lapis"` for the documented exports. */
  importLine: string
  path: string
  props: IndexProp[]
  scenarios: IndexScenario[]
}

/** Every runtime export of the library barrel (`@ctrl-k/lapis` re-exports it). */
export const LAPIS_EXPORTS: string[] = Object.keys(lapis).sort()
// The meta package generates each public subpath from its matching React component module.
const componentModules = import.meta.glob<Record<string, unknown>>(
  ["../../../../packages/react/src/components/**/*.{ts,tsx}", "!**/__*/**", "!**/*.{test,spec,stories}.{ts,tsx}", "!**/*.d.ts"],
  { eager: true },
)
export const LAPIS_SUBPATH_EXPORTS = Object.fromEntries(
  Object.entries(componentModules).sort(([a], [b]) => a.localeCompare(b)).map(([path, exports]) => [
    "@ctrl-k/lapis/" + path.split("/src/components/")[1].replace(/\.tsx?$/, ""),
    Object.keys(exports).sort(),
  ]),
)
const EXPORT_SET = new Set(LAPIS_EXPORTS)

const REACT_HOOKS = ["useState", "useEffect", "useRef", "useMemo", "useCallback", "useId", "useTransition"]

/** Builds the import lines a snippet needs from the identifiers it uses. */
export function importsFor(code: string): string {
  if (/^\s*import\s/m.test(code)) return ""
  const identifiers = new Set(code.match(/\b[A-Za-z_$][\w$]*\b/g) ?? [])
  const fromLapis = [...identifiers].filter((name) => EXPORT_SET.has(name)).sort()
  const icons = [...new Set(code.match(/<([A-Z]\w*Icon)\b/g)?.map((tag) => tag.slice(1)) ?? [])]
    .filter((name) => !EXPORT_SET.has(name))
    .sort()
  const hooks = REACT_HOOKS.filter((hook) => identifiers.has(hook))
  const lines: string[] = []
  if (hooks.length) lines.push(`import { ${hooks.join(", ")} } from "react"`)
  if (icons.length) lines.push(`import { ${icons.join(", ")} } from "lucide-react"`)
  if (fromLapis.length) lines.push(`import { ${fromLapis.join(", ")} } from "@ctrl-k/lapis"`)
  return lines.join("\n")
}

function controlType(control: Control): string {
  if (control.propType) return control.propType
  switch (control.type) {
    case "boolean":
      return "boolean"
    case "select":
      return control.options.map((option) => JSON.stringify(option)).join(" | ")
    case "number":
    case "range":
      return "number"
    default:
      return "string"
  }
}

function toControl(control: Control): IndexControl {
  return {
    name: control.name,
    label: control.label,
    type: control.type,
    default: control.defaultValue,
    ...(control.type === "select" ? { options: control.options } : {}),
    ...(control.description ? { description: control.description } : {}),
    ...(control.propType ? { propType: control.propType } : {}),
  }
}

/** Control -> prop table, first definition wins. Controls typed `—` are demo-only, not props. */
function propsOf(doc: ComponentDoc): IndexProp[] {
  const props = new Map<string, IndexProp>()
  for (const scenario of doc.scenarios) {
    for (const control of scenario.controls) {
      if (control.propType === "—" || props.has(control.name)) continue
      // Controls named after a prop with a dash use the label (`ariaLabel` -> `aria-label`).
      const name = /^[a-z]+-[a-z-]+$/.test(control.label) ? control.label : control.name
      props.set(control.name, {
        name,
        type: controlType(control),
        default: JSON.stringify(control.defaultValue),
        ...(control.description ? { description: control.description } : {}),
      })
    }
  }
  return [...props.values()]
}

export function collectComponents(): IndexComponent[] {
  return registry.map((doc) => {
    const importFrom = doc.importPath || "@ctrl-k/lapis"
    return {
      slug: doc.slug,
      name: doc.name,
      description: doc.description,
      category: doc.category,
      tags: doc.tags,
      importPath: importFrom,
      ...(doc.subpath ? { subpath: doc.subpath } : {}),
      imports: doc.imports,
      importLine: `import { ${doc.imports.join(", ")} } from "${importFrom}"`,
      path: `/components/${doc.slug}`,
      usage: doc.usage,
      anatomy: doc.anatomy ?? [],
      a11y: doc.a11y,
      props: propsOf(doc),
      scenarios: doc.scenarios.map((scenario) => {
        const code = scenario.code(defaultValues(scenario.controls)).trim()
        const imports = importsFor(code)
        return {
          id: scenario.id,
          name: scenario.name,
          ...(scenario.description ? { description: scenario.description } : {}),
          controls: scenario.controls.map(toControl),
          code: imports ? `${imports}\n\n${code}` : code,
        }
      }),
    }
  })
}

/* ------------------------------------------------------------------ */
/* Articles                                                            */
/* ------------------------------------------------------------------ */

export type ArticleKind = "guide" | "foundation" | "example"

export interface ArticleSection {
  id: string
  heading: string
  text: string
}

export interface IndexArticle {
  slug: string
  kind: ArticleKind
  title: string
  description: string
  path: string
  sections: ArticleSection[]
}

/** Content pages by route. Index pages (home, playground, lists) and Contributing, which is for maintainers, are left out. */
const PAGES: Record<string, ComponentType> = {
  "/guides/installation": InstallationPage,
  "/guides/mcp": McpPage,
  "/guides/theming": ThemingPage,
  "/guides/forms": FormsPage,
  "/guides/ai": AiPage,
  "/guides/generative-ui": GenerativeUiPage,
  "/guides/accessibility": AccessibilityPage,
  "/guides/linting": LintingPage,
  "/foundations/colors": ColorsPage,
  "/foundations/typography": TypographyPage,
  "/foundations/spacing-and-radius": SpacingAndRadiusPage,
  "/foundations/elevation": ElevationPage,
  "/foundations/motion": MotionPage,
  "/foundations/iconography": IconographyPage,
}

/** Example apps by slug (`examples/meta.ts` loads them lazily; the runner can't). */
const EXAMPLE_COMPONENTS: Record<string, ComponentType> = {
  dashboard: DashboardExample,
  settings: SettingsExample,
  assistant: AssistantExample,
  onboarding: OnboardingExample,
  auth: AuthExample,
}

/** Wraps a page in the providers `main.tsx` mounts. All of them are server-safe. */
function withProviders(path: string, page: ReactNode) {
  return (
    <ThemeProvider forcedTheme="light">
      <Toaster>
        <MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>
      </Toaster>
    </ThemeProvider>
  )
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  middot: "·",
  times: "×",
  rarr: "→",
}

function decode(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1] === "x" || entity[1] === "X" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    return ENTITIES[entity.toLowerCase()] ?? match
  })
}

const stripTags = (html: string) => decode(html.replace(/<[^>]+>/g, ""))

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
}

/** Markup -> readable text: block elements become line breaks, code blocks stay fenced. */
export function htmlToText(html: string, { dropButtons = true } = {}): string {
  const blocks: string[] = []
  let source = html
    .replace(/<(svg|script|style|template)\b[\s\S]*?<\/\1>/g, "")
    // Tooltip content, sr-only duplicates and the like.
    .replace(/<[^>]+aria-hidden="true"[^>]*\/>/g, "")
  if (dropButtons) source = source.replace(/<button\b[\s\S]*?<\/button>/g, "")
  source = source
    // Language badges in code block headers.
    .replace(/<span[^>]*data-slot="badge"[^>]*>[\s\S]*?<\/span><\/span>/g, "")
    .replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/g, (_, inner: string) => {
      blocks.push(stripTags(inner).replace(/\n+$/, ""))
      return `\n\uE000${blocks.length - 1}\uE000\n`
    })
    // Adjacent inline elements ("neutral.50</span><span>oklch(…)") need a space between them.
    .replace(/<\/(span|code|small|strong|em|a|kbd)>(?=<)/g, "</$1> ")
    .replace(/<\/(td|th)>/g, " | ")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<\/?(p|div|li|ul|ol|tr|table|thead|tbody|section|figure|figcaption|h[1-6]|dt|dd|dl|blockquote|header|footer|nav|form|fieldset|legend|label)\b[^>]*>/g, "\n")
  const text = stripTags(source)
    .split("\n")
    .map((line) => line.replace(/[ \t ]+/g, " ").replace(/\s*\|\s*$/, "").trim())
    .filter((line, index, lines) => line !== "" || (index > 0 && lines[index - 1] !== ""))
    .join("\n")
    .replace(/\uE000(\d+)\uE000/g, (_, index: string) => "```\n" + blocks[Number(index)] + "\n```")
  return text.replace(/\n{3,}/g, "\n\n").trim()
}

/** Splits rendered markup into sections at `h1`–`h3`. */
export function sectionsFromHtml(html: string, options?: { dropButtons?: boolean }): ArticleSection[] {
  const headings = [...html.matchAll(/<h([1-3])\b([^>]*)>([\s\S]*?)<\/h\1>/g)]
  const sections: ArticleSection[] = []
  const push = (heading: string, id: string, body: string) => {
    const text = htmlToText(body, options)
    if (!text && sections.length > 0) return
    sections.push({ id, heading, text })
  }
  if (headings.length === 0) {
    push("", "content", html)
    return sections
  }
  const first = headings[0]!
  // Before an h1 there is only the page eyebrow; before anything else, real content.
  if (first.index > 0 && first[1] !== "1") {
    const intro = htmlToText(html.slice(0, first.index), options)
    if (intro) sections.push({ id: "intro", heading: "", text: intro })
  }
  headings.forEach((match, index) => {
    const heading = stripTags(match[3]!).replace(/\s+/g, " ").trim()
    const attrId = /\bid="([^"]+)"/.exec(match[2]!)?.[1]?.replace(/-heading$/, "")
    const start = match.index + match[0].length
    const end = headings[index + 1]?.index ?? html.length
    push(heading, attrId ?? (match[1] === "1" ? "intro" : slugify(heading)), html.slice(start, end))
  })
  // A heading followed directly by a sub-heading leaves an empty section; drop it. Ids stay unique.
  const seen = new Map<string, number>()
  return sections
    .filter((section, index) => section.text || index === sections.length - 1)
    .map((section) => {
      const count = seen.get(section.id) ?? 0
      seen.set(section.id, count + 1)
      return count ? { ...section, id: `${section.id}-${count + 1}` } : section
    })
}

function render(path: string, Page: ComponentType): string {
  return renderToStaticMarkup(withProviders(path, <Page />))
}

export function collectArticles(): IndexArticle[] {
  const meta = new Map(SITE_SECTIONS.flatMap((section) => section.pages.map((page) => [page.to, { section: section.title, page }] as const)))
  const articles: IndexArticle[] = []

  for (const [path, Page] of Object.entries(PAGES)) {
    const entry = meta.get(path)
    if (!entry) throw new Error(`${path} is not listed in lib/site.ts`)
    articles.push({
      slug: path.split("/").pop()!,
      kind: path.startsWith("/guides/") ? "guide" : "foundation",
      title: entry.page.title,
      description: entry.page.description,
      path,
      sections: sectionsFromHtml(render(path, Page)),
    })
  }

  for (const example of EXAMPLES) {
    const Example = EXAMPLE_COMPONENTS[example.slug]
    if (!Example) throw new Error(`Add the ${example.slug} example to EXAMPLE_COMPONENTS in src/mcp/collect.tsx`)
    const path = `/examples/${example.slug}`
    const sections = sectionsFromHtml(render(path, Example), { dropButtons: false })
    articles.push({
      slug: example.slug,
      kind: "example",
      title: example.title,
      description: `${example.description} Main components: ${example.components.join(", ")}.`,
      path,
      sections: [
        {
          id: "source",
          heading: "Source",
          text: `apps/docs/src/examples/${example.slug}.tsx in the Lapis repo; open it in the docs playground from ${path}.`,
        },
        ...sections,
      ],
    })
  }

  return articles
}
