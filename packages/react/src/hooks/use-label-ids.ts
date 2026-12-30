"use client"

import * as React from "react"

/**
 * The ids of the `<label>`s of a control, for `aria-labelledby`, so its name can
 * hold more than the label or name a second element. A label without an id gets
 * one. `undefined` before mount and without a label.
 */
function useLabelIds(control: React.RefObject<HTMLButtonElement | null>, id: string | undefined) {
  const generatedId = React.useId()
  const [ids, setIds] = React.useState<string>()
  React.useLayoutEffect(() => {
    const element = control.current
    if (!element) return
    const sync = () =>
      setIds(Array.from(element.labels ?? [], (label, i) => (label.id ||= `${generatedId}label-${i}`)).join(" ") || undefined)
    sync()
    // A label can mount, or be pointed here, after the control has rendered.
    const observer = new MutationObserver(sync)
    observer.observe(element.getRootNode(), { subtree: true, childList: true, attributeFilter: ["for", "id"] })
    return () => observer.disconnect()
  }, [control, id, generatedId])
  return ids
}

export { useLabelIds }
