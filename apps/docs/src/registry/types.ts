import type { ReactNode } from "react"

export const CATEGORIES = [
  "Actions",
  "Forms",
  "Layout",
  "Feedback",
  "Navigation",
  "Overlay",
  "Data display",
  "Chat",
  "AI",
] as const

export type Category = (typeof CATEGORIES)[number]

/** Extra metadata shared by every control kind. */
export interface ControlMeta {
  /** Shown in the API reference table. */
  description?: string
  /** Overrides the type column of the API reference (e.g. `ReactNode`). */
  propType?: string
}

interface ControlBase<N extends string> extends ControlMeta {
  /** Prop name, used as the key in the props object passed to `render`. */
  name: N
  /** Human readable label for the playground control. */
  label: string
}

export interface BooleanControl<N extends string = string>
  extends ControlBase<N> {
  type: "boolean"
  defaultValue: boolean
}

export interface SelectControl<
  N extends string = string,
  O extends string = string,
> extends ControlBase<N> {
  type: "select"
  options: readonly O[]
  defaultValue: O
}

export interface TextControl<N extends string = string>
  extends ControlBase<N> {
  type: "text"
  defaultValue: string
}

export interface NumberControl<N extends string = string>
  extends ControlBase<N> {
  type: "number"
  defaultValue: number
  min?: number
  max?: number
  step?: number
}

export interface RangeControl<N extends string = string>
  extends ControlBase<N> {
  type: "range"
  defaultValue: number
  min: number
  max: number
  step?: number
}

export type Control =
  | BooleanControl
  | SelectControl
  | TextControl
  | NumberControl
  | RangeControl

export type ControlValue = boolean | string | number
export type ControlValues = Record<string, ControlValue>

type ValueOf<C> = C extends { type: "boolean" }
  ? boolean
  : C extends { type: "number" | "range" }
    ? number
    : C extends { type: "select"; options: readonly (infer O)[] }
      ? O
      : string

/** Typed props object derived from a tuple of controls. */
export type PropsOf<C extends readonly Control[]> = {
  [K in C[number] as K["name"]]: ValueOf<K>
}

export interface Scenario {
  /** Stable, URL-safe id. The first scenario of every component is `default`. */
  id: string
  name: string
  description?: string
  controls: readonly Control[]
  render: (props: ControlValues) => ReactNode
  code: (props: ControlValues) => string
}

export interface KeyboardInteraction {
  key: string
  action: string
}

/** The subset of a ComponentDoc that lists, navigation and search need (see ./meta). */
export type ComponentMeta = Pick<ComponentDoc, "slug" | "name" | "description" | "category" | "tags">

export interface ComponentDoc {
  slug: string
  name: string
  /** One sentence, shown on cards and under the page title. */
  description: string
  category: Category
  tags: string[]
  /** Module specifier shown in the import snippet: always `@ctrl-k/lapis`. */
  importPath: string
  /**
   * Per-component subpath, e.g. `button` for `@ctrl-k/lapis/button`. Shown as
   * the alternative import. Never document the `components/` path segment:
   * that alias exists only for the shadcn CLI.
   */
  subpath?: string
  /** Named exports used in the import snippet. */
  imports: string[]
  /** Usage guidance shown in the Overview tab. */
  usage: string[]
  anatomy?: { name: string; description: string }[]
  scenarios: [Scenario, ...Scenario[]]
  a11y: {
    keyboard: KeyboardInteraction[]
    aria: string[]
    /** WCAG and general accessibility considerations. */
    notes: string[]
  }
}
