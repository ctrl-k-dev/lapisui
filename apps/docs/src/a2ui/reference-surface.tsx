import type { ReactNode } from "react"
import { A2uiSurface, type A2uiNode } from "@ctrl-k/lapis/a2ui"
import type { A2uiChartResult } from "@ctrl-k/lapis/a2ui-chart"

import { makeAction, resolve, type A2uiAction, type A2uiSurfaceState } from "./profile"

export function ReferenceSurface({ surface, onAction, onValueChange, renderChart }: {
  surface: A2uiSurfaceState
  onAction?: (action: A2uiAction) => void
  onValueChange?: (path: string, value: string | boolean) => void
  renderChart?: (result: A2uiChartResult) => ReactNode
}) {
  function resolveNode(id: string): A2uiNode {
    const node = surface.nodes.get(id)
    if (!node) return { id, component: "Custom", content: <span aria-hidden="true" className="inline-block h-5 w-14 rounded bg-muted" /> }

    switch (node.component) {
      case "Column":
      case "Row":
        return { ...node, children: node.children.map(resolveNode) }
      case "Card":
        return { ...node, child: resolveNode(node.child) }
      case "Text":
      case "Badge":
        return { ...node, text: String(resolve(surface, node.text)) }
      case "CheckBox":
        return {
          id, component: "CheckBox", label: node.label, value: resolve(surface, node.value) === true,
          onChange: onValueChange ? (value) => onValueChange(node.value["@path"], value) : undefined,
        }
      case "TextField": {
        const value = resolve(surface, node.value)
        return {
          id, component: "TextField", label: node.label, value: typeof value === "string" ? value : "",
          multiline: node.variant === "longText", maxLength: 4000,
          onChange: onValueChange ? (next) => onValueChange(node.value["@path"], next) : undefined,
        }
      }
      case "Button": {
        const text = surface.nodes.get(node.child)
        const label = text?.component === "Text" ? String(resolve(surface, text.text)).trim() : ""
        return label ? {
          id, component: "Button", label,
          onPress: onAction ? () => onAction(makeAction(surface, node)) : undefined,
        } : { id, component: "Custom", content: null }
      }
      case "MetricChart": {
        const binding = surface.chartResults?.get(node.resultId)
        return {
          id, component: "Custom",
          content: binding?.surfaceId === surface.surfaceId
            ? renderChart?.(binding.result)
            : <p role="status" className="text-sm text-muted-foreground">Chart result unavailable.</p>,
        }
      }
    }
  }

  return surface.surfaceId ? <A2uiSurface key={surface.surfaceId} root={resolveNode("root")} /> : null
}
