/** For `relatedTarget`, which React makes the window when the pointer goes to nothing of its own. */
export const isWithin = (target: EventTarget | null, element: Element | null) =>
  !!element && !!target && "nodeType" in target && element.contains(target as Node)
