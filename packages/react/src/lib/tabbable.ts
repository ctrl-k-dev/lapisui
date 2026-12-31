const CANDIDATES =
  "a[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable=true], [tabindex]"

/** What Tab stops at in `root`, itself included, in page order. */
export const tabbable = (root: Element) =>
  [root, ...root.querySelectorAll(CANDIDATES)].filter(
    (element): element is HTMLElement =>
      element.matches(CANDIDATES) &&
      (element as HTMLElement).tabIndex >= 0 &&
      !element.matches(":disabled, [inert] *, [data-base-ui-focus-guard]") &&
      element.checkVisibility?.({ visibilityProperty: true }) !== false
  )

/**
 * Takes what is in `popup` out of the tab order, or puts it back. Base UI does
 * the same when focus leaves a popup, and keeps the old value in the same
 * attribute.
 */
export function setInTabOrder(popup: Element, on: boolean) {
  if (on) {
    for (const element of popup.querySelectorAll<HTMLElement>("[data-tabindex]")) {
      const { tabindex } = element.dataset
      if (tabindex) element.setAttribute("tabindex", tabindex)
      else element.removeAttribute("tabindex")
      delete element.dataset.tabindex
    }
    return
  }
  for (const element of tabbable(popup)) {
    if (element === popup) continue
    element.dataset.tabindex = element.getAttribute("tabindex") ?? ""
    element.tabIndex = -1
  }
}
