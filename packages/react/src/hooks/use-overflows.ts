import * as React from "react"

/**
 * Whether the element's content is larger than its box, so it can be made a
 * focusable scroll region only while there is something to scroll. Re-measures
 * when the element or a direct child resizes and when children come or go; pass
 * `content` for changes neither shows, such as text in an inline child.
 */
export function useOverflows(ref: React.RefObject<HTMLElement | null>, content?: unknown) {
  const [overflows, setOverflows] = React.useState(false)
  React.useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () =>
      setOverflows(
        element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1
      )
    measure()
    if (typeof ResizeObserver === "undefined") return
    const resize = new ResizeObserver(measure)
    const observe = () => {
      resize.disconnect()
      resize.observe(element)
      for (const child of element.children) resize.observe(child)
    }
    observe()
    // A new observation always reports once, so added children are measured too;
    // re-observing the element itself covers removals.
    const mutation = new MutationObserver(observe)
    mutation.observe(element, { childList: true })
    return () => {
      resize.disconnect()
      mutation.disconnect()
    }
  }, [ref, content])
  return overflows
}
