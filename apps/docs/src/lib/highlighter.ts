import type { HighlighterCore, ThemedToken, ThemeRegistrationRaw } from "shiki/core"

/** Languages the docs highlight. `ts`/`sh` are aliases. */
export type CodeLang = "tsx" | "ts" | "bash" | "sh" | "css" | "json" | "html" | "yaml"

type GrammarId = "tsx" | "typescript" | "shellscript" | "css" | "json" | "html" | "yaml"

const GRAMMAR: Record<CodeLang, GrammarId> = {
  tsx: "tsx",
  ts: "typescript",
  bash: "shellscript",
  sh: "shellscript",
  css: "css",
  json: "json",
  html: "html",
  yaml: "yaml",
}

/** Each grammar is its own chunk, fetched the first time a block in that language mounts. */
const GRAMMAR_LOADERS: Record<GrammarId, () => Promise<unknown>> = {
  tsx: () => import("shiki/langs/tsx.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  shellscript: () => import("shiki/langs/shellscript.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
}

const v = (name: string) => `var(--shiki-${name})`

/**
 * One theme for both color schemes: every color is a CSS variable, resolved by
 * `src/styles/code.css` to Lapis tokens under `:root` and `.dark`.
 */
const LAPIS_THEME: ThemeRegistrationRaw = {
  name: "lapis",
  type: "light",
  fg: v("foreground"),
  bg: "transparent",
  colors: { "editor.foreground": v("foreground"), "editor.background": "transparent" },
  settings: [
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: v("comment") } },
    {
      scope: [
        "keyword",
        "storage.type",
        "storage.modifier",
        "keyword.operator.new",
        "keyword.operator.expression",
        "entity.name.tag",
        "support.class.component",
        "meta.at-rule",
        "keyword.control.at-rule",
      ],
      settings: { foreground: v("keyword") },
    },
    {
      scope: ["keyword.operator", "punctuation", "meta.brace", "meta.tag punctuation"],
      settings: { foreground: v("punctuation") },
    },
    {
      scope: ["string", "string.quoted", "string.template", "string.unquoted.argument.shell"],
      settings: { foreground: v("string") },
    },
    {
      scope: [
        "entity.name.function",
        "support.function",
        "meta.function-call entity.name.function",
        "entity.name.type",
        "support.type",
        "entity.other.inherited-class",
        "entity.name.tag.css",
        "entity.other.attribute-name.class.css",
      ],
      settings: { foreground: v("function") },
    },
    {
      scope: [
        "entity.other.attribute-name",
        "support.type.property-name",
        "meta.object-literal.key",
        "variable.parameter",
        "variable.other.property",
      ],
      settings: { foreground: v("property") },
    },
    {
      scope: [
        "constant",
        "constant.numeric",
        "constant.language",
        "support.constant",
        "keyword.other.unit",
        "variable.other.constant",
        "variable.css",
        "variable.argument.css",
      ],
      settings: { foreground: v("constant") },
    },
    { scope: ["variable", "meta.definition.variable"], settings: { foreground: v("foreground") } },
  ],
}

let corePromise: Promise<HighlighterCore> | null = null
const grammarPromises = new Map<GrammarId, Promise<void>>()
const loadedGrammars = new Set<GrammarId>()
let highlighter: HighlighterCore | null = null
let version = 0
const listeners = new Set<() => void>()

function notify() {
  version++
  for (const listener of listeners) listener()
}

function loadCore() {
  corePromise ??= Promise.all([import("shiki/core"), import("shiki/engine/javascript")]).then(
    ([{ createHighlighterCore }, { createJavaScriptRegexEngine }]) =>
      createHighlighterCore({
        themes: [LAPIS_THEME],
        langs: [],
        engine: createJavaScriptRegexEngine(),
      })
  )
  return corePromise
}

/** Starts loading the highlighter core and the grammar for `lang` (idempotent). */
export function ensureLanguage(lang: CodeLang) {
  const id = GRAMMAR[lang]
  if (loadedGrammars.has(id)) return
  if (grammarPromises.has(id)) return
  const promise = Promise.all([loadCore(), GRAMMAR_LOADERS[id]()])
    .then(async ([core, mod]) => {
      await core.loadLanguage((mod as { default: Parameters<HighlighterCore["loadLanguage"]>[0] }).default)
      highlighter = core
      loadedGrammars.add(id)
      notify()
    })
    .catch((error: unknown) => {
      // Leave the block as plain text; allow a retry on the next mount.
      grammarPromises.delete(id)
      console.warn(`[code-block] failed to load "${lang}" grammar`, error)
    })
  grammarPromises.set(id, promise)
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Changes whenever a grammar finishes loading. */
export function getVersion() {
  return version
}

const CACHE_LIMIT = 200
const cache = new Map<string, ThemedToken[][]>()

/**
 * Tokens for `code`, or `null` while the grammar is still loading. Highlighting is
 * synchronous once loaded; results are kept in a small LRU keyed by lang + code so
 * re-rendering the same string (e.g. playground edits that round-trip) is free.
 */
export function getTokens(code: string, lang: CodeLang): ThemedToken[][] | null {
  const id = GRAMMAR[lang]
  if (!highlighter || !loadedGrammars.has(id)) return null
  const key = `${id}\u0000${code}`
  const hit = cache.get(key)
  if (hit) {
    cache.delete(key)
    cache.set(key, hit)
    return hit
  }
  const { tokens } = highlighter.codeToTokens(code, { lang: id, theme: "lapis" })
  cache.set(key, tokens)
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!)
  return tokens
}
