type Box = { left: number; top: number; width: number; height: number }

const PORTAL = "[data-base-ui-portal]"

/** The dialog or popup an element is in, as the element to portal into. */
export const layerOf = (element: Element) =>
  element.closest<HTMLElement>(PORTAL) ??
  element.closest<HTMLElement>("dialog, [role=dialog], [role=alertdialog], [role=menu], [role=listbox]")

/** Whether an open modal dialog has hidden an element. */
export const isCovered = (element: Element) => !!element.closest("[aria-hidden=true], [inert]")

/** Whether an ancestor is what a fixed element is positioned against. */
const containsFixed = ({ transform, translate, scale, rotate, filter, backdropFilter, perspective }: CSSStyleDeclaration) =>
  [transform, translate, scale, rotate, filter, backdropFilter, perspective].some((value) => value && value !== "none")

/** Whether some of `box`, a part of `element`, is in the window and not scrolled out of a container. */
export function inView(element: Element, box: Box = element.getBoundingClientRect()): boolean {
  if (element.checkVisibility?.({ visibilityProperty: true }) === false) return false
  let { left, top } = box
  let right = left + box.width
  let bottom = top + box.height
  const clip = (l: number, t: number, r: number, b: number) => {
    left = Math.max(left, l)
    top = Math.max(top, t)
    right = Math.min(right, r)
    bottom = Math.min(bottom, b)
  }
  clip(0, 0, window.innerWidth, window.innerHeight)
  let { position } = getComputedStyle(element)
  for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    const style = getComputedStyle(parent)
    const contains =
      containsFixed(style) || (position === "absolute" ? style.position !== "static" : position !== "fixed")
    if (!contains) continue
    if (/auto|scroll|hidden|clip/.test(style.overflow)) {
      const edge = parent.getBoundingClientRect()
      clip(edge.left, edge.top, edge.right, edge.bottom)
    }
    position = style.position
  }
  return right - left >= Math.min(1, box.width) && bottom - top >= Math.min(1, box.height)
}

/** Half of the beacon's 24px target, which is centred on the corner. */
const HALF = 12

/** The bottom corner at the inline end, moved in when the beacon would leave the window. */
export function beaconCorner(anchor: Element) {
  const { left, right, bottom } = anchor.getBoundingClientRect()
  const end = getComputedStyle(anchor).direction === "rtl" ? left : right
  return {
    x: Math.max(HALF, Math.min(end, window.innerWidth - HALF)),
    y: Math.max(HALF, Math.min(bottom, window.innerHeight - HALF)),
  }
}

/** Moves a `position: fixed` beacon to its corner, and hides it when the corner is out of view. */
export function placeBeacon(anchor: Element, beacon: HTMLElement) {
  const { x, y } = beaconCorner(anchor)
  const { left, right, bottom } = anchor.getBoundingClientRect()
  // The last pixel of the control in that corner.
  const pixel = { left: Math.max(left, Math.min(x, right - 1)), top: bottom - 1, width: 1, height: 1 }
  beacon.toggleAttribute("data-anchor-hidden", !inView(anchor, pixel))
  // Measured, so it doesn't matter which ancestor "fixed" is relative to, or how that is scaled.
  const { style } = beacon
  const at = beacon.getBoundingClientRect()
  if (style.left && Math.abs(at.left + at.width / 2 - x) + Math.abs(at.top + at.height / 2 - y) < 0.5) return
  style.left = style.top = "0px"
  const origin = beacon.getBoundingClientRect()
  const scale = origin.width / beacon.offsetWidth || 1
  style.left = `${(x - origin.left) / scale - HALF}px`
  style.top = `${(y - origin.top) / scale - HALF}px`
}

/** Calls `onChange` when an element may have moved, changed size or gone in or out of view. */
export function watchAnchor(element: Element, onChange: () => void) {
  addEventListener("scroll", onChange, { capture: true, passive: true })
  addEventListener("resize", onChange)
  const size = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(onChange)
  size?.observe(element)

  // Layout can move it without a scroll or resize. The observed area is where the
  // element is now, so any move takes part of it out.
  let area: IntersectionObserver | undefined
  const watchArea = () => {
    if (typeof IntersectionObserver === "undefined") return
    area?.disconnect()
    const at = element.getBoundingClientRect()
    const { clientWidth, clientHeight } = document.documentElement
    let settled = false
    area = new IntersectionObserver(
      ([{ boundingClientRect: now }]) => {
        if (!settled && now.left === at.left && now.top === at.top) {
          settled = true
          return
        }
        onChange()
        watchArea()
      },
      {
        rootMargin: [at.top, clientWidth - at.right, clientHeight - at.bottom, at.left]
          .map((inset) => `${-Math.floor(inset)}px`)
          .join(" "),
        threshold: Array.from({ length: 11 }, (_, i) => i / 10),
      }
    )
    area.observe(element)
  }
  watchArea()

  return () => {
    removeEventListener("scroll", onChange, { capture: true })
    removeEventListener("resize", onChange)
    size?.disconnect()
    area?.disconnect()
  }
}
