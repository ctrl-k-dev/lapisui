/** The text of `node` and what is in it. `read` can answer for an element. */
export function textOf(node: Node, read: (element: Element) => string | null | undefined): string {
  if (node.nodeType === Node.TEXT_NODE) return node.nodeValue ?? ""
  if (node.nodeType !== Node.ELEMENT_NODE) return ""
  return read(node as Element) ?? Array.from(node.childNodes, (child) => textOf(child, read)).join("")
}

/** The text a control shows, without what only screen readers get. */
export const visibleText = (control: Element) =>
  textOf(control, (element) => (element.matches("svg, .sr-only") ? "" : undefined))
