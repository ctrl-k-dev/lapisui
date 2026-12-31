import * as React from "react"
import { dwell } from "@ctrl-k/lapis-tokens"

/** How long after a tooltip closes the next one still opens at once, in ms. */
const SKIP_DELAY = 400

// Shared by every tooltip on the page, so that moving along a toolbar waits
// only once. No provider needed.
let open = 0
let skip = false
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function setSkip(next: boolean) {
  clearTimeout(timer)
  if (skip === next) return
  skip = next
  for (const listener of listeners) listener()
}

/** Call when a tooltip opens. Returns what to call when it closes. */
export function tooltipOpened() {
  open++
  setSkip(true)
  return () => {
    if (--open === 0) timer = setTimeout(setSkip, SKIP_DELAY, false)
  }
}

export const getTooltipDwell = () => (skip ? 0 : dwell.tooltip)

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useTooltipDwell = () => React.useSyncExternalStore(subscribe, getTooltipDwell, () => dwell.tooltip)
