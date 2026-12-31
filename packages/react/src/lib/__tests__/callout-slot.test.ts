import { afterEach, describe, expect, it } from "vitest"

import { createCalloutSlot, type CalloutEntry } from "@ctrl-k/lapis-react/lib/callout-slot"

function setup() {
  const frames: (() => void)[] = []
  const slot = createCalloutSlot((choose) => frames.push(choose))
  const nextFrame = () => frames.splice(0).forEach((frame) => frame())
  const add = (id: string, rank: Partial<ReturnType<CalloutEntry["rank"]>> = {}, opensItself = true) => {
    const anchor = document.body.appendChild(document.createElement("button"))
    return slot.add(id, { anchor, opensItself, rank: () => ({ priority: 0, feature: true, ready: true, ...rank }) })
  }
  const statuses = (...ids: string[]) => ids.map(slot.status).join(" ")
  return { slot, add, nextFrame, statuses }
}

afterEach(() => document.body.replaceChildren())

describe("callout slot", () => {
  it("waits a frame, then opens the one with the highest priority", () => {
    const { add, nextFrame, statuses } = setup()
    add("a")
    add("b", { priority: 2, feature: false })
    add("c", { priority: 1 })
    expect(statuses("a", "b", "c")).toBe("waiting waiting waiting")
    nextFrame()
    expect(statuses("a", "b", "c")).toBe("beacon self beacon")
  })

  it("prefers a feature, then the control that comes first on the page", () => {
    const { slot, add, nextFrame, statuses } = setup()
    add("beta", { feature: false })
    const [first, second] = [0, 1].map(() => document.body.appendChild(document.createElement("button")))
    const rank = () => ({ priority: 0, feature: true, ready: true })
    slot.add("second", { anchor: second, opensItself: true, rank })
    slot.add("first", { anchor: first, opensItself: true, rank })
    nextFrame()
    expect(statuses("beta", "second", "first")).toBe("beacon beacon self")
  })

  it("doesn't interrupt an open one, whatever the priority", () => {
    const { add, nextFrame, statuses } = setup()
    add("a")
    nextFrame()
    add("b", { priority: 9 })
    nextFrame()
    expect(statuses("a", "b")).toBe("self beacon")
  })

  it("doesn't open the next one when one goes away, until that mounts again", () => {
    const { add, nextFrame, statuses } = setup()
    const removeA = add("a")
    const removeB = add("b")
    nextFrame()
    removeA()
    nextFrame()
    expect(statuses("b")).toBe("beacon")
    removeB()
    add("b")
    nextFrame()
    expect(statuses("b")).toBe("self")
  })

  it("leaves one that isn't ready waiting, to compete later", () => {
    const { slot, nextFrame, statuses } = setup()
    const rank = { ready: false }
    slot.add("a", { anchor: document.body, opensItself: true, rank: () => ({ priority: 0, feature: true, ...rank }) })
    nextFrame()
    expect(statuses("a")).toBe("waiting")
    rank.ready = true
    slot.compete()
    nextFrame()
    expect(statuses("a")).toBe("self")
  })

  it("lets a click win, and keeps the closed one as a beacon", () => {
    const { slot, add, nextFrame, statuses } = setup()
    add("a")
    add("quiet", { priority: 9 }, false)
    nextFrame()
    expect(statuses("a", "quiet")).toBe("self beacon")
    slot.open("quiet")
    expect(statuses("a", "quiet")).toBe("beacon click")
    slot.close("quiet")
    nextFrame()
    expect(statuses("a", "quiet")).toBe("beacon beacon")
  })

  it("survives being added, removed and added again before the choice", () => {
    const { add, nextFrame, statuses } = setup()
    add("a")()
    add("a")
    nextFrame()
    expect(statuses("a")).toBe("self")
  })
})
