import * as React from "react"
import type { Popover } from "@base-ui/react/popover"

import {
  beaconCorner,
  inView,
  isCovered,
  layerOf,
  placeBeacon,
  watchAnchor,
} from "@ctrl-k/lapis-react/lib/anchor-view"
import { calloutSlot, type CalloutStatus } from "@ctrl-k/lapis-react/lib/callout-slot"
import { setInTabOrder, tabbable } from "@ctrl-k/lapis-react/lib/tabbable"

/** How long the exit animations need. */
const EXIT_MS = 120

export interface UseCalloutOptions {
  anchor: React.RefObject<Element | null>
  active: boolean
  onDismiss?: () => void
  /** False for a CalloutBeacon. */
  opensItself: boolean
  priority: number
  feature: boolean
  /** Whether the popup goes above or below the control, not beside it. */
  vertical: boolean
}

/** Whether Escape is for something other than the callout on `control`. */
const isForSomethingElse = (event: KeyboardEvent, control: Element, popup: Element | null) => {
  const focused = document.activeElement
  if (event.isComposing) return true
  if (!focused || !popup || popup.contains(focused)) return false
  // Scrolled out of view with its control, or behind a dialog.
  if (popup.checkVisibility?.({ visibilityProperty: true }) === false || isCovered(popup)) return true
  if (focused.matches("[role=combobox][aria-expanded=true]")) return true
  const layer = layerOf(focused)
  return !!layer && layer !== layerOf(control)
}

/** Everything about a callout except how it looks. */
export function useCallout(options: UseCalloutOptions) {
  const { anchor, active, opensItself, vertical } = options
  // Not useId, which can repeat when a page has several React roots.
  const [id] = React.useState(() => Symbol())
  const latest = React.useRef(options)
  const popupRef = React.useRef<HTMLDivElement>(null)
  const beaconRef = React.useRef<HTMLButtonElement>(null)
  const placeRef = React.useRef<HTMLSpanElement>(null)
  /** Set when a keydown starts, as focus may have moved when Base UI asks to close. */
  const escapeElsewhere = React.useRef(false)

  const [control, setControl] = React.useState<Element | null>(null)
  // After every render, as the anchor can mount later than this or become another element.
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  React.useLayoutEffect(() => {
    latest.current = options
    // oxlint-disable-next-line react/set-state-in-effect
    setControl(anchor.current)
  })

  const [dismissed, setDismissed] = React.useState(false)
  if (!active && dismissed) setDismissed(false)
  const live = active && !dismissed && !!control

  // The control can also come and go without a render here, such as in a dialog.
  React.useEffect(() => {
    if (!active || dismissed) return
    const observer = new MutationObserver(() => setControl(anchor.current))
    observer.observe(document.body, { childList: true, subtree: true })
    // A control after this in the same commit gets its ref after the layout effect above.
    // oxlint-disable-next-line react/set-state-in-effect
    setControl(anchor.current)
    return () => observer.disconnect()
  }, [active, dismissed, anchor])

  const current = React.useSyncExternalStore(
    calloutSlot.subscribe,
    () => calloutSlot.status(id),
    () => "waiting" as const
  )
  // Kept while it leaves, so a beacon can fade out.
  const [status, setStatus] = React.useState<CalloutStatus>("waiting")
  if (live && status !== current) setStatus(current)
  const open = live && (current === "self" || current === "click")
  // Kept while the popup closes, which it does where it was.
  const [openedBy, setOpenedBy] = React.useState<"self" | "click" | null>(null)
  if (open && openedBy !== current) setOpenedBy(current as "self" | "click")

  const [present, setPresent] = React.useState(false)
  if (live && !present) setPresent(true)
  React.useEffect(() => {
    if (live || !present) return
    const timer = setTimeout(() => {
      setPresent(false)
      setStatus("waiting")
      setOpenedBy(null)
    }, EXIT_MS)
    return () => clearTimeout(timer)
  }, [live, present])

  React.useEffect(() => {
    if (!live) return
    return calloutSlot.add(id, {
      opensItself,
      rank: () => {
        const { anchor, priority, feature } = latest.current
        const element = anchor.current
        return { anchor: element, priority, feature, ready: !!element && inView(element) && !isCovered(element) }
      },
    })
  }, [live, id, opensItself])

  /** Focus that is about to disappear goes to the control. */
  const rescueFocus = React.useCallback(() => {
    const focused = document.activeElement
    if (!control || !focused || (focused !== beaconRef.current && !popupRef.current?.contains(focused))) return
    const target = tabbable(control)[0] ?? control
    if ("focus" in target) (target as HTMLElement).focus()
  }, [control])
  React.useLayoutEffect(() => {
    if (!live) rescueFocus()
  }, [live, rescueFocus])

  const dismiss = React.useCallback(() => {
    rescueFocus()
    setDismissed(true)
    latest.current.onDismiss?.()
  }, [rescueFocus])

  // On the element, so it also works when the app stops the event further up.
  React.useEffect(() => {
    if (!live || !control) return
    // The keyboard can open its menu or list without a click. The page can too, which isn't using it.
    let pressed = false
    const onKeyDown = () => {
      pressed = true
      setTimeout(() => (pressed = false))
    }
    const popup = new MutationObserver(() => {
      if (pressed && control.getAttribute("aria-expanded") === "true") dismiss()
    })
    popup.observe(control, { attributeFilter: ["aria-expanded"] })
    control.addEventListener("click", dismiss)
    control.addEventListener("keydown", onKeyDown)
    return () => {
      popup.disconnect()
      control.removeEventListener("keydown", onKeyDown)
      control.removeEventListener("click", dismiss)
    }
  }, [live, control, dismiss])

  // A waiting callout competes again once its control can be seen.
  React.useEffect(() => {
    if (!live || !control || current !== "waiting" || !opensItself) return
    const unwatch = watchAnchor(control, calloutSlot.compete)
    const dialogs = new MutationObserver(calloutSlot.compete)
    dialogs.observe(document.body, { subtree: true, attributeFilter: ["aria-hidden", "inert"] })
    return () => {
      unwatch()
      dialogs.disconnect()
    }
  }, [live, control, current, opensItself])

  const layer = control && layerOf(control)
  const hasBeacon = status === "beacon" || status === "click"
  // The beacon renders in place, unless the control is in a dialog that this is not in, or the other way around.
  const [beaconHost, setBeaconHost] = React.useState<Element | null>(null)
  React.useLayoutEffect(() => {
    const place = placeRef.current
    setBeaconHost(place && layerOf(place) !== layer ? (layer ?? document.body) : null)
  }, [layer, present])
  React.useLayoutEffect(() => {
    const beacon = beaconRef.current
    if (!control || !beacon || !hasBeacon) return
    const place = () => placeBeacon(control, beacon)
    place()
    return watchAnchor(control, place)
  }, [control, hasBeacon, beaconHost])

  const openedItself = open && current === "self"
  React.useEffect(() => {
    if (!open || !control) return
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      escapeElsewhere.current = isForSomethingElse(event, control, popupRef.current)
      if (escapeElsewhere.current || !layerOf(control)) return
      // Only the callout, not also the dialog it is in.
      event.preventDefault()
      event.stopImmediatePropagation()
      if (openedItself) dismiss()
      else calloutSlot.close(id)
    }
    document.addEventListener("keydown", onEscape, true)
    return () => document.removeEventListener("keydown", onEscape, true)
  }, [open, openedItself, control, dismiss, id])

  // A callout that opened by itself comes right after its control in the tab
  // order, though it is at the end of the page. Without a trigger, Base UI's
  // focus guards would hold focus on something invisible instead.
  React.useEffect(() => {
    if (!openedItself || !control) return
    let backwards = false
    let expiry: ReturnType<typeof setTimeout> | undefined
    /** What it comes after. For a control that can't take focus, that is the last stop in its dialog, which keeps focus from going further. */
    const stopBefore = (popup: Element) =>
      tabbable(control).at(-1) ??
      (layer ? tabbable(layer).filter((element) => !popup.contains(element)).at(-1) : undefined)
    const onKeyDown = (event: KeyboardEvent) => {
      const popup = popupRef.current
      if (event.key !== "Tab" || event.defaultPrevented || !popup || isCovered(popup)) return
      for (const root of [placeRef.current, popup.closest("[data-base-ui-portal]")]) {
        root?.querySelectorAll<HTMLElement>("[data-base-ui-focus-guard]").forEach((guard) => (guard.tabIndex = -1))
      }
      const focused = document.activeElement
      const from = stopBefore(popup)
      const inside = popup.contains(focused)
      backwards = event.shiftKey && !inside
      clearTimeout(expiry)
      expiry = setTimeout(() => (backwards = false))
      setInTabOrder(popup, inside || focused === from || !from)
      const stops = tabbable(popup)
      if (!from || !stops.length) return
      if (event.shiftKey) {
        if (focused !== stops[0] && focused !== popup) return
        event.preventDefault()
        from.focus()
      } else if (focused === from) {
        event.preventDefault()
        stops[0].focus()
      } else if (focused === stops.at(-1)) {
        // The browser goes on from here, to what comes after the control.
        from.focus()
      }
    }
    // Shift+Tab from what comes after the popup reaches the stop before it first.
    const onFocusIn = ({ target }: Event) => {
      const popup = popupRef.current
      if (!backwards) return
      // A dialog goes around to its last stop a frame after its guard gets focus.
      if ((target as Element).matches("[data-base-ui-focus-guard]")) return clearTimeout(expiry)
      backwards = false
      if (!popup || target !== stopBefore(popup)) return
      setInTabOrder(popup, true)
      tabbable(popup).at(-1)?.focus()
    }
    document.addEventListener("keydown", onKeyDown)
    document.addEventListener("focusin", onFocusIn)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
      document.removeEventListener("focusin", onFocusIn)
      clearTimeout(expiry)
    }
  }, [openedItself, control, layer])

  const onOpenChange = (next: boolean, details: Popover.Root.ChangeEventDetails) => {
    if (next) return calloutSlot.open(id)
    const escape = details.reason === "escape-key"
    if (escape && (escapeElsewhere.current || details.event.defaultPrevented)) {
      details.cancel()
      details.allowPropagation()
    } else if (current === "click") {
      calloutSlot.close(id)
    } else if (escape) {
      dismiss()
    } else {
      details.cancel()
    }
  }

  // The width of the beacon and the height of the control, so the arrow points at
  // the beacon and the popup covers neither. Turned around for a popup beside them.
  const beaconAnchor = React.useMemo(
    () =>
      control && {
        contextElement: control,
        getBoundingClientRect() {
          const { left, right, top } = control.getBoundingClientRect()
          const { x, y } = beaconCorner(control)
          const ring = 8
          return vertical
            ? new DOMRect(x - ring, top, ring * 2, y + ring - top)
            : new DOMRect(Math.min(left, x - ring), y - ring, Math.max(right, x + ring) - Math.min(left, x - ring), ring * 2)
        },
      },
    [control, vertical]
  )

  const popupAnchor = openedBy === "click" ? beaconAnchor : control

  return {
    present: present && !!control,
    live,
    open,
    openedBy,
    hasBeacon,
    /** A beacon that was a popup a moment ago doesn't announce itself with a pulse. */
    wasOpen: openedBy !== null,
    beaconHost,
    layer,
    popupAnchor,
    /** A popup meant for beside the beacon can end up above it, and then has to clear the whole control. */
    sideOffset: ({ side }: { side: string }) =>
      10 + (side === "top" && control && popupAnchor ? popupAnchor.getBoundingClientRect().top - control.getBoundingClientRect().top : 0),
    direction: control ? (getComputedStyle(control).direction as "ltr" | "rtl") : undefined,
    dismiss,
    onOpenChange,
    popupRef,
    beaconRef,
    placeRef,
  }
}
