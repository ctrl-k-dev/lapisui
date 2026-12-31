import { lazy, Suspense, useId, useRef, useState } from "react"
import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { Card, CardContent } from "@ctrl-k/lapis-react/components/card"
import { Checkbox } from "@ctrl-k/lapis-react/components/checkbox"
import { Input } from "@ctrl-k/lapis-react/components/input"
import { Label } from "@ctrl-k/lapis-react/components/label"
import { Textarea } from "@ctrl-k/lapis-react/components/textarea"

import { chartCapabilities, executeChartQuery, type ChartBinding } from "@/a2ui/chart-query"
import { agentQueries, chartExample } from "@/a2ui/chart-examples"
import incident from "@/a2ui/fixtures/incident.json"
import invoice from "@/a2ui/fixtures/invoice.json"
import rollout from "@/a2ui/fixtures/rollout.json"
import review from "@/a2ui/fixtures/review.json"
import { applyMessage, initialSurface, makeAction, replay, resolve, type Surface } from "@/a2ui/profile"

const QueryChart = lazy(() => import("@/a2ui/chart-view"))

const deploySource = JSON.stringify(review, null, 2)
const [{ createSurface: incidentSurface }] = incident
const incidentStream = [
  { version: "1.0", createSurface: { ...incidentSurface, components: incidentSurface.components.slice(0, 3) } },
  { version: "1.0", updateComponents: { surfaceId: "incident", components: incidentSurface.components.slice(3) } },
  { version: "1.0", updateDataModel: { surfaceId: "incident", path: "/summary", value: "Latency is recovering" } },
]

type Action = ReturnType<typeof makeAction>
type RenderContext = {
  surface: Surface
  write: (path: string, value: string | boolean) => void
  send: (action: Action) => void
}

function SurfaceNode({ id, context }: { id: string; context: RenderContext }) {
  const fieldId = useId()
  const { surface, write, send } = context
  const node = surface.nodes.get(id)
  if (!node) return <span aria-hidden="true" className="inline-block h-5 w-14 rounded bg-muted" />

  switch (node.component) {
    case "Column":
    case "Row":
      return (
        <div className={node.component === "Row"
          ? "flex min-w-0 flex-wrap items-center gap-2"
          : "flex min-w-0 flex-col items-start gap-3"}
        >
          {node.children.map((child) => <SurfaceNode key={child} id={child} context={context} />)}
        </div>
      )
    case "Card":
      return <Card className="w-full"><CardContent><SurfaceNode id={node.child} context={context} /></CardContent></Card>
    case "Text":
      return <p className="min-w-0 wrap-anywhere">{node.text}</p>
    case "Badge":
      return <Badge variant="secondary" className="max-w-full whitespace-normal wrap-anywhere">{node.text}</Badge>
    case "MetricChart": {
      const binding = surface.chartResults.get(node.resultId)
      if (!binding) return null
      return <Suspense fallback={<p role="status">Loading chart…</p>}><QueryChart result={binding.result} /></Suspense>
    }
    case "CheckBox":
      return (
        <div className="flex min-h-8 items-center gap-3">
          <Checkbox id={fieldId} checked={resolve(surface.data, node.value) === true}
            onCheckedChange={(checked) => write(node.value["@path"], checked)} />
          <Label htmlFor={fieldId}>{node.label}</Label>
        </div>
      )
    case "TextField": {
      const Control = node.variant === "longText" ? Textarea : Input
      const value = resolve(surface.data, node.value)
      return (
        <div className="grid w-full gap-2">
          <Label htmlFor={fieldId}>{node.label}</Label>
          <Control id={fieldId} maxLength={4000} value={typeof value === "string" ? value : ""}
            onChange={(event) => write(node.value["@path"], event.target.value)} />
        </div>
      )
    }
    case "Button": {
      const label = surface.nodes.get(node.child)
      return label?.component === "Text" ? (
        <Button type="button" variant="outline" className="h-auto min-h-8 max-w-full whitespace-normal wrap-anywhere"
          onClick={() => send(makeAction(surface, node))}>
          {label.text}
        </Button>
      ) : null
    }
  }
}

export function A2uiPrototypePage() {
  const [query, setQuery] = useState<string>(agentQueries[0])
  const [queryError, setQueryError] = useState("")
  const results = useRef(new Map<string, ChartBinding>())
  const [source, setSource] = useState(deploySource)
  const [pending, setPending] = useState<ReturnType<typeof replay>>([])
  const [surface, setSurface] = useState(() => replay(deploySource).reduce(applyMessage, initialSurface()))
  const [action, setAction] = useState<Action>()
  const [error, setError] = useState("")

  function load(input: string, step: boolean) {
    setSource(input)
    try {
      const initial = initialSurface(new Map(results.current))
      const parsed = replay(input, initial)
      setSurface(step ? initial : parsed.reduce(applyMessage, initial))
      setPending(step ? parsed : [])
      setAction(undefined)
      setError("")
    } catch (failure) {
      setPending([])
      setError(failure instanceof Error ? failure.message : String(failure))
    }
  }

  function runQuery(expression: string) {
    setQuery(expression)
    try {
      const result = executeChartQuery(expression)
      const resultId = `result_${crypto.randomUUID().replaceAll("-", "_")}`
      const surfaceId = "chart"
      results.current.clear()
      results.current.set(resultId, { surfaceId, result })
      setQueryError("")
      load(chartExample(surfaceId, resultId), false)
    } catch (failure) {
      setQueryError(failure instanceof Error ? failure.message : String(failure))
    }
  }

  return (
    <main className="mx-auto grid max-w-6xl gap-6 p-6">
      <h1 className="text-2xl font-semibold">A2UI prototype</h1>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => load(deploySource, false)}>Deployment review</Button>
        <Button variant="outline" onClick={() => load(JSON.stringify(rollout, null, 2), false)}>Schedule rollout</Button>
        <Button variant="outline" onClick={() => load(JSON.stringify(invoice, null, 2), false)}>Invoice exception</Button>
        <Button variant="outline" onClick={() => runQuery(agentQueries[0])}>Checkout latency</Button>
        <Button variant="outline" onClick={() => runQuery(agentQueries[1])}>Invoice mismatch chart</Button>
        <Button variant="outline" onClick={() => load(JSON.stringify(incidentStream, null, 2), true)}>Incident stream</Button>
      </div>
      <div className="grid min-w-0 gap-6 md:grid-cols-2">
        <section className="grid min-w-0 content-start gap-3" aria-label="Message editor">
          <Label htmlFor="a2ui-query">Chart query</Label>
          <Input id="a2ui-query" value={query} maxLength={360} spellCheck={false}
            onChange={(event) => setQuery(event.target.value)} />
          <div><Button variant="outline" onClick={() => runQuery(query)}>Run query</Button></div>
          {queryError && <p role="alert" className="text-sm text-destructive">{queryError}</p>}
          <details className="min-w-0 wrap-anywhere text-sm">
            <summary className="cursor-pointer">Available datasets and operations</summary>
            <ul className="mt-2 grid gap-2">
              {chartCapabilities.map(({ name, partition, filters, measures }) => (
                <li key={name}>
                  <code>{name}</code> · {partition}
                  <div className="text-muted-foreground">{filters.join(" · ")}</div>
                  <div className="text-muted-foreground">{measures.join(" · ")}</div>
                </li>
              ))}
            </ul>
          </details>
          <Label htmlFor="a2ui-source">A2UI messages</Label>
          <Textarea id="a2ui-source" value={source} onChange={(event) => setSource(event.target.value)}
            className="h-96 field-sizing-fixed" spellCheck={false} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => load(source, false)}>Render JSON</Button>
            <Button variant="outline" onClick={() => load(source, true)}>Queue messages</Button>
            <Button variant="outline" disabled={!pending.length} onClick={() => {
              const [message, ...remaining] = pending
              if (!message) return
              setSurface((current) => applyMessage(current, message))
              setPending(remaining)
            }}>Next message ({pending.length})</Button>
          </div>
          {error && <pre role="alert" className="whitespace-pre-wrap wrap-anywhere text-sm text-destructive">{error}</pre>}
        </section>
        <section aria-label="Rendered surface" className="grid min-w-0 content-start gap-3">
          <h2 className="text-sm font-medium">Surface</h2>
          {surface.surfaceId ? (
            <SurfaceNode key={surface.surfaceId} id="root" context={{
              surface,
              send: setAction,
              write: (path, value) => setSurface((current) => applyMessage(current, {
                version: "1.0",
                updateDataModel: { surfaceId: current.surfaceId, path, value },
              })),
            }} />
          ) : <p className="text-sm text-muted-foreground">Step through the queued messages to render the surface.</p>}
          {action && (
            <div className="min-w-0">
              <h3 className="mb-2 text-sm font-medium">Last action</h3>
              <pre className="overflow-auto rounded-md bg-muted p-3 text-xs">{JSON.stringify(action, null, 2)}</pre>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
