"use client"

// The tooltip of an icon-only control. Loaded on the first hover or focus (see
// use-label-tooltip.tsx), so floating-ui stays out of a plain Button import.
import * as React from "react"

import { Tooltip } from "@ctrl-k/lapis-react/components/tooltip"
import { isWithin } from "@ctrl-k/lapis-react/lib/is-within"
import { TooltipPopup } from "@ctrl-k/lapis-react/lib/tooltip-popup"
import { textOf, visibleText } from "@ctrl-k/lapis-react/lib/visible-text"

const clean = (text: string) => text.replace(/\s+/g, " ").trim()

const nameFromContent = (button: Element) =>
  textOf(button, (element) =>
    element === button
      ? undefined
      : element.matches("[aria-hidden=true]")
        ? ""
        : element.getAttribute("aria-label") || element.getAttribute("alt") || undefined
  )

const labelsOf = (button: Element) =>
  (button.getAttribute("aria-labelledby") ?? "")
    .split(/\s+/)
    .map((id) => id && button.ownerDocument.getElementById(id))
    .filter((label) => !!label)

/** `title`, or else the accessible name. Nothing if the button already shows that text, or any when `noText`. */
function tooltipText(button: Element, title: string | undefined, noText: boolean) {
  const shown = clean(visibleText(button))
  if (noText && shown) return ""
  const text = clean(
    title ||
      labelsOf(button)
        .map((label) => label.getAttribute("aria-label") || label.textContent)
        .join(" ") ||
      button.getAttribute("aria-label") ||
      nameFromContent(button)
  )
  return text === shown ? "" : text
}

/** Whether the button can't be used, or has opened a popup that the tooltip would cover. */
const isBlocked = (button: Element, focusableWhenDisabled: boolean | undefined) =>
  button.matches(":disabled, [inert], [data-popup-open], [aria-haspopup][aria-expanded=true]") ||
  (!focusableWhenDisabled && button.matches("[data-disabled]"))

function LabelTooltip({
  anchor,
  popupRef,
  title,
  noText,
  active,
  closed,
  focusableWhenDisabled,
  onDismiss,
  onRename,
  onPointerLeave,
}: {
  anchor: HTMLElement
  popupRef: React.Ref<HTMLDivElement>
  title: string | undefined
  /** Only for a control without visible text. */
  noText: boolean
  /** The button is hovered or focused. */
  active: boolean
  closed: boolean
  focusableWhenDisabled: boolean | undefined
  onDismiss: () => void
  onRename: () => void
  onPointerLeave: () => void
}) {
  // Read from the page, as the element `render` gives the button can name it too.
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      if (!active) return () => {}
      const observer = new MutationObserver(onChange)
      for (const element of [anchor, ...labelsOf(anchor)]) {
        observer.observe(element, { attributes: true, characterData: true, childList: true, subtree: true })
      }
      return () => observer.disconnect()
    },
    [anchor, active]
  )
  const text = React.useSyncExternalStore(subscribe, () => tooltipText(anchor, title, noText))
  const blocked = React.useSyncExternalStore(subscribe, () => isBlocked(anchor, focusableWhenDisabled))

  const lastText = React.useRef(text)
  React.useEffect(() => {
    if (lastText.current !== text) onRename()
    lastText.current = text
  }, [text, onRename])
  // So that it doesn't come back once the button is enabled or its popup closes.
  React.useEffect(() => {
    if (active && blocked && !closed) onDismiss()
  }, [active, blocked, closed, onDismiss])

  return (
    <Tooltip
      open={active && !closed && !blocked && !!text}
      onOpenChange={(_open, details) => {
        // Escape also reaches what is behind, so one press still closes a dialog.
        details.allowPropagation()
        details.cancel()
        onDismiss()
      }}
    >
      <TooltipPopup
        ref={popupRef}
        anchor={anchor}
        // Toasts are above popovers, and would cover the tooltip of their own close button.
        layer={anchor.closest("[data-slot=toast-viewport]") ? "z-toast" : "z-popover"}
        // Fills the gap to the button, so the pointer can cross it.
        className="relative before:absolute before:-inset-1 before:-z-10"
        onPointerLeave={(event) => {
          if (!isWithin(event.relatedTarget, anchor)) onPointerLeave()
        }}
      >
        {text}
      </TooltipPopup>
    </Tooltip>
  )
}

export { LabelTooltip }
