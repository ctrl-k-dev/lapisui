import { ArrowLeftIcon, CodeXmlIcon } from "lucide-react"
import { Suspense, use, useEffect, useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Separator } from "@ctrl-k/lapis-react/components/separator"
import { toast } from "@ctrl-k/lapis-react/components/toast"
import { ButtonLink } from "@/components/button-link"
import { PreviewErrorBoundary } from "@/components/error-boundary"
import { SkipLink } from "@/components/skip-link"
import { useTheme } from "@/components/theme-provider"
import { ThemeToggle } from "@/components/theme-toggle"
import { getExample, type ExampleMeta } from "@/examples/meta"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { ShareError, encodeShare } from "@/lib/share"
import { NotFoundPage } from "@/pages/not-found"

/**
 * `/examples/:slug`: one example app, full screen, without the docs chrome.
 * The top bar links back to the docs, switches the theme and opens the
 * example's source in the playground (the module's `?raw` text, encoded into
 * a `#s=` share link).
 */
export function ExampleFramePage() {
  const { slug } = useParams()
  const meta = getExample(slug)
  if (!meta) {
    return (
      <main id="main-content">
        <NotFoundPage title="Example not found" description={`There is no example called “${slug}”.`} />
      </main>
    )
  }
  return <ExampleFrame key={meta.slug} meta={meta} />
}

/** Module promises, cached so `use()` sees the same promise on every render. */
const modules = new Map<string, ReturnType<ExampleMeta["load"]>>()
const loadExample = (meta: ExampleMeta) => {
  if (!modules.has(meta.slug)) modules.set(meta.slug, meta.load())
  return modules.get(meta.slug)!
}

/** Suspends until the example module has loaded, then renders its default export. */
function LazyExample({ meta }: { meta: ExampleMeta }) {
  const { default: Example } = use(loadExample(meta))
  return <Example />
}

/** Renders nothing; reports that the lazy example has mounted. */
function Mounted({ onMount }: { onMount: () => void }) {
  useEffect(onMount, [onMount])
  return null
}

function ExampleFrame({ meta }: { meta: ExampleMeta }) {
  const [ready, setReady] = useState(false)
  const markReady = useMemo(() => () => setReady(true), [])
  const { theme } = useTheme()
  const navigate = useNavigate()
  useDocumentTitle(`${meta.title} example`, meta.description)

  async function openInPlayground() {
    try {
      const code = await meta.source()
      const payload = encodeShare({ v: 1, kind: "playground", code, theme })
      void navigate(`/playground#s=${payload}`)
    } catch (error) {
      toast.add({
        title: "Couldn't open the playground",
        description: error instanceof ShareError ? error.message : "Something went wrong.",
        type: "error",
      })
    }
  }

  return (
    <div className="flex h-svh flex-col bg-background">
      <SkipLink />
      <header className="flex h-12 shrink-0 items-center gap-2 border-b px-2 sm:px-3">
        <ButtonLink to="/examples" variant="ghost" size="sm" data-testid="example-back">
          <ArrowLeftIcon data-icon="inline-start" />
          Back to docs
        </ButtonLink>
        <Separator orientation="vertical" className="my-3" />
        <p className="min-w-0 truncate text-sm font-medium">{meta.title} example</p>
        <div className="ms-auto flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={openInPlayground} data-testid="example-open-in-playground">
            <CodeXmlIcon data-icon="inline-start" />
            <span className="sr-only sm:not-sr-only">Open in playground</span>
          </Button>
          <ThemeToggle />
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        data-testid="example-stage"
        data-example={meta.slug}
        data-ready={ready || undefined}
        className="min-h-0 flex-1 overflow-y-auto outline-none"
      >
        <PreviewErrorBoundary>
          <Suspense fallback={null}>
            <LazyExample meta={meta} />
            <Mounted onMount={markReady} />
          </Suspense>
        </PreviewErrorBoundary>
      </main>
    </div>
  )
}
