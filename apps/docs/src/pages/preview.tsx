import { useEffect, useLayoutEffect } from "react"
import { useParams, useSearchParams } from "react-router"

import { useTheme } from "@/components/theme-provider"
import { PreviewErrorBoundary } from "@/components/error-boundary"
import { getComponent, getScenario } from "@/registry"
import { defaultValues } from "@/registry/manifest"
import { previewThemeFromSearch } from "@/lib/preview-theme"

/**
 * Chrome-free render of one scenario with its default props, for visual
 * regression screenshots: `/preview/:slug/:scenarioId?theme=dark|light`.
 * The stage carries `data-testid="preview-stage"` and `data-ready="true"` once mounted.
 */
export function PreviewPage() {
  const { slug, scenarioId } = useParams()
  const [searchParams] = useSearchParams()
  const { setForcedTheme } = useTheme()
  const theme = previewThemeFromSearch(`?${searchParams.toString()}`)
  const doc = getComponent(slug)
  const scenario = doc ? getScenario(doc, scenarioId) : undefined

  useLayoutEffect(() => {
    setForcedTheme(theme)
    return () => setForcedTheme(null)
  }, [theme, setForcedTheme])

  useEffect(() => {
    document.title = doc && scenario ? `${doc.name}: ${scenario.name} preview` : "Preview not found"
  }, [doc, scenario])

  if (!doc || !scenario) {
    return (
      <main className="p-6 text-sm" data-testid="preview-not-found">
        <h1>No scenario “{scenarioId}” for component “{slug}”.</h1>
      </main>
    )
  }

  return (
    <main
      data-testid="preview-stage"
      data-slug={doc.slug}
      data-scenario={scenario.id}
      data-theme={theme}
      data-ready="true"
      aria-label={`${doc.name}: ${scenario.name}`}
      className="flex min-h-svh items-center justify-center bg-background p-8"
    >
      <PreviewErrorBoundary>{scenario.render(defaultValues(scenario.controls))}</PreviewErrorBoundary>
    </main>
  )
}
