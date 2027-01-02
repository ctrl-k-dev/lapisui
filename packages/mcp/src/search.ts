import MiniSearch, { type SearchResult } from "minisearch"

import { docsUrl, type LapisIndex } from "./data.ts"

export const SEARCH_KINDS = ["component", "article", "token", "rule"] as const
export type SearchKind = (typeof SEARCH_KINDS)[number]

export interface SearchHit {
  kind: SearchKind
  /** Component slug, `article#section`, token name or rule id. */
  id: string
  title: string
  score: number
  /** The passage that matched, with the matched terms in context. */
  why: string
  docsUrl: string
  /** Component: the import line. Token: light/dark values. Rule: severity. */
  detail?: string
}

interface SearchDoc {
  id: string
  kind: SearchKind
  ref: string
  title: string
  path: string
  anchor?: string
  detail?: string
  name: string
  tags: string
  description: string
  usage: string
  body: string
}

const FIELDS = ["name", "tags", "description", "usage", "body"] as const
type Field = (typeof FIELDS)[number]
const BOOST: Record<Field, number> = { name: 6, tags: 3.5, description: 2, usage: 1.5, body: 1 }

/** Components are what agents look for most; tokens only when the query is about them. */
const KIND_WEIGHT: Record<SearchKind, number> = { component: 1.6, rule: 1, article: 0.9, token: 0.7 }

const STOP_WORDS = new Set(
  "a an and are as at be by can do does for from how i in into is it of on or should that the this to use using what when where which with without".split(" ")
)

/** Words people search with that the docs spell differently. */
const SYNONYMS: Record<string, string[]> = {
  modal: ["dialog"],
  popup: ["popover", "dialog"],
  dropdown: ["menu", "select"],
  toast: ["notification"],
  notification: ["toast"],
  snackbar: ["toast"],
  spinner: ["loading"],
  loader: ["spinner", "loading"],
  tooltip: ["hint"],
  drawer: ["sheet"],
  sidebar: ["navigation"],
  confirm: ["alert", "dialog"],
  confirmation: ["alert", "dialog"],
  validation: ["error", "invalid"],
  validate: ["validation"],
  colour: ["color"],
  colours: ["colors"],
  dark: ["theme"],
  icons: ["icon", "lucide"],
  chat: ["message"],
  llm: ["ai"],
  combobox: ["autocomplete"],
  autocomplete: ["combobox"],
  datepicker: ["calendar", "date"],
  table: ["data"],
  grid: ["table"],
  z: ["layer", "elevation"],
  shadow: ["elevation"],
}

const tokenize = (text: string) => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean)

function processTerm(term: string): string | null {
  const lower = term.toLowerCase()
  return STOP_WORDS.has(lower) ? null : lower
}

function expandQuery(query: string): string {
  const terms = tokenize(query.toLowerCase())
  const extra = terms.flatMap((term) => SYNONYMS[term] ?? [])
  return [...terms, ...extra].join(" ")
}

function buildDocs(index: LapisIndex): SearchDoc[] {
  const docs: SearchDoc[] = []
  for (const c of index.components) {
    docs.push({
      id: `component:${c.slug}`,
      kind: "component",
      ref: c.slug,
      title: c.name,
      path: c.path,
      detail: c.importLine,
      name: `${c.name} ${c.slug.replace(/-/g, " ")} ${c.imports.join(" ")}`,
      tags: `${c.tags.join(" ")} ${c.category}`,
      description: c.description,
      usage: c.usage.join("\n"),
      body: [
        ...c.anatomy.map((part) => `${part.name}: ${part.description}`),
        ...c.scenarios.map((s) => `${s.name}. ${s.description ?? ""}`),
        ...c.props.map((p) => `${p.name} ${p.description ?? ""}`),
        ...c.a11y.aria,
        ...c.a11y.notes,
        ...c.a11y.keyboard.map((k) => `${k.key}: ${k.action}`),
      ].join("\n"),
    })
  }
  for (const a of index.articles) {
    for (const section of a.sections) {
      const isIntro = section.id === "intro"
      docs.push({
        id: `article:${a.slug}#${section.id}`,
        kind: "article",
        ref: `${a.slug}#${section.id}`,
        title: section.heading && section.heading !== a.title ? `${a.title}: ${section.heading}` : a.title,
        path: a.path,
        anchor: isIntro ? undefined : section.id,
        detail: `${a.kind} · get_article("${a.slug}")`,
        name: isIntro ? a.title : section.heading,
        tags: `${a.title} ${a.kind}`,
        description: isIntro ? a.description : "",
        usage: "",
        body: section.text,
      })
    }
  }
  for (const t of index.tokens.semantic) {
    docs.push({
      id: `token:${t.name}`,
      kind: "token",
      ref: t.name,
      title: t.name,
      path: "/foundations/colors",
      anchor: "semantic",
      detail: `light ${t.light} · dark ${t.dark}`,
      name: `${t.name} ${t.name.replace(/-/g, " ")}`,
      tags: `${t.group} semantic token`,
      description: `${t.cssVar ?? ""} ${(t.utilities ?? []).join(" ")}`,
      usage: "",
      body: `${t.light ?? ""} ${t.dark ?? ""}`,
    })
  }
  for (const t of index.tokens.primitives) {
    docs.push({
      id: `token:${t.name}`,
      kind: "token",
      ref: t.name,
      title: t.name,
      path: /^(text|font|weight)$/.test(t.group)
        ? "/foundations/typography"
        : /^(duration|easing|dwell)$/.test(t.group)
          ? "/foundations/motion"
          : /^(layer)$/.test(t.group)
            ? "/foundations/elevation"
            : t.group === "radius"
              ? "/foundations/spacing-and-radius"
              : "/foundations/colors",
      detail: t.value,
      name: `${t.name} ${t.name.replace(/[.-]/g, " ")}`,
      tags: `${t.group} primitive token`,
      description: t.cssVar ?? "",
      usage: "",
      body: t.value,
    })
  }
  for (const r of index.rules) {
    docs.push({
      id: `rule:${r.id}`,
      kind: "rule",
      ref: r.id,
      title: r.title,
      path: r.docsPath,
      detail: `${r.severity} · ${r.id}`,
      name: r.title,
      tags: `${r.id.replace(/[/-]/g, " ")} ${r.category} rule ${(r.lint ?? []).join(" ")}`,
      description: r.summary,
      usage: "",
      body: `${r.bad}\n${r.good}`,
    })
  }
  return docs
}

/**
 * Which fields matched, then up to ~200 characters around the first matched term
 * in the best prose field (name and tag fields are keyword lists, so the
 * description stands in for them).
 */
function snippet(doc: SearchDoc, result: SearchResult): string {
  const fields = new Set(Object.values(result.match).flat() as Field[])
  const prose = (["description", "usage", "body"] as const).find((f) => fields.has(f) && doc[f])
  const field = prose ?? (doc.description ? "description" : "body")
  const label = `Matched ${FIELDS.filter((f) => fields.has(f)).join(", ")}: `
  const text = (doc[field] || doc.body).replace(/\s+/g, " ").trim()
  const lower = text.toLowerCase()
  const positions = result.terms
    .map((term) => lower.indexOf(term.toLowerCase()))
    .filter((position) => position >= 0)
  const at = positions.length ? Math.min(...positions) : 0
  const start = Math.max(0, at - 70)
  const end = Math.min(text.length, start + 200)
  return `${label}${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`
}

export interface SearchOptions {
  kinds?: readonly SearchKind[]
  limit?: number
}

export interface LapisSearch {
  search(query: string, options?: SearchOptions): SearchHit[]
}

export function createSearch(index: LapisIndex, baseUrl: string): LapisSearch {
  const docs = buildDocs(index)
  const byId = new Map(docs.map((doc) => [doc.id, doc]))
  const mini = new MiniSearch<SearchDoc>({
    fields: [...FIELDS],
    storeFields: [],
    tokenize,
    processTerm,
    searchOptions: {
      boost: BOOST,
      prefix: (term) => term.length > 2,
      fuzzy: (term) => (term.length > 5 ? 0.34 : term.length > 3 ? 0.25 : false),
      combineWith: "OR",
      weights: { fuzzy: 0.3, prefix: 0.5 },
      boostDocument: (id) => KIND_WEIGHT[byId.get(String(id))!.kind],
    },
  })
  mini.addAll(docs)

  return {
    search(query, { kinds, limit = 10 } = {}) {
      const expanded = expandQuery(query)
      if (!expanded) return []
      const allowed = kinds?.length ? new Set(kinds) : null
      const asked = tokenize(query).map(processTerm).filter((term): term is string => term !== null)
      const results = mini
        .search(expanded, {
          filter: allowed ? (result) => allowed.has(byId.get(String(result.id))!.kind) : undefined,
        })
        // Favor hits that match more of the words actually asked (synonyms only help).
        .map((result) => {
          const matched = asked.filter((term) => result.queryTerms.includes(term)).length
          const coverage = asked.length ? matched / asked.length : 1
          return { ...result, score: result.score * (0.5 + coverage) ** 2 }
        })
        .sort((a, b) => b.score - a.score)
      return results.slice(0, Math.max(1, Math.min(limit, 50))).map((result) => {
        const doc = byId.get(String(result.id))!
        return {
          kind: doc.kind,
          id: doc.ref,
          title: doc.title,
          score: Math.round(result.score * 100) / 100,
          why: snippet(doc, result),
          docsUrl: docsUrl(baseUrl, doc.path, doc.anchor),
          ...(doc.detail ? { detail: doc.detail } : {}),
        }
      })
    },
  }
}
