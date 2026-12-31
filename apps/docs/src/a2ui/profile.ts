import { z } from "zod"

import type { ChartBinding } from "./chart-query"

export const catalogId = "urn:lapis:a2ui:prototype:1"

const id = z.string().regex(/^[a-zA-Z_][a-zA-Z_0-9]*$/).max(80)
const text = z.string().max(4000)
const scalar = z.union([text, z.boolean()])
const key = z.string().regex(/^[a-zA-Z][a-zA-Z_0-9]*$/).max(80)
const path = z.string().regex(/^\/[a-zA-Z][a-zA-Z_0-9]*$/).max(81)
const binding = z.strictObject({ "@path": path })
const component = z.discriminatedUnion("component", [
  z.strictObject({ id, component: z.literal("Column"), children: z.array(id).max(100) }),
  z.strictObject({ id, component: z.literal("Row"), children: z.array(id).max(100) }),
  z.strictObject({ id, component: z.literal("Card"), child: id }),
  z.strictObject({ id, component: z.literal("Text"), text }),
  z.strictObject({ id, component: z.literal("Badge"), text }),
  z.strictObject({ id, component: z.literal("MetricChart"), resultId: id }),
  z.strictObject({ id, component: z.literal("TextField"), label: text.trim().min(1), value: binding, variant: z.enum(["shortText", "longText"]).optional() }),
  z.strictObject({ id, component: z.literal("CheckBox"), label: text.trim().min(1), value: binding }),
  z.strictObject({
    id,
    component: z.literal("Button"),
    child: id,
    action: z.strictObject({
      event: z.strictObject({ name: key, context: z.record(key, z.union([scalar, binding])) }),
    }),
  }),
])

const surface = z.strictObject({
  surfaceId: id,
  catalogId: z.literal(catalogId),
  components: z.array(component).min(1).max(500),
  dataModel: z.record(key, scalar).optional(),
})
const version = z.literal("1.0")
export const messages = z.array(z.union([
  z.strictObject({ version, createSurface: surface }),
  z.strictObject({
    version,
    updateComponents: z.strictObject({ surfaceId: id, components: z.array(component).min(1).max(500) }),
  }),
  z.strictObject({ version, updateDataModel: z.strictObject({ surfaceId: id, path, value: scalar.nullable() }) }),
])).min(1).max(100)

export type Component = z.infer<typeof component>
export type Surface = {
  surfaceId: string
  nodes: Map<string, Component>
  data: Record<string, string | boolean>
  chartResults: ReadonlyMap<string, ChartBinding>
}

export function initialSurface(chartResults: Surface["chartResults"] = new Map()): Surface {
  return { surfaceId: "", nodes: new Map(), data: {}, chartResults }
}

function validateTree(nodes: Map<string, Component>, complete: boolean) {
  const seen = new Set<string>()
  function visit(nodeId: string, depth: number) {
    if (depth > 12) throw new Error("Surface exceeds 12 levels")
    if (seen.has(nodeId)) throw new Error(`Repeated or cyclic child: ${nodeId}`)
    seen.add(nodeId)
    const node = nodes.get(nodeId)
    if (!node) {
      if (complete) throw new Error(`Missing component: ${nodeId}`)
      return
    }

    if (node.component === "Button") {
      const label = nodes.get(node.child)
      if (label && (label.component !== "Text" || !label.text.trim())) {
        throw new Error(`Button ${nodeId} requires a non-empty Text child`)
      }
    }
    const children = "children" in node ? node.children : "child" in node ? [node.child] : []
    for (const child of children) visit(child, depth + 1)
  }
  visit("root", 0)
  if (complete && seen.size !== nodes.size) throw new Error("Surface has unreachable components")
}

export function applyMessage(current: Surface, message: z.infer<typeof messages>[number]): Surface {
  const creating = "createSurface" in message
  const update = creating ? message.createSurface
    : "updateComponents" in message ? message.updateComponents : message.updateDataModel
  if (creating ? current.surfaceId : update.surfaceId !== current.surfaceId) {
    throw new Error(`Unexpected surface: ${update.surfaceId}`)
  }
  if ("path" in update) {
    const data = { ...current.data }
    const name = update.path.slice(1)
    if (update.value === null) delete data[name]
    else data[name] = update.value
    return { ...current, data }
  }

  const nodes = new Map(current.nodes)
  const ids = new Set<string>()
  for (const node of update.components) {
    if (ids.has(node.id)) throw new Error(`Duplicate component in batch: ${node.id}`)
    if (node.component === "MetricChart" && current.chartResults.get(node.resultId)?.surfaceId !== update.surfaceId) {
      throw new Error(`Chart result unavailable for this surface: ${node.resultId}`)
    }
    ids.add(node.id)
    nodes.set(node.id, node)
  }
  if (nodes.size > 500) throw new Error("Surface exceeds 500 components")
  validateTree(nodes, false)
  return {
    ...current,
    surfaceId: update.surfaceId,
    nodes,
    data: creating ? message.createSurface.dataModel ?? {} : current.data,
  }
}

export function replay(source: string, initial = initialSurface()) {
  if (source.length > 256_000) throw new Error("Input exceeds 256,000 characters")
  const parsed = messages.parse(JSON.parse(source))
  const result = parsed.reduce(applyMessage, initial)
  validateTree(result.nodes, true)
  return parsed
}

export function resolve(data: Surface["data"], value: string | boolean | { "@path": string }) {
  if (typeof value !== "object") return value
  const name = value["@path"].slice(1)
  return Object.hasOwn(data, name) ? data[name] : ""
}

export function makeAction(
  surface: Surface,
  node: Extract<Component, { component: "Button" }>,
) {
  const event = node.action.event
  return {
    version: "1.0",
    action: {
      surfaceId: surface.surfaceId,
      sourceComponentId: node.id,
      name: event.name,
      timestamp: new Date().toISOString(),
      context: Object.fromEntries(Object.entries(event.context).map(
        ([key, value]) => [key, resolve(surface.data, value)],
      )),
    },
  }
}
