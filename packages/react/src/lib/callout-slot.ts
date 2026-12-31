/**
 * The one place on the page where a callout can be open.
 *
 * - waiting: hasn't competed yet, or its control is off screen or behind a dialog
 * - self: open, by itself
 * - click: open, from its beacon
 * - beacon: closed, and shows its beacon
 */
export type CalloutStatus = "waiting" | "self" | "click" | "beacon"

export interface CalloutEntry {
  anchor: Element
  /** False for a CalloutBeacon, which only opens on a click. */
  opensItself: boolean
  /** Read when the choice is made. */
  rank: () => { priority: number; feature: boolean; ready: boolean }
}

export function createCalloutSlot(nextFrame: (choose: () => void) => void) {
  const entries = new Map<string, CalloutEntry & { status: CalloutStatus }>()
  const listeners = new Set<() => void>()
  let choosing = false

  const status = (id: string): CalloutStatus => entries.get(id)?.status ?? "waiting"
  const emit = () => listeners.forEach((listener) => listener())

  /** Everything else becomes a beacon, so callouts never open one after another. */
  const take = (id: string | undefined, how: "self" | "click") => {
    for (const [key, entry] of entries) entry.status = key === id ? how : "beacon"
    emit()
  }

  const choose = () => {
    choosing = false
    const all = [...entries]
    const open = all.find(([, { status }]) => status === "self" || status === "click")
    if (open) return take(open[0], open[1].status as "self" | "click")
    const [best] = all
      .filter(([, { status }]) => status === "waiting")
      .map(([id, { anchor, rank }]) => ({ id, anchor, ...rank() }))
      .filter(({ ready }) => ready)
      .sort(
        (a, b) =>
          b.priority - a.priority ||
          Number(b.feature) - Number(a.feature) ||
          (a.anchor.compareDocumentPosition(b.anchor) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)
      )
    if (best) take(best.id, "self")
  }

  /** Chooses which waiting callout opens, a frame later, so those that mount together compete. */
  const compete = () => {
    if (choosing) return
    choosing = true
    nextFrame(choose)
  }

  return {
    status,
    compete,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    add(id: string, entry: CalloutEntry) {
      entries.set(id, { ...entry, status: entry.opensItself ? "waiting" : "beacon" })
      emit()
      if (entry.opensItself) compete()
      return () => {
        entries.delete(id)
        emit()
      }
    },
    /** A click on a beacon, which always wins. */
    open(id: string) {
      if (entries.has(id)) take(id, "click")
    },
    /** Closed without being dismissed. */
    close(id: string) {
      const entry = entries.get(id)
      if (!entry || entry.status === "waiting") return
      entry.status = "beacon"
      emit()
    },
  }
}

export const calloutSlot = createCalloutSlot((choose) => requestAnimationFrame(choose))
