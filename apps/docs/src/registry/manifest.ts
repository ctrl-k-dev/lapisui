import { registry } from "./index"

export interface ScenarioManifestEntry {
  slug: string
  scenarioId: string
}

/**
 * Flat list of every component scenario. `apps/docs/scenarios.json` is generated
 * from this by `scripts/generate-scenarios.mjs` (runs before `dev` and `build`).
 * Each entry maps to the chrome-free route `/preview/:slug/:scenarioId`.
 */
export const scenarioManifest: ScenarioManifestEntry[] = registry.flatMap((doc) =>
  doc.scenarios.map((scenario) => ({ slug: doc.slug, scenarioId: scenario.id }))
)

export { registry }
