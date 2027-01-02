import { Suspense, use, useLayoutEffect, useRef, type ReactNode } from "react"
import { Link, useLocation, useParams, useSearchParams } from "react-router"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@ctrl-k/lapis-react/components/breadcrumb"
import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@ctrl-k/lapis-react/components/card"
import { Code } from "@ctrl-k/lapis-react/components/code"
import { Kbd } from "@ctrl-k/lapis-react/components/kbd"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  useResizableLayout,
} from "@ctrl-k/lapis-react/components/resizable"
import { Skeleton } from "@ctrl-k/lapis-react/components/skeleton"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ctrl-k/lapis-react/components/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@ctrl-k/lapis-react/components/tabs"
import { PageHeader } from "@/components/page-header"
import { PreviewErrorBoundary } from "@/components/error-boundary"
import { Playground } from "@/components/playground"
import { useActiveScenario } from "@/hooks/use-active-scenario"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { BREAKPOINTS, useMediaQuery } from "@/hooks/use-media-query"
import { loadComponent } from "@/registry/load"
import { getComponentMeta } from "@/registry/meta"
import { defaultValues } from "@/registry/scenario"
import type { ComponentDoc, ComponentMeta, Control } from "@/registry/types"
import { NotFoundPage } from "@/pages/not-found"

export function ComponentDetailPage() {
  const { slug } = useParams()
  const meta = getComponentMeta(slug)

  if (!meta) {
    return (
      <NotFoundPage
        title="Component not found"
        description={`There is no component called “${slug}”.`}
      />
    )
  }

  // The full doc (scenarios, examples and their dependencies) is a separate chunk
  // per component; the header renders from metadata while it loads.
  return (
    <Suspense key={meta.slug} fallback={<ComponentDetailSkeleton meta={meta} />}>
      <LoadedComponentDetail slug={meta.slug} />
    </Suspense>
  )
}

function LoadedComponentDetail({ slug }: { slug: string }) {
  const doc = use(loadComponent(slug))
  if (!doc) throw new Error(`No registry module for "${slug}"`)
  return <ComponentDetail doc={doc} />
}

/** Persisted split between the docs column and the playground (≥xl). */
const DETAIL_LAYOUT_ID = "lapis-component-detail"


function DetailLayout({ meta, children, aside }: { meta: ComponentMeta; children: ReactNode; aside: ReactNode }) {
  const wide = useMediaQuery(BREAKPOINTS.xl)
  const article = (
    <article className="flex min-w-0 flex-col gap-6" aria-labelledby="component-title">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link to="/components" />}>Components</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{meta.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <PageHeader
        eyebrow={<Badge variant="secondary">{meta.category}</Badge>}
        title={<span id="component-title">{meta.name}</span>}
        description={meta.description}
      />

      {children}
    </article>
  )

  // Below xl there is no room for a split view: stack docs above the playground.
  if (!wide) {
    return (
      <div className="flex flex-col gap-8 p-6 lg:p-8">
        {article}
        <div className="min-w-0">{aside}</div>
      </div>
    )
  }

  // Fills <main> (the lg+ scroll container) exactly, so <main> never scrolls
  // here: each panel scrolls on its own instead.
  return (
    <div className="h-full">
      <ResizableDetail article={article} aside={aside} />
    </div>
  )
}

function ResizableDetail({ article, aside }: { article: ReactNode; aside: ReactNode }) {
  const layout = useResizableLayout({ id: DETAIL_LAYOUT_ID, onlySaveAfterUserInteractions: true })
  const docsRef = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()

  // The docs panel, not the window or <main>, scrolls on this page: start each
  // component at the top (the layout's reset only covers <main>). `elementRef`
  // is the panel's outer element; its inner child is the one that scrolls.
  useLayoutEffect(() => {
    docsRef.current?.firstElementChild?.scrollTo(0, 0)
  }, [pathname])

  return (
    <ResizablePanelGroup
      id="component-detail-layout"
      orientation="horizontal"
      defaultLayout={layout.defaultLayout}
      onLayoutChanged={layout.onLayoutChanged}
    >
      {/* Each panel is its own scroll container: the docs scrollbar sits
          against the resize handle and the playground stays put while the docs
          scroll. The library makes the panel's inner element `overflow: auto`;
          `relative` keeps absolutely positioned descendants (sr-only text) inside
          that scroller instead of stretching the document. */}
      <ResizablePanel id="docs-panel" defaultSize="55%" minSize="30%" elementRef={docsRef} className="relative overscroll-contain">
        <div className="p-8 pr-6">{article}</div>
      </ResizablePanel>
      {/* Double-click resets to the default 55/45 split. */}
      <ResizableHandle id="detail-resize-handle" withHandle aria-label="Resize documentation and playground" />
      <ResizablePanel id="playground-panel" defaultSize="45%" minSize="30%" className="relative overscroll-contain">
        <div className="min-w-0 py-8 pr-8 pl-6">{aside}</div>
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}

function ComponentDetailSkeleton({ meta }: { meta: ComponentMeta }) {
  useDocumentTitle(meta.name, `${meta.name}: ${meta.description}`)
  return (
    <DetailLayout
      meta={meta}
      aside={<Skeleton className="h-[28rem] w-full rounded-xl" />}
    >
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-8 w-80 max-w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-24 w-full" />
      </div>
    </DetailLayout>
  )
}

const TABS = ["overview", "api", "a11y", "examples"] as const
type Tab = (typeof TABS)[number]

function ComponentDetail({ doc }: { doc: ComponentDoc }) {
  useDocumentTitle(doc.name, `${doc.name}: ${doc.description}`)
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get("tab")
  const tab = requestedTab && TABS.includes(requestedTab as Tab) ? requestedTab : "overview"

  function onTabChange(value: unknown) {
    const next = String(value)
    setSearchParams(
      (params) => {
        const updated = new URLSearchParams(params)
        if (next === "overview") updated.delete("tab")
        else updated.set("tab", next)
        return updated
      },
      { replace: true, preventScrollReset: true }
    )
  }

  return (
    <DetailLayout meta={doc} aside={<Playground doc={doc} />}>
      <Tabs value={tab} onValueChange={onTabChange} className="gap-4">
        <TabsList aria-label={`${doc.name} documentation`}>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="api">API reference</TabsTrigger>
          <TabsTrigger value="a11y">Accessibility</TabsTrigger>
          <TabsTrigger value="examples">Examples</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <OverviewTab doc={doc} />
        </TabsContent>
        <TabsContent value="api">
          <ApiTab doc={doc} />
        </TabsContent>
        <TabsContent value="a11y">
          <AccessibilityTab doc={doc} />
        </TabsContent>
        <TabsContent value="examples">
          <ExamplesTab doc={doc} />
        </TabsContent>
      </Tabs>
    </DetailLayout>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  )
}

function Prose({ text }: { text: string }) {
  // Render `code` spans and [links](/path) from registry copy.
  const parts = text.split(/(\[[^\]]+\]\(\/[^)\s]*\)|`[^`]+`)/g)
  return (
    <>
      {parts.map((part, index) => {
        const link = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/.exec(part)
        if (link) {
          return (
            <Link key={index} to={link[2]!} className="font-medium text-foreground underline underline-offset-4">
              <Prose text={link[1]!} />
            </Link>
          )
        }
        return part.startsWith("`") && part.endsWith("`") ? (
          <code key={index} className="rounded-sm bg-muted px-1 py-0.5 font-mono text-sm">
            {part.slice(1, -1)}
          </code>
        ) : (
          part
        )
      })}
    </>
  )
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed">
      {items.map((item) => (
        <li key={item}>
          <Prose text={item} />
        </li>
      ))}
    </ul>
  )
}

function OverviewTab({ doc }: { doc: ComponentDoc }) {
  const names = `{ ${doc.imports.join(", ")} }`
  const importSnippet =
    `import ${names} from "${doc.importPath}"` +
    (doc.subpath ? `\n// or: import ${names} from "${doc.importPath}/${doc.subpath}"` : "")
  return (
    <div className="flex flex-col gap-8">
      <Section title="Usage">
        <BulletList items={doc.usage} />
      </Section>
      <Section title="Import">
        <Code code={importSnippet} language="tsx" label="Import statement" />
      </Section>
      {doc.anatomy && doc.anatomy.length > 0 && (
        <Section title="Anatomy">
          <Table>
            <TableCaption className="sr-only">{doc.name} parts</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Part</TableHead>
                <TableHead scope="col">Description</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {doc.anatomy.map((part) => (
                <TableRow key={part.name}>
                  <TableCell className="align-top font-mono text-xs">{part.name}</TableCell>
                  <TableCell className="whitespace-normal">
                    <Prose text={part.description} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Section>
      )}
    </div>
  )
}

function typeOf(control: Control): string {
  if (control.propType) return control.propType
  switch (control.type) {
    case "boolean":
      return "boolean"
    case "select":
      return control.options.map((option) => `"${option}"`).join(" | ")
    case "text":
      return "string"
    case "number":
    case "range":
      return "number"
  }
}

/** Real props across all scenarios. Demo-only controls (propType "—") are omitted. */
function propsOf(doc: ComponentDoc): Control[] {
  const seen = new Map<string, Control>()
  for (const scenario of doc.scenarios) {
    for (const control of scenario.controls) {
      if (control.propType === "—" || seen.has(control.name)) continue
      seen.set(control.name, control)
    }
  }
  return [...seen.values()]
}

function ApiTab({ doc }: { doc: ComponentDoc }) {
  const props = propsOf(doc)
  return (
    <Section title="Props">
      <p className="text-sm text-muted-foreground">
        Props exposed in the playground for <code className="font-mono">{doc.imports[0]}</code>. The
        root also accepts the props of the underlying{" "}
        <a
          href="https://base-ui.com/react/overview/quick-start"
          className="font-medium text-primary underline underline-offset-4"
        >
          Base UI
        </a>{" "}
        part or HTML element, including{" "}
        <code className="font-mono">className</code> and <code className="font-mono">render</code>{" "}
        where supported.
      </p>
      <Table data-testid="api-table">
        <TableCaption className="sr-only">{doc.name} props</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Prop</TableHead>
            <TableHead scope="col">Type</TableHead>
            <TableHead scope="col">Default</TableHead>
            <TableHead scope="col">Description</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {props.map((control) => (
            <TableRow key={control.name}>
              <TableCell className="align-top font-mono text-xs font-medium">
                {control.name}
              </TableCell>
              <TableCell className="max-w-48 align-top font-mono text-xs whitespace-normal">
                <span className="text-muted-foreground">{typeOf(control)}</span>
              </TableCell>
              <TableCell className="align-top font-mono text-xs">
                {JSON.stringify(control.defaultValue)}
              </TableCell>
              <TableCell className="min-w-48 align-top whitespace-normal">
                {control.description ? <Prose text={control.description} /> : control.label}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Section>
  )
}

function AccessibilityTab({ doc }: { doc: ComponentDoc }) {
  const { keyboard, aria, notes } = doc.a11y
  return (
    <div className="flex flex-col gap-8">
      <Section title="Keyboard interactions">
        {keyboard.length > 0 ? (
          <Table data-testid="keyboard-table">
            <TableCaption className="sr-only">Keyboard interactions for {doc.name}</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className="w-40">
                  Key
                </TableHead>
                <TableHead scope="col">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {keyboard.map((row) => (
                <TableRow key={row.key}>
                  <TableCell className="align-top">
                    <span className="flex flex-wrap gap-1">
                      {row.key.split(" + ").map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <Prose text={row.action} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="text-sm text-muted-foreground">
            {doc.name} is not interactive and has no keyboard interactions of its own.
          </p>
        )}
      </Section>
      <Section title="ARIA and semantics">
        <BulletList items={aria} />
      </Section>
      <Section title="WCAG considerations">
        <BulletList items={notes} />
      </Section>
    </div>
  )
}

function ExamplesTab({ doc }: { doc: ComponentDoc }) {
  const [active, setScenario] = useActiveScenario(doc)
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {doc.scenarios.map((scenario) => (
        <Card key={scenario.id}>
          <CardHeader>
            <CardTitle>
              <h3>{scenario.name}</h3>
            </CardTitle>
            {scenario.description && (
              <CardDescription>
                <Prose text={scenario.description} />
              </CardDescription>
            )}
            <CardAction>
              <Button
                variant="ghost"
                size="sm"
                disabled={active.id === scenario.id}
                onClick={() => setScenario(scenario.id)}
              >
                {active.id === scenario.id ? "In playground" : "Open in playground"}
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex min-h-32 items-center justify-center">
            <PreviewErrorBoundary>
              {scenario.render(defaultValues(scenario.controls))}
            </PreviewErrorBoundary>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
