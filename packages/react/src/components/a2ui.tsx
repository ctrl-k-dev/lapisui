"use client"

import { useId, useSyncExternalStore, type ReactNode } from "react"
import { Badge } from "./badge"
import { Button } from "./button"
import { Card, CardContent } from "./card"
import { Checkbox } from "./checkbox"
import { Input } from "./input"
import { Label } from "./label"
import { Textarea } from "./textarea"

import { makeAction, resolve, type A2uiSurfaceState, type A2uiAction, type A2uiChartResult, type A2uiSession } from "../lib/a2ui"

export {
  a2uiCatalogId, a2uiChartCatalogId, getA2uiCatalog, createA2uiSession, applyMessage, initialSurface, parseA2uiMessage, replay, setA2uiValue,
  type A2uiMessage, type A2uiSurfaceState, type A2uiAction, type A2uiChartBinding, type A2uiChartResult, type A2uiSession,
} from "../lib/a2ui"

type RenderContext = {
  surface: A2uiSurfaceState
  write?: (path: string, value: string | boolean) => void
  renderChart?: (result: A2uiChartResult) => ReactNode
  send?: (action: A2uiAction) => void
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
      return <p className="min-w-0 wrap-anywhere">{String(resolve(surface, node.text))}</p>
    case "Badge":
      return <Badge variant="secondary" className="max-w-full whitespace-normal wrap-anywhere">{String(resolve(surface, node.text))}</Badge>
    case "MetricChart": {
      const binding = surface.chartResults?.get(node.resultId)
      if (binding?.surfaceId !== surface.surfaceId) {
        return <p role="status" className="text-sm text-muted-foreground">Chart result unavailable.</p>
      }
      return context.renderChart?.(binding.result) ?? null
    }
    case "CheckBox":
      return (
        <div className="flex min-h-8 items-center gap-3">
          <Checkbox disabled={!write} id={fieldId} checked={resolve(surface, node.value) === true}
            onCheckedChange={(checked) => write?.(node.value["@path"], checked)} />
          <Label htmlFor={fieldId}>{node.label}</Label>
        </div>
      )
    case "TextField": {
      const Control = node.variant === "longText" ? Textarea : Input
      const value = resolve(surface, node.value)
      return (
        <div className="grid w-full gap-2">
          <Label htmlFor={fieldId}>{node.label}</Label>
          <Control disabled={!write} id={fieldId} maxLength={4000} value={typeof value === "string" ? value : ""}
            onChange={(event) => write?.(node.value["@path"], event.target.value)} />
        </div>
      )
    }
    case "Button": {
      const label = surface.nodes.get(node.child)
      const title = label?.component === "Text" ? String(resolve(surface, label.text)).trim() : ""
      return title ? (
        <Button type="button" variant="outline" className="h-auto min-h-8 max-w-full whitespace-normal wrap-anywhere"
          disabled={!send}
          onClick={() => send?.(makeAction(surface, node))}>
          {title}
        </Button>
      ) : null
    }
  }
}


export function A2uiSurface({ surface, onAction, onValueChange, renderChart }: {
  surface: A2uiSurfaceState
  onAction?: (action: A2uiAction) => void
  onValueChange?: (path: string, value: string | boolean) => void
  renderChart?: (result: A2uiChartResult) => ReactNode
}) {
  if (!surface.surfaceId) return null
  return <SurfaceNode key={surface.surfaceId} id="root" context={{
    surface, renderChart, send: onAction, write: onValueChange,
  }} />
}

export function useA2uiSession(session: A2uiSession) {
  return useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot)
}
