import * as React from "react"

/**
 * Whether the element's content is larger than its box, so it can be made a
 * focusable scroll region only while there is something to scroll. Re-measures
 * when the element or a direct child resizes, when children come or go and when
 * a font loads; pass `content` for changes none of these show, such as new text
 * in an inline child.
 */
export function useOverflows(ref: React.RefObject<HTMLElement | null>, content?: unknown) {
  const [overflows, setOverflows] = React.useState(false)
  React.useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () =>
      setOverflows(
        element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight
      )
    measure()
    // A late font can widen inline text without resizing the element or a child.
    const fonts = document.fonts as FontFaceSet | undefined
    fonts?.addEventListener("loadingdone", measure)
    const stopFonts = () => fonts?.removeEventListener("loadingdone", measure)
    if (typeof ResizeObserver === "undefined") return stopFonts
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
      stopFonts()
      resize.disconnect()
      mutation.disconnect()
    }
  }, [ref, content])
  return overflows
}
