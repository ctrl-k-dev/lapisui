import { Suspense, use, useEffect, useLayoutEffect } from "react"
import { useParams, useSearchParams } from "react-router"

import { useTheme } from "@/components/theme-provider"
import { PreviewErrorBoundary } from "@/components/error-boundary"
import { loadComponent } from "@/registry/load"
import { getComponentMeta } from "@/registry/meta"
import { defaultValues, getScenario } from "@/registry/scenario"
import { previewThemeFromSearch } from "@/lib/preview-theme"

/**
 * Chrome-free render of one scenario with its default props, for visual
 * regression screenshots: `/preview/:slug/:scenarioId?theme=dark|light`.
 * The stage carries `data-testid="preview-stage"` and `data-ready="true"` once
 * the component's doc chunk has loaded and the scenario has mounted.
 */
export function PreviewPage() {
  const { slug, scenarioId } = useParams()
  const [searchParams] = useSearchParams()
  const { setForcedTheme } = useTheme()
  const theme = previewThemeFromSearch(`?${searchParams.toString()}`)
  const meta = getComponentMeta(slug)

  useLayoutEffect(() => {
    setForcedTheme(theme)
    return () => setForcedTheme(null)
  }, [theme, setForcedTheme])

  if (!meta) return <PreviewNotFound slug={slug} scenarioId={scenarioId} />

  return (
    <Suspense fallback={null}>
      <PreviewStage slug={meta.slug} scenarioId={scenarioId} theme={theme} />
    </Suspense>
  )
}

function PreviewStage({ slug, scenarioId, theme }: { slug: string; scenarioId: string | undefined; theme: string }) {
  const doc = use(loadComponent(slug))
  const scenario = doc ? getScenario(doc, scenarioId) : undefined

  useEffect(() => {
    if (doc && scenario) document.title = `${doc.name}: ${scenario.name} preview`
  }, [doc, scenario])

  if (!doc || !scenario) return <PreviewNotFound slug={slug} scenarioId={scenarioId} />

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

function PreviewNotFound({ slug, scenarioId }: { slug: string | undefined; scenarioId: string | undefined }) {
  useEffect(() => {
    document.title = "Preview not found"
  }, [])
  return (
    <main className="p-6 text-sm" data-testid="preview-not-found">
      <h1>No scenario “{scenarioId}” for component “{slug}”.</h1>
    </main>
  )
}
