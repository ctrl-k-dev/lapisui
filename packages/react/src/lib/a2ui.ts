import { z } from "zod"

export type A2uiChartResult = {
  title: string
  source: string
  unit: string
  kind: "line" | "bar"
  categoryLabel: string
  filters: readonly string[]
  range?: readonly [string, string]
  points: ReadonlyArray<{ label: string; value: number | null }>
  valueFormat?: Intl.NumberFormatOptions
}

export type A2uiChartBinding = { surfaceId: string; result: A2uiChartResult }

export const a2uiCatalogId = "urn:lapis:a2ui:prototype:1"
export const a2uiChartCatalogId = "urn:lapis:a2ui:charts:1"

const id = z.string().regex(/^[a-zA-Z_][a-zA-Z_0-9]*$/).max(80)
const text = z.string().max(4000)
const scalar = z.union([text, z.boolean()])
const key = z.string().regex(/^[a-zA-Z][a-zA-Z_0-9]*$/).max(80)
const path = z.string().regex(/^\/[a-zA-Z][a-zA-Z_0-9]*$/).max(81)
const binding = z.strictObject({ "@path": path })
const hostBinding = z.strictObject({ "@path": z.string().regex(/^\/host\/[a-zA-Z][a-zA-Z_0-9]*$/).max(86) })
const readable = z.union([binding, hostBinding])
const component = z.discriminatedUnion("component", [
  z.strictObject({ id, component: z.literal("Column"), children: z.array(id).max(100) }),
  z.strictObject({ id, component: z.literal("Row"), children: z.array(id).max(100) }),
  z.strictObject({ id, component: z.literal("Card"), child: id }),
  z.strictObject({ id, component: z.literal("Text"), text: z.union([text, readable]) }),
  z.strictObject({ id, component: z.literal("Badge"), text: z.union([text, readable]) }),
  z.strictObject({ id, component: z.literal("MetricChart"), "@catalogId": z.literal(a2uiChartCatalogId), resultId: id }),
  z.strictObject({ id, component: z.literal("TextField"), label: text.trim().min(1), value: binding, variant: z.enum(["shortText", "longText"]).optional() }),
  z.strictObject({ id, component: z.literal("CheckBox"), label: text.trim().min(1), value: binding }),
  z.strictObject({
    id,
    component: z.literal("Button"),
    child: id,
    action: z.strictObject({
      event: z.strictObject({ name: key, context: z.record(key, z.union([scalar, readable])) }),
    }),
  }),
])

const surface = z.strictObject({
  surfaceId: id,
  catalogId: z.literal(a2uiCatalogId),
  components: z.array(component).min(1).max(500),
  dataModel: z.record(key, scalar).optional(),
})
const version = z.literal("1.0")
const message = z.union([
  z.strictObject({ version, createSurface: surface }),
  z.strictObject({
    version,
    updateComponents: z.strictObject({ surfaceId: id, components: z.array(component).min(1).max(500) }),
  }),
  z.strictObject({ version, updateDataModel: z.strictObject({ surfaceId: id, path, value: scalar.nullable() }) }),
])
const messages = z.array(message).min(1).max(100)

export type A2uiMessage = z.infer<typeof message>
export const parseA2uiMessage = (input: unknown): A2uiMessage => message.parse(input)

type Component = z.infer<typeof component>
export type A2uiSurfaceState = {
  surfaceId: string
  nodes: Map<string, Component>
  data: Record<string, string | boolean>
  hostData?: Readonly<Record<string, string | boolean>>
  chartResults?: ReadonlyMap<string, A2uiChartBinding>
}

export function initialSurface(options: Pick<A2uiSurfaceState, "hostData" | "chartResults"> = {}): A2uiSurfaceState {
  return { ...options, surfaceId: "", nodes: new Map(), data: {} }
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
      if (label && (label.component !== "Text" || (typeof label.text === "string" && !label.text.trim()))) {
        throw new Error(`Button ${nodeId} requires a non-empty Text child`)
      }
    }
    const children = "children" in node ? node.children : "child" in node ? [node.child] : []
    for (const child of children) visit(child, depth + 1)
  }
  visit("root", 0)
  if (complete && seen.size !== nodes.size) throw new Error("Surface has unreachable components")
}

export function applyMessage(current: A2uiSurfaceState, message: A2uiMessage): A2uiSurfaceState {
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
    if (node.component === "MetricChart" && current.chartResults?.get(node.resultId)?.surfaceId !== update.surfaceId) {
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

export function resolve(surface: A2uiSurfaceState, value: string | boolean | { "@path": string }) {
  if (typeof value !== "object") return value
  const path = value["@path"]
  const host = path.startsWith("/host/")
  const data = host ? surface.hostData : surface.data
  const name = path.slice(host ? 6 : 1)
  return data && Object.hasOwn(data, name) ? data[name] : ""
}

export function makeAction(
  surface: A2uiSurfaceState,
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
        ([key, value]) => [key, resolve(surface, value)],
      )),
    },
  }
}

export type A2uiAction = ReturnType<typeof makeAction>

export function setA2uiValue(surface: A2uiSurfaceState, path: string, value: string | boolean) {
  return applyMessage(surface, parseA2uiMessage({
    version: "1.0", updateDataModel: { surfaceId: surface.surfaceId, path, value },
  }))
}

/** Agent-facing component schemas for this Lapis profile. Advertise charts only when the host can resolve them. */
export function getA2uiCatalog({ charts = false }: { charts?: boolean } = {}) {
  return {
    catalogId: a2uiCatalogId,
    components: Object.fromEntries(component.options.flatMap((schema) => {
      const name = schema.shape.component.value
      return name === "MetricChart" ? [] : [[name, z.toJSONSchema(schema)]]
    })),
    ...(charts ? {
      chartCatalog: {
        catalogId: a2uiChartCatalogId,
        components: { MetricChart: z.toJSONSchema(component.options.find(
          (schema) => schema.shape.component.value === "MetricChart",
        )!) },
      },
    } : {}),
  }
}

/** A synchronous, transport-neutral store for one surface. The app owns the connection and lifetime. */
export function createA2uiSession(options?: Parameters<typeof initialSurface>[0]) {
  let surface = initialSurface(options)
  const listeners = new Set<() => void>()

  function publish(next: A2uiSurfaceState) {
    surface = next
    for (const listener of listeners) listener()
  }

  return {
    getSnapshot: () => surface,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    receive(input: unknown) {
      publish(applyMessage(surface, parseA2uiMessage(input)))
    },
    finish() {
      validateTree(surface.nodes, true)
    },
    setValue(path: string, value: string | boolean) {
      publish(setA2uiValue(surface, path, value))
    },
    setHostData(hostData: A2uiSurfaceState["hostData"]) {
      publish({ ...surface, hostData })
    },
    setChartResults(chartResults: A2uiSurfaceState["chartResults"]) {
      publish({ ...surface, chartResults })
    },
  }
}

export type A2uiSession = ReturnType<typeof createA2uiSession>
