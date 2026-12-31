import { describe, expect, it } from "vitest"

import incident from "./fixtures/incident.json"
import invoice from "./fixtures/invoice.json"
import rollout from "./fixtures/rollout.json"
import review from "./fixtures/review.json"
import { applyMessage, initialSurface, makeAction, replay } from "./profile"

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
