import { docsUrl, type Article, type ComponentEntry, type LapisIndex, type Rule } from "./data.ts"

export const COMPONENT_PARTS = ["usage", "anatomy", "props", "a11y", "scenarios", "code"] as const
export type ComponentPart = (typeof COMPONENT_PARTS)[number]

const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\n/g, " ")

/** A component doc as JSON, limited to the requested parts. */
export function componentJson(c: ComponentEntry, include: readonly ComponentPart[], baseUrl: string) {
  const has = (part: ComponentPart) => include.includes(part)
  return {
    slug: c.slug,
    name: c.name,
    description: c.description,
    category: c.category,
    tags: c.tags,
    import: c.importLine,
    ...(c.subpath ? { subpathImport: `import { ${c.imports[0]} } from "@ctrl-k/lapis/${c.subpath}"` } : {}),
    docsUrl: docsUrl(baseUrl, c.path),
    ...(has("usage") ? { usage: c.usage } : {}),
    ...(has("anatomy") ? { anatomy: c.anatomy } : {}),
    ...(has("props") ? { props: c.props } : {}),
    ...(has("a11y") ? { a11y: c.a11y } : {}),
    ...(has("scenarios")
      ? { scenarios: c.scenarios }
      : has("code")
        ? { scenarios: c.scenarios.map(({ id, name, code }) => ({ id, name, code })) }
        : {}),
  }
}

export function componentMarkdown(c: ComponentEntry, include: readonly ComponentPart[], baseUrl: string): string {
  const has = (part: ComponentPart) => include.includes(part)
  const out: string[] = [`# ${c.name}`, "", c.description, "", "```tsx", c.importLine]
  if (c.subpath) out.push(`// or: import { ${c.imports[0]} } from "@ctrl-k/lapis/${c.subpath}"`)
  out.push("```", "", `Category: ${c.category} · Tags: ${c.tags.join(", ")} · Docs: ${docsUrl(baseUrl, c.path)}`)

  if (has("usage") && c.usage.length) out.push("", "## Usage", "", ...c.usage.map((line) => `- ${line}`))
  if (has("anatomy") && c.anatomy.length) {
    out.push("", "## Anatomy", "", ...c.anatomy.map((part) => `- **${part.name}**: ${part.description}`))
  }
  if (has("props") && c.props.length) {
    out.push("", "## Props", "", "| Prop | Type | Default | Description |", "| --- | --- | --- | --- |")
    for (const prop of c.props) {
      out.push(`| ${prop.name} | \`${cell(prop.type)}\` | \`${cell(prop.default)}\` | ${cell(prop.description ?? "")} |`)
    }
    out.push("", "Props come from the docs playground controls; parts also accept their element's props and `className` (layout only).")
  }
  if (has("a11y")) {
    out.push("", "## Accessibility")
    if (c.a11y.keyboard.length) {
      out.push("", "| Key | Action |", "| --- | --- |", ...c.a11y.keyboard.map((k) => `| ${cell(k.key)} | ${cell(k.action)} |`))
    }
    if (c.a11y.aria.length) out.push("", ...c.a11y.aria.map((line) => `- ${line}`))
    if (c.a11y.notes.length) out.push("", ...c.a11y.notes.map((line) => `- ${line}`))
  }
  if (has("scenarios") || has("code")) {
    out.push("", "## Scenarios")
    for (const s of c.scenarios) {
      out.push("", `### ${s.name} (\`${s.id}\`)`)
      if (s.description) out.push("", s.description)
      if (has("scenarios") && s.controls.length) {
        out.push("", `Controls: ${s.controls.map((ctl) => `\`${ctl.name}\` = ${JSON.stringify(ctl.default)}`).join(", ")}`)
      }
      out.push("", "```tsx", s.code, "```")
    }
  }
  return out.join("\n")
}

export function articleMarkdown(a: Article, baseUrl: string, sectionId?: string): string {
  const sections = sectionId ? a.sections.filter((s) => s.id === sectionId) : a.sections
  const out = [`# ${a.title}`, "", a.description, "", `Kind: ${a.kind} · Docs: ${docsUrl(baseUrl, a.path)}`]
  for (const section of sections) {
    if (section.heading && section.heading !== a.title) out.push("", `## ${section.heading} {#${section.id}}`)
    out.push("", section.text)
  }
  return out.join("\n")
}

export function rulesMarkdown(rules: Rule[], baseUrl: string): string {
  const out = ["# Lapis usage rules", "", "`review_code` reports these by id. Severity: error > warning > info."]
  for (const rule of rules) {
    out.push(
      "",
      `## ${rule.id}: ${rule.title}`,
      "",
      `${rule.severity} · ${rule.category} · checked by ${rule.checks.join(" + ")}${rule.lint ? ` (${rule.lint.join(", ")})` : ""}`,
      "",
      rule.summary,
      "",
      "Bad:",
      "```tsx",
      rule.bad,
      "```",
      "Good:",
      "```tsx",
      rule.good,
      "```",
      `Source: ${rule.source} · Docs: ${docsUrl(baseUrl, rule.docsPath)}`
    )
  }
  return out.join("\n")
}

export function indexOverview(index: LapisIndex, baseUrl: string) {
  return {
    library: index.library,
    generatedAt: index.generatedAt,
    docs: baseUrl,
    conventions: { ...index.conventions, exports: `${index.conventions.exports.length} exports (see list_components)` },
    components: index.components.map((c) => ({
      slug: c.slug,
      name: c.name,
      category: c.category,
      description: c.description,
      uri: `lapis://components/${c.slug}`,
    })),
    articles: index.articles.map((a) => ({ slug: a.slug, title: a.title, kind: a.kind, uri: `lapis://articles/${a.slug}` })),
    rules: index.rules.map((r) => ({ id: r.id, title: r.title, severity: r.severity })),
  }
}

/** The `use-lapis` prompt: conventions, composition and accessibility rules, where to look. */
export function lapisGuidance(index: LapisIndex): string {
  const c = index.conventions
  const errors = index.rules.filter((rule) => rule.severity === "error")
  return [
    `You are writing UI with Lapis (${index.library.name} ${index.library.version}), a React design system styled with Tailwind v4 and semantic tokens.`,
    "",
    "## Imports",
    `- ${c.importExample}`,
    `- Per-component subpaths are fine: ${c.subpathExample}`,
    `- Never import: ${c.forbiddenImports.join("; ")}.`,
    `- Stylesheet: ${c.stylesheet}. ${c.providers}`,
    `- Icons: ${c.icons}`,
    `- Forms: ${c.forms}`,
    "",
    "## Composition",
    `- ${c.primitives}`,
    "- Compose the documented parts (CardHeader/CardTitle/CardContent, DialogHeader/DialogTitle, TabsList/TabsTrigger, SelectGroup/SelectItem…). Get the exact parts and a working example with get_component before writing JSX.",
    "- Use variants and sizes for appearance; className is for layout only (margin, width, flex, grid, gap).",
    "- Colors come from semantic tokens (bg-background, text-muted-foreground, border-border, bg-primary text-primary-foreground, text-destructive, text-success, text-warning, text-ai). Never the raw palette or dark: overrides.",
    "",
    "## Accessibility (required)",
    "- Every Dialog/Sheet/Drawer/AlertDialog has its *Title (sr-only if hidden).",
    "- Icon-only buttons, toggles and tabs have aria-label, which the component also shows in a tooltip: don't add a Tooltip that repeats it. Every form control has a linked label (FieldLabel htmlFor + id) or aria-label.",
    "- Keep the keyboard behavior the components ship with; don't replace buttons and links with clickable divs.",
    "- Mark AI-generated content with AiLabel and follow the AI guide (get_article(\"ai\")).",
    "",
    "## Rules that are errors",
    ...errors.map((rule) => `- ${rule.id}: ${rule.summary}`),
    "",
    "## Where to look",
    "- search({ query }) across components, guides, tokens and rules; list_components({ category }) to browse.",
    "- get_component({ slug }) for usage, props, a11y notes and ready-to-paste scenario code.",
    "- get_article({ slug }) for guides: installation, forms, ai, accessibility, theming, linting; foundations: colors, typography, spacing-and-radius, elevation, motion, iconography; example apps: dashboard, settings, assistant, onboarding, auth.",
    "- get_tokens({ group, theme }) for token names and values.",
    "- review_code({ code }) before you finish: fix every error and warning it reports.",
  ].join("\n")
}
