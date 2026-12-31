"use client"

import * as React from "react"

import { isWithin } from "@ctrl-k/lapis-react/lib/is-within"
import { getTooltipDwell } from "@ctrl-k/lapis-react/lib/tooltip-dwell"
import { visibleText } from "@ctrl-k/lapis-react/lib/visible-text"
import type { LabelTooltip } from "@ctrl-k/lapis-react/lib/label-tooltip"

// The tooltip brings floating-ui, more code than Button itself, so it loads
// when an icon-only control is first hovered or focused. If it can't load, the
// control works without it and the next hover or focus tries again.
let Tooltip: typeof LabelTooltip | undefined
let loading: Promise<void> | undefined
const loadTooltip = () =>
  (loading ??= import("@ctrl-k/lapis-react/lib/label-tooltip").then(
    (module) => {
      Tooltip = module.LabelTooltip
    },
    () => {
      loading = undefined
    }
  ))

/** What the hook reads of a control's props. */
type OwnProps = Pick<
  React.HTMLAttributes<HTMLElement>,
  | "title"
  | "children"
  | "aria-label"
  | "aria-labelledby"
  | "aria-describedby"
  | "aria-description"
  | "onPointerEnter"
  | "onPointerMove"
  | "onPointerLeave"
  | "onFocus"
  | "onBlur"
  | "onClick"
> & { render?: unknown }

const renderProps = (render: unknown) => (React.isValidElement<OwnProps>(render) ? render.props : undefined)

/** Whether `node` shows text, as far as its elements tell. */
function showsText(node: React.ReactNode): boolean {
  if (typeof node === "string" || typeof node === "number") return String(node).trim() !== ""
  if (Array.isArray(node)) return node.some(showsText)
  if (!React.isValidElement<React.ComponentProps<"span">>(node) || node.type === "svg") return false
  return !/(^|\s)sr-only(\s|$)/.test(node.props.className ?? "") && showsText(node.props.children)
}

/** The name `node` gives the control it is in, as far as its elements tell. */
function nameIn(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(nameIn).join("")
  if (!React.isValidElement<React.ComponentProps<"img">>(node)) return ""
  const { "aria-hidden": hidden, "aria-label": label, alt, children } = node.props
  if (hidden === true || hidden === "true") return ""
  return label || alt || nameIn(children)
}

/**
 * `title` as ARIA, without the browser's own tooltip. As on a real `title`, it
 * is the name if there is no other, and otherwise the description.
 */
function titleProps({ title, render, children, ...props }: OwnProps) {
  if (!title) return {}
  const inner = renderProps(render)
  const labelledBy = props["aria-labelledby"] || inner?.["aria-labelledby"]
  const name = props["aria-label"] || inner?.["aria-label"] || nameIn(children ?? inner?.children).trim()
  if (!labelledBy && name === title) return {}
  if (!labelledBy && !name) return { "aria-label": title }
  return props["aria-describedby"] || props["aria-description"] ? {} : { "aria-description": title }
}

type Tip = {
  anchor: HTMLElement
  /** What shows it. Null once the pointer or focus has left. */
  by: "hover" | "focus" | null
  /**
   * Why it isn't open: the pointer hasn't rested yet, or it was closed early. A
   * new name shows it again after a click, as "Copied" does.
   */
  closed?: "waiting" | "click" | "dismissed"
}

/**
 * Gives an icon-only control a tooltip with its name. Put the returned props on
 * the control and the returned node next to it, in a fragment.
 *
 * `iconOnly` is for a control that knows, such as Button by its size. Without it,
 * a control is icon-only while it shows no text.
 */
function useLabelTooltip<P extends object>(
  controlProps: P,
  { iconOnly, focusableWhenDisabled }: { iconOnly?: boolean; focusableWhenDisabled?: boolean } = {}
): [props: P, tooltip: React.ReactNode] {
  const props = controlProps as OwnProps
  const [tip, setTip] = React.useState<Tip | null>(null)
  const popupRef = React.useRef<HTMLDivElement>(null)
  const skipFocus = React.useRef(false)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])

  /** Opens a waiting tooltip once the pointer has rested, as Base UI does for TooltipTrigger. */
  const wait = (dwell: number) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(
      () => setTip((tip) => (tip?.closed === "waiting" ? { ...tip, closed: undefined } : tip)),
      dwell
    )
  }
  const show = (anchor: HTMLElement, by: "hover" | "focus") => {
    // Set by TooltipTrigger, whose tooltip wins.
    if (iconOnly === false || anchor.closest("[data-manual-tooltip]")) return
    if (!iconOnly && visibleText(anchor).trim()) return
    const dwell = by === "hover" ? getTooltipDwell() : 0
    setTip({ anchor, by, closed: dwell ? "waiting" : undefined })
    if (dwell) wait(dwell)
    // Renders again with what has loaded.
    if (!Tooltip) void loadTooltip().then(() => setTip((tip) => tip && { ...tip }))
  }
  const leave = (by: "hover" | "focus") => setTip((tip) => (tip?.by === by ? { ...tip, by: null } : tip))

  const ownsTitle = iconOnly ?? !showsText(props.children ?? renderProps(props.render)?.children)
  const handlers: OwnProps = {
    onPointerEnter(event) {
      props.onPointerEnter?.(event)
      if (event.pointerType !== "touch" && !(tip?.by === "focus" && !tip.closed)) show(event.currentTarget, "hover")
    },
    onPointerMove(event) {
      props.onPointerMove?.(event)
      // Less than this is a hand that isn't quite still.
      if (tip?.closed === "waiting" && event.movementX ** 2 + event.movementY ** 2 >= 2) wait(getTooltipDwell())
    },
    onPointerLeave(event) {
      props.onPointerLeave?.(event)
      // The pointer can move onto the tooltip (WCAG 1.4.13).
      if (!isWithin(event.relatedTarget, popupRef.current)) leave("hover")
    },
    onFocus(event) {
      props.onFocus?.(event)
      if (!skipFocus.current && event.currentTarget.matches(":focus-visible")) show(event.currentTarget, "focus")
      skipFocus.current = false
    },
    onBlur(event) {
      props.onBlur?.(event)
      // Still the active element when the whole window loses focus. Coming back
      // doesn't bring back a tooltip that was closed.
      skipFocus.current =
        event.currentTarget.ownerDocument.activeElement === event.currentTarget && !(tip?.by && !tip.closed)
      leave("focus")
    },
    onClick(event) {
      props.onClick?.(event)
      setTip((tip) => tip && { ...tip, closed: "click" })
    },
  }

  const tooltip = iconOnly !== false && tip && Tooltip && (
    <Tooltip
      anchor={tip.anchor}
      popupRef={popupRef}
      title={props.title}
      noText={!iconOnly}
      active={!!tip.by}
      closed={!!tip.closed}
      focusableWhenDisabled={focusableWhenDisabled}
      onDismiss={() => setTip((tip) => tip && { ...tip, closed: "dismissed" })}
      onRename={() => setTip((tip) => (tip?.closed === "click" ? { ...tip, closed: undefined } : tip))}
      onPointerLeave={() => leave("hover")}
    />
  )

  return [{ ...controlProps, ...(ownsTitle && { title: undefined, ...titleProps(props) }), ...handlers }, tooltip]
}

export { useLabelTooltip }
