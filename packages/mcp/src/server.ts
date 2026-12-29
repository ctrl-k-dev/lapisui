import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js"
import { z } from "zod"

import { DEFAULT_DOCS_URL, docsUrl, loadIndex, type LapisIndex } from "./data"
import {
  articleMarkdown,
  COMPONENT_PARTS,
  componentJson,
  componentMarkdown,
  indexOverview,
  lapisGuidance,
  rulesMarkdown,
} from "./format"
import { createReviewer } from "./review/index"
import { createSearch, SEARCH_KINDS, type LapisSearch } from "./search"

export interface ServerOptions {
  /** Docs site used for links. Defaults to `LAPIS_DOCS_URL`, then http://localhost:5173. */
  docsUrl?: string
  /** A preloaded index (tests); defaults to `data/index.json`. */
  index?: LapisIndex
}

const text = (value: string) => ({ content: [{ type: "text" as const, text: value }] })
const json = (value: unknown) => text(JSON.stringify(value, null, 2))
const failure = (message: string) => ({ content: [{ type: "text" as const, text: message }], isError: true })

export function serverInstructions(index: LapisIndex): string {
  return [
    `Lapis design system docs (${index.library.name} ${index.library.version}: ${index.components.length} components, ${index.articles.length} guides/foundations/examples, ${index.rules.length} usage rules).`,
    `Import components from "@ctrl-k/lapis" (never @ctrl-k/lapis-react or /components/ paths); in Next.js Server Components built with webpack, import from "@ctrl-k/lapis/<component>" instead. Parts are Base UI: use the render prop, not asChild. Style with variants and semantic tokens; className is for layout.`,
    "Workflow: search or list_components to pick components → get_component for usage, props, a11y and ready-to-paste code → write the UI → review_code on the result and fix what it reports.",
    "Other tools: get_article (guides such as ai, forms, accessibility; foundations; example apps), get_tokens (semantic and primitive tokens, light/dark).",
    "Resources: lapis://index, lapis://components/{slug}, lapis://articles/{slug}, lapis://rules. Prompts: use-lapis, review-with-lapis.",
  ].join("\n")
}

// The HTTP transport creates a server per request; build the search index once.
const cache = new WeakMap<LapisIndex, Map<string, { search: LapisSearch; review: ReturnType<typeof createReviewer> }>>()

function toolsFor(index: LapisIndex, baseUrl: string) {
  let byUrl = cache.get(index)
  if (!byUrl) cache.set(index, (byUrl = new Map()))
  let tools = byUrl.get(baseUrl)
  if (!tools) byUrl.set(baseUrl, (tools = { search: createSearch(index, baseUrl), review: createReviewer(index, baseUrl) }))
  return tools
}

/** Creates the Lapis MCP server (not yet connected to a transport). */
export function createServer(options: ServerOptions = {}): McpServer {
  const index = options.index ?? loadIndex()
  const baseUrl = options.docsUrl ?? process.env.LAPIS_DOCS_URL ?? DEFAULT_DOCS_URL
  const { search, review } = toolsFor(index, baseUrl)
  const components = new Map(index.components.map((c) => [c.slug, c]))
  const articles = new Map(index.articles.map((a) => [a.slug, a]))
  const categories = [...new Set(index.components.map((c) => c.category))] as [string, ...string[]]

  const server = new McpServer(
    { name: "lapis", title: "Lapis design system", version: index.library.version },
    { instructions: serverInstructions(index), capabilities: { logging: {} } }
  )

  const suggestSlugs = (query: string, kinds: ("component" | "article")[]) =>
    search
      .search(query, { kinds, limit: 5 })
      .map((hit) => hit.id.split("#")[0])
      .filter((slug, i, all) => all.indexOf(slug) === i)
      .join(", ")

  /* Tools ----------------------------------------------------------------- */

  server.registerTool(
    "list_components",
    {
      title: "List Lapis components",
      description: `List every Lapis component (slug, name, description, category, tags, import line). Filter by category: ${categories.join(", ")}.`,
      inputSchema: { category: z.enum(categories).optional().describe("Only components in this category.") },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ category }) => {
      const list = index.components
        .filter((c) => !category || c.category === category)
        .map((c) => ({
          slug: c.slug,
          name: c.name,
          description: c.description,
          category: c.category,
          tags: c.tags,
          import: c.importLine,
        }))
      return json({ count: list.length, components: list })
    }
  )

  server.registerTool(
    "get_component",
    {
      title: "Get a Lapis component",
      description:
        "Full docs for one component: import line, usage guidance, anatomy, props, accessibility (keyboard, ARIA, WCAG notes) and scenarios with ready-to-paste code including imports. Use `include` to trim the response.",
      inputSchema: {
        slug: z.string().describe('Component slug, e.g. "button", "alert-dialog", "dropdown-menu".'),
        include: z
          .array(z.enum(COMPONENT_PARTS))
          .optional()
          .describe('Parts to return. Default: all. "code" returns only scenario code; "scenarios" adds the controls.'),
        format: z.enum(["markdown", "json"]).optional().describe("Default markdown."),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ slug, include, format }) => {
      const key = slug.trim().toLowerCase().replace(/\s+/g, "-")
      const component = components.get(key) ?? index.components.find((c) => c.name.toLowerCase() === slug.trim().toLowerCase())
      if (!component) {
        return failure(`No component "${slug}". Closest matches: ${suggestSlugs(slug, ["component"]) || "none"}. Use list_components to see all.`)
      }
      const parts = include?.length ? include : COMPONENT_PARTS
      return format === "json"
        ? json(componentJson(component, parts, baseUrl))
        : text(componentMarkdown(component, parts, baseUrl))
    }
  )

  server.registerTool(
    "search",
    {
      title: "Search the Lapis docs",
      description:
        "Ranked full-text search over components, guide/foundation/example sections, tokens and usage rules (fuzzy and prefix matching, names weigh more than body text). Each hit has a `why` snippet and a docs URL.",
      inputSchema: {
        query: z.string().min(1).describe('What you need, e.g. "confirm before deleting", "form validation", "muted text color".'),
        kinds: z.array(z.enum(SEARCH_KINDS)).optional().describe("Restrict to these kinds. Default: all."),
        limit: z.number().int().min(1).max(50).optional().describe("Default 10."),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ query, kinds, limit }) => json({ query, results: search.search(query, { kinds, limit }) })
  )

  server.registerTool(
    "get_article",
    {
      title: "Get a Lapis guide, foundation or example",
      description: `A docs page as text sections. Slugs: ${index.articles.map((a) => a.slug).join(", ")}.`,
      inputSchema: {
        slug: z.string().describe('Article slug, e.g. "ai", "forms", "colors", "dashboard".'),
        section: z.string().optional().describe("Return only this section id (from a search hit or a previous call)."),
        format: z.enum(["markdown", "json"]).optional().describe("Default markdown."),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ slug, section, format }) => {
      const [articleSlug, anchor] = slug.trim().toLowerCase().split("#") as [string, string | undefined]
      const article = articles.get(articleSlug)
      if (!article) {
        return failure(`No article "${slug}". Closest: ${suggestSlugs(slug, ["article"]) || "none"}. Available: ${[...articles.keys()].join(", ")}.`)
      }
      const sectionId = section ?? anchor
      if (sectionId && !article.sections.some((s) => s.id === sectionId)) {
        return failure(`"${article.slug}" has no section "${sectionId}". Sections: ${article.sections.map((s) => s.id).join(", ")}.`)
      }
      if (format === "json") {
        return json({
          ...article,
          docsUrl: docsUrl(baseUrl, article.path),
          sections: sectionId ? article.sections.filter((s) => s.id === sectionId) : article.sections,
        })
      }
      return text(articleMarkdown(article, baseUrl, sectionId))
    }
  )

  server.registerTool(
    "get_tokens",
    {
      title: "Get Lapis design tokens",
      description:
        'Semantic tokens (light and dark values, CSS variable, Tailwind utilities) and primitives. `group` filters: "semantic", "primitive", a semantic group (color, chart, sidebar, ai, shadow, elevation-border) or a primitive group (neutral, blue, red, orange, amber, green, teal, violet, pink, layer, radius, duration, easing, font, weight, text…).',
      inputSchema: {
        group: z.string().optional(),
        theme: z.enum(["light", "dark"]).optional().describe("Return only this theme's semantic values."),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ group, theme }) => {
      const g = group?.trim().toLowerCase()
      const semantic = index.tokens.semantic
        .filter((t) => !g || g === "semantic" || t.group === g)
        .map(({ light, dark, ...rest }) => (theme ? { ...rest, value: theme === "light" ? light : dark } : { ...rest, light, dark }))
      const primitives = index.tokens.primitives.filter((t) => !g || g === "primitive" || t.group === g)
      const result = {
        ...(theme ? { theme } : {}),
        semantic: g === "primitive" ? [] : semantic,
        primitives: g === "semantic" ? [] : primitives,
        notes: index.tokens.notes,
      }
      if (!result.semantic.length && !result.primitives.length) {
        const groups = [...new Set([...index.tokens.semantic, ...index.tokens.primitives].map((t) => t.group))]
        return failure(`No tokens in group "${group}". Groups: semantic, primitive, ${groups.join(", ")}.`)
      }
      return json(result)
    }
  )

  server.registerTool(
    "review_code",
    {
      title: "Review code against Lapis rules",
      description:
        "Reviews React/TSX that uses Lapis: runs Oxlint with the Lapis preset (@shadcn/lint + Lapis rules) and TSX checks for composition and accessibility (overlay titles, icon button and form labels, items in groups, TabsList, imports, unknown components, raw colors, space-* utilities). Returns findings with line, suggestion and docs URL, a 0–100 score and the top suggestions. Pass `code` (a snippet or module) or `files` (paths on this machine).",
      inputSchema: {
        code: z.string().optional().describe("TSX source: a component file or bare JSX."),
        files: z.array(z.string()).max(200).optional().describe("Absolute (or cwd-relative) paths to .tsx/.ts/.jsx/.js files."),
        filename: z.string().optional().describe('Name for `code`, e.g. "page.jsx". Default "snippet.tsx".'),
        framework: z.enum(["react"]).optional().describe("Only React is supported."),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ code, files, filename }) => {
      try {
        return json(await review({ code, files, filename }))
      } catch (error) {
        return failure((error as Error).message)
      }
    }
  )

  /* Resources --------------------------------------------------------------- */

  server.registerResource(
    "index",
    "lapis://index",
    { title: "Lapis index", description: "Components, articles and rules at a glance.", mimeType: "application/json" },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(indexOverview(index, baseUrl), null, 2) }],
    })
  )

  server.registerResource(
    "rules",
    "lapis://rules",
    { title: "Lapis usage rules", description: "Every rule review_code reports, with bad and good snippets.", mimeType: "text/markdown" },
    async (uri) => ({ contents: [{ uri: uri.href, mimeType: "text/markdown", text: rulesMarkdown(index.rules, baseUrl) }] })
  )

  server.registerResource(
    "component",
    new ResourceTemplate("lapis://components/{slug}", {
      list: async () => ({
        resources: index.components.map((c) => ({
          uri: `lapis://components/${c.slug}`,
          name: c.name,
          description: c.description,
          mimeType: "text/markdown",
        })),
      }),
      complete: { slug: (value) => [...components.keys()].filter((slug) => slug.startsWith(value)) },
    }),
    { title: "Lapis component", description: "One component's docs as Markdown.", mimeType: "text/markdown" },
    async (uri, { slug }) => {
      const component = components.get(String(slug))
      if (!component) throw new Error(`Unknown component: ${String(slug)}`)
      return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: componentMarkdown(component, COMPONENT_PARTS, baseUrl) }] }
    }
  )

  server.registerResource(
    "article",
    new ResourceTemplate("lapis://articles/{slug}", {
      list: async () => ({
        resources: index.articles.map((a) => ({
          uri: `lapis://articles/${a.slug}`,
          name: a.title,
          description: a.description,
          mimeType: "text/markdown",
        })),
      }),
      complete: { slug: (value) => [...articles.keys()].filter((slug) => slug.startsWith(value)) },
    }),
    { title: "Lapis article", description: "A guide, foundation or example page as Markdown.", mimeType: "text/markdown" },
    async (uri, { slug }) => {
      const article = articles.get(String(slug))
      if (!article) throw new Error(`Unknown article: ${String(slug)}`)
      return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: articleMarkdown(article, baseUrl) }] }
    }
  )

  /* Prompts ------------------------------------------------------------------ */

  server.registerPrompt(
    "use-lapis",
    {
      title: "Build UI with Lapis",
      description: "Lapis import conventions, composition and accessibility rules, and which tools to use.",
      argsSchema: { task: z.string().optional().describe("What you are building.") },
    },
    ({ task }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: lapisGuidance(index) + (task ? `\n\n## Task\n\n${task}` : ""),
          },
        },
      ],
    })
  )

  server.registerPrompt(
    "review-with-lapis",
    {
      title: "Review code with Lapis",
      description: "Runs review_code on the code and asks for a fixed version.",
      argsSchema: { code: z.string().describe("The TSX to review.") },
    },
    async ({ code }) => {
      const result = await review({ code })
      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                "Review this React code against the Lapis design system and fix it.",
                "",
                "```tsx",
                code,
                "```",
                "",
                `review_code found: ${result.summary.text}`,
                "",
                "```json",
                JSON.stringify({ findings: result.findings, topSuggestions: result.topSuggestions }, null, 2),
                "```",
                "",
                "Fix every error and warning (use get_component for the right composition), keep behavior the same, then run review_code again. Explain any finding you think is a false positive.",
              ].join("\n"),
            },
          },
        ],
      }
    }
  )

  return server
}
