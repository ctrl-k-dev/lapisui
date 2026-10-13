/**
 * The full registry: every component doc with its scenarios, examples and their
 * dependencies (recharts, TanStack Form, ...). Heavy, so the app never imports it.
 * The site uses `./meta` (generated, metadata only) for lists and navigation and
 * `./load` to fetch one doc on demand. This module feeds the generator
 * (`scripts/generate-scenarios.mjs`), which writes `meta.ts` and `scenarios.json`.
 *
 * Docs are discovered from `./components/*.tsx`, so adding a file is enough.
 */
import { isComponentDoc, slugFromPath } from "./scenario"
import type { ComponentDoc } from "./types"

const modules = import.meta.glob<Record<string, unknown>>("./components/*.tsx", { eager: true })

function docFromModule(path: string, mod: Record<string, unknown>): ComponentDoc {
  const docs = Object.values(mod).filter(isComponentDoc)
  if (docs.length !== 1) throw new Error(`${path} must export exactly one ComponentDoc (found ${docs.length})`)
  const doc = docs[0]!
  // `./load` maps slugs back to files by name, so they have to agree.
  if (doc.slug !== slugFromPath(path)) throw new Error(`${path} exports slug "${doc.slug}"; rename the file or the slug`)
  return doc
}

/** Every documented component, sorted by name. */
export const registry: ComponentDoc[] = Object.entries(modules)
  .map(([path, mod]) => docFromModule(path, mod))
  .sort((a, b) => a.name.localeCompare(b.name))

const bySlug = new Map(registry.map((doc) => [doc.slug, doc]))

export function getComponent(slug: string | undefined): ComponentDoc | undefined {
  return slug ? bySlug.get(slug) : undefined
}

export { getScenario } from "./scenario"
export type { ComponentDoc, Control, ControlValues, Scenario, Category } from "./types"
export { CATEGORIES } from "./types"
