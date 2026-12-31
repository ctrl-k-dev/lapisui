import { describe, expect, it } from "vitest"

import incident from "./fixtures/incident.json"
import invoice from "./fixtures/invoice.json"
import rollout from "./fixtures/rollout.json"
import review from "./fixtures/review.json"
import { a2uiCatalogId, applyMessage, createA2uiSession, getA2uiCatalog, initialSurface, makeAction, parseA2uiMessage, replay, resolve, setA2uiValue } from "@ctrl-k/lapis-react/lib/a2ui"

describe("A2UI prototype", () => {
  it("accepts the agent-generated deployment review and emits both actions", () => {
    const surface = replay(JSON.stringify(review)).reduce(applyMessage, initialSurface())
    for (const [id, name] of [["approve_button", "approve"], ["request_changes_button", "request_changes"]]) {
      const node = surface.nodes.get(id)
      if (node?.component !== "Button") throw new Error(`Expected button ${id}`)
      expect(makeAction(surface, node).action).toMatchObject({
        name, surfaceId: "review", sourceComponentId: id, context: { buildId: "1842" },
      })
    }
  })

  it("applies split component updates and resolves the current form value on action", () => {
    const [message] = incident
    const { components, ...rest } = message.createSurface
    const parsed = replay(JSON.stringify([
      { ...message, createSurface: { ...rest, components: components.slice(0, 3) } },
      { version: "1.0", updateComponents: { surfaceId: "incident", components: components.slice(3) } },
      { version: "1.0", updateDataModel: { surfaceId: "incident", path: "/summary", value: "Edited locally" } },
    ]))
    const first = applyMessage(initialSurface(), parsed[0])
    expect(first.nodes.has("summary")).toBe(false)
    const surface = parsed.slice(1).reduce(applyMessage, first)
    const button = surface.nodes.get("publish")
    if (button?.component !== "Button") throw new Error("Expected publish button")
    expect(makeAction(surface, button).action).toMatchObject({
      name: "publish_update", context: { summary: "Edited locally" },
    })
  })

  it.each([
    { fixture: rollout, id: "schedule", edits: { window: "Fri 01:00 UTC", notify: false },
      name: "schedule_rollout", context: { releaseId: "rel_1842", window: "Fri 01:00 UTC", notify: false } },
    { fixture: invoice, id: "route", edits: { note: "Check signed PO", includePo: true },
      name: "route_to_ap", context: { invoiceId: "INV-4831", note: "Check signed PO", includePo: true } },
    { fixture: invoice, id: "send_back", edits: { note: "Check signed PO", includePo: true },
      name: "return_to_requester", context: { invoiceId: "INV-4831", note: "Check signed PO" } },
  ])("emits the edited action context for $name", ({ fixture, id, edits, name, context }) => {
    let surface = replay(JSON.stringify(fixture)).reduce(applyMessage, initialSurface())
    for (const [key, value] of Object.entries(edits)) {
      surface = applyMessage(surface, { version: "1.0", updateDataModel: {
        surfaceId: surface.surfaceId, path: `/${key}`, value,
      } })
    }
    const node = surface.nodes.get(id)
    if (node?.component !== "Button") throw new Error(`Expected button ${id}`)
    expect(makeAction(surface, node).action).toEqual(expect.objectContaining({ name, context }))
  })

  it.each([
    ['"child":"content"', '"child":"root"'],
    ['"child":"content"', '"child":"missing"'],
    ['"component":"Badge"', '"component":"Unknown"'],
  ])("rejects an invalid replacement of %s", (from, to) => {
    expect(() => replay(JSON.stringify(review).replace(from, to))).toThrow()
  })
})

it("advertises charts separately and isolates live page data from agent writes", () => {
  const initial = initialSurface({ hostData: { status: "3 open tickets" } })
  const source = JSON.stringify([{
    version: "1.0",
    createSurface: {
      surfaceId: "page", catalogId: a2uiCatalogId, dataModel: { status: "agent draft" },
      components: [{ id: "root", component: "Text", text: { "@path": "/host/status" } }],
    },
  }])
  const state = replay(source, initial).reduce(applyMessage, initial)
  expect(resolve(state, { "@path": "/host/status" })).toBe("3 open tickets")
  expect(resolve(setA2uiValue(state, "/status", "changed"), { "@path": "/host/status" })).toBe("3 open tickets")
  expect(() => parseA2uiMessage({
    version: "1.0", updateDataModel: { surfaceId: "page", path: "/host/status", value: "changed" },
  })).toThrow()
  expect(getA2uiCatalog().chartCatalog).toBeUndefined()
  expect(getA2uiCatalog({ charts: true }).chartCatalog?.components.MetricChart).toBeDefined()
})

it("publishes valid session messages and preserves the snapshot on rejection", () => {
  const session = createA2uiSession()
  let updates = 0
  const unsubscribe = session.subscribe(() => { updates++ })
  session.receive(incident[0])
  const previous = session.getSnapshot()
  expect(() => session.receive({ version: "1.0", updateDataModel: {
    surfaceId: "other", path: "/summary", value: "wrong surface",
  } })).toThrow()
  expect(session.getSnapshot()).toBe(previous)
  session.setValue("/summary", "Page edited")
  expect(session.getSnapshot().data.summary).toBe("Page edited")
  unsubscribe()
  session.setHostData({ status: "ready" })
  expect(updates).toBe(2)
})

it("allows forward references during streaming and reports missing nodes at completion", () => {
  const session = createA2uiSession()
  session.receive({ version: "1.0", createSurface: {
    surfaceId: "page", catalogId: a2uiCatalogId,
    components: [{ id: "root", component: "Card", child: "label" }],
  } })
  expect(() => session.finish()).toThrow("Missing component: label")
  session.receive({ version: "1.0", updateComponents: {
    surfaceId: "page", components: [{ id: "label", component: "Text", text: "Ready" }],
  } })
  expect(() => session.finish()).not.toThrow()
})
