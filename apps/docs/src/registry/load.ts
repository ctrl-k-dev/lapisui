/**
 * Loads one component doc on demand. Each `./components/<slug>.tsx` becomes its
 * own chunk (with whatever it pulls in, e.g. the chart code for `chart`), so only the
 * detail and preview routes pay for the scenarios they show.
 *
 * The map comes from `import.meta.glob`, so it can't drift from the files on disk;
 * the generator checks that every file's slug matches its name.
 */
import { isComponentDoc, slugFromPath } from "./scenario"
import type { ComponentDoc } from "./types"

const modules = import.meta.glob<Record<string, unknown>>("./components/*.tsx")

const loaders = new Map(Object.entries(modules).map(([path, load]) => [slugFromPath(path), load]))

const cache = new Map<string, Promise<ComponentDoc | undefined>>()

/**
 * Resolves to the doc for `slug`, or `undefined` for an unknown slug. Returns the
 * same promise for repeat calls, so it is safe to pass to React's `use()`.
 */
export function loadComponent(slug: string): Promise<ComponentDoc | undefined> {
  let promise = cache.get(slug)
  if (!promise) {
    const load = loaders.get(slug)
    promise = load
      ? load().then((mod) => Object.values(mod).find(isComponentDoc))
      : Promise.resolve(undefined)
    cache.set(slug, promise)
  }
  return promise
}
