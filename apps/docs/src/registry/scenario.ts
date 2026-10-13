// Lightweight helpers shared by the playground, detail and preview pages.
// Must not import the registry itself (see ./index).
import type { ComponentDoc, Control, ControlValues, Scenario } from "./types"

export function defaultValues(controls: readonly Control[]): ControlValues {
  return Object.fromEntries(controls.map((c) => [c.name, c.defaultValue]))
}

export function previewPath(slug: string, scenario: Scenario | string): string {
  const id = typeof scenario === "string" ? scenario : scenario.id
  return `/preview/${slug}/${id}`
}

export function getScenario(doc: ComponentDoc, scenarioId: string | null | undefined) {
  return doc.scenarios.find((scenario) => scenario.id === scenarioId)
}

/** `./components/button-group.tsx` -> `button-group`. */
export function slugFromPath(path: string): string {
  return path.replace(/^.*\//, "").replace(/\.tsx$/, "")
}

export function isComponentDoc(value: unknown): value is ComponentDoc {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as ComponentDoc).slug === "string" &&
    Array.isArray((value as ComponentDoc).scenarios)
  )
}
