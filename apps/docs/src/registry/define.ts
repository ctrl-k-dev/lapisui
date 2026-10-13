import type { ReactNode } from "react"

import type {
  ComponentDoc,
  Control,
  ControlMeta,
  ControlValues,
  PropsOf,
  Scenario,
} from "./types"

/**
 * Defines a scenario with props typed from its controls.
 * `render` and `code` receive `{ [control.name]: value }`.
 */
export function defineScenario<const C extends readonly Control[]>(scenario: {
  id: string
  name: string
  description?: string
  controls: C
  render: (props: PropsOf<C>) => ReactNode
  code: (props: PropsOf<C>) => string
}): Scenario {
  return {
    ...scenario,
    render: (props: ControlValues) =>
      scenario.render(props as unknown as PropsOf<C>),
    code: (props: ControlValues) =>
      scenario.code(props as unknown as PropsOf<C>),
  }
}

export function defineComponent(doc: ComponentDoc): ComponentDoc {
  return doc
}

/** Control factories. Names and select options keep their literal types. */
export const control = {
  boolean<const N extends string>(
    name: N,
    label: string,
    defaultValue = false,
    meta: ControlMeta = {}
  ) {
    return { type: "boolean" as const, name, label, defaultValue, ...meta }
  },
  select<const N extends string, const O extends string>(
    name: N,
    label: string,
    options: readonly O[],
    defaultValue: NoInfer<O>,
    meta: ControlMeta = {}
  ) {
    return {
      type: "select" as const,
      name,
      label,
      options,
      defaultValue,
      ...meta,
    }
  },
  text<const N extends string>(
    name: N,
    label: string,
    defaultValue: string,
    meta: ControlMeta = {}
  ) {
    return { type: "text" as const, name, label, defaultValue, ...meta }
  },
  number<const N extends string>(
    name: N,
    label: string,
    defaultValue: number,
    meta: ControlMeta & { min?: number; max?: number; step?: number } = {}
  ) {
    return { type: "number" as const, name, label, defaultValue, ...meta }
  },
  range<const N extends string>(
    name: N,
    label: string,
    defaultValue: number,
    meta: ControlMeta & { min: number; max: number; step?: number }
  ) {
    return { type: "range" as const, name, label, defaultValue, ...meta }
  },
}

/* ------------------------------------------------------------------ */
/* JSX code generation                                                 */
/* ------------------------------------------------------------------ */

/** A raw JS expression prop, rendered as `name={source}`. */
export interface Expr {
  __expr: string
}

export function expr(source: string): Expr {
  return { __expr: source }
}

export type PropValue = string | number | boolean | Expr | null | undefined

/** Returns `undefined` when `value` equals the component default, so it is omitted. */
export function nd<T>(value: T, defaultValue: T): T | undefined {
  return value === defaultValue ? undefined : value
}

function formatProp(name: string, value: PropValue): string | null {
  if (value === undefined || value === null || value === false) return null
  if (value === true) return name
  if (typeof value === "string") return `${name}=${JSON.stringify(value)}`
  if (typeof value === "number") return `${name}={${value}}`
  return `${name}={${value.__expr}}`
}

export function indent(source: string, depth = 1): string {
  const pad = "  ".repeat(depth)
  return source
    .split("\n")
    .map((line) => (line.length ? pad + line : line))
    .join("\n")
}

/**
 * Formats a JSX element.
 * `children` can be a string (text or nested JSX) or an array of children.
 */
export function jsx(
  tag: string,
  props: Record<string, PropValue> = {},
  children?: string | (string | null | undefined | false)[]
): string {
  const attrs = Object.entries(props)
    .map(([name, value]) => formatProp(name, value))
    .filter((attr): attr is string => attr !== null)

  const inlineAttrs = attrs.length ? " " + attrs.join(" ") : ""
  const multiline = inlineAttrs.length > 60 || attrs.some((a) => a.includes("\n"))
  const open = multiline
    ? `<${tag}\n${attrs.map((a) => indent(a)).join("\n")}\n`
    : `<${tag}${inlineAttrs}`

  const kids = (Array.isArray(children) ? children : [children]).filter(
    (child): child is string => typeof child === "string" && child.length > 0
  )

  if (kids.length === 0) {
    return `${open}${multiline ? "" : " "}/>`
  }

  const close = `</${tag}>`
  const single = kids.length === 1 ? kids[0] : null
  if (single !== null && !single.includes("\n") && single.length < 50 && !multiline) {
    return `${open}>${single}${close}`
  }

  return `${open}>\n${kids.map((child) => indent(child)).join("\n")}\n${close}`
}
