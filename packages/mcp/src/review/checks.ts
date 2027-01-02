/**
 * Lapis checks that lint rules don't express: composition (titles, groups,
 * lists), accessible names, imports and class strings. They parse the TSX with
 * oxc-parser and walk the ESTree-compatible AST. Every finding names a rule
 * from `data/index.json`.
 */
import { parseSync } from "oxc-parser"

import type { Severity } from "../data.ts"

export interface RawFinding {
  ruleId: string
  severity?: Severity
  /** Character offset in the source. */
  offset: number
  message: string
  suggestion: string
}

// oxc's AST is ESTree-shaped; a loose node type keeps the walker small.
interface Node {
  type: string
  start: number
  end: number
  [key: string]: unknown
}

const isNode = (value: unknown): value is Node =>
  typeof value === "object" && value !== null && typeof (value as Node).type === "string"

const LAPIS_SOURCE = /^@ctrl-k\/lapis(-react)?(\/|$)/
const INTERNAL_SOURCE = /^@ctrl-k\/lapis-react(\/|$)|^@ctrl-k\/lapis\/components\//
const VENDORED_SOURCE = /^@\/components\/ui\//

const OVERLAY_TITLES: Record<string, string> = {
  DialogContent: "DialogTitle",
  SheetContent: "SheetTitle",
  DrawerContent: "DrawerTitle",
  AlertDialogContent: "AlertDialogTitle",
}

const ICON_BUTTONS = new Set(["Button", "InputGroupButton", "ToggleGroupItem", "Toggle"])
const ICON_HOSTS = new Set([
  "Button",
  "InputGroupButton",
  "DropdownMenuItem",
  "ContextMenuItem",
  "MenubarItem",
  "SelectItem",
  "CommandItem",
  "Alert",
  "SidebarMenuButton",
  "Badge",
  "InputGroupAddon",
  "TabsTrigger",
  "ToggleGroupItem",
  "Toggle",
])
const CONTROLS = new Set([
  "Input",
  "Textarea",
  "SelectTrigger",
  "NativeSelect",
  "InputGroupInput",
  "InputGroupTextarea",
  "Checkbox",
  "Switch",
  "RadioGroupItem",
  "ComboboxInput",
  "ComboboxChipsInput",
])
const LABELS = new Set(["Label", "FieldLabel", "label"])
/** Which literal prop takes a control out of the tab order. aria-hidden alone doesn't. */
interface TabOrderProps {
  disabled?: boolean
  tabIndex?: boolean
}
const EITHER: TabOrderProps = { disabled: true, tabIndex: true }
const TAB_ORDER_PROPS: Record<string, TabOrderProps> = {
  // A disabled radio can still be the tab stop of an enabled group.
  RadioGroupItem: { tabIndex: true },
  // tabIndex lands on the group, not on its radios.
  RadioGroup: { disabled: true },
  // tabIndex lands on the root, not on the thumb's input.
  Slider: { disabled: true },
}
/** Components that render a button; rendering one as a link gives it role="button". */
const LINK_UNSAFE_BUTTONS = new Set(["Button", "InputGroupButton"])
const LINK_ELEMENTS = /^(a|(Nav|Next|Router)?Link)$/
/** Named by a child label part or an aria attribute; a wrapping label or htmlFor doesn't reach them. */
const VALUE_LABELS: Record<string, string> = { Progress: "ProgressLabel", Meter: "MeterLabel" }
const COLLAPSIBLE_TRIGGERS = new Set(["CollapsibleTrigger"])
const OVERLAY_CONTENT = new Set([
  "DialogContent",
  "SheetContent",
  "DrawerContent",
  "AlertDialogContent",
  "PopoverContent",
  "DropdownMenuContent",
  "TooltipContent",
  "HoverCardContent",
  "SelectContent",
  "ContextMenuContent",
  "MenubarContent",
  "CommandDialog",
])
/** Items and the groups they belong in; a radio group counts as a group. */
const GROUPS: Record<string, { groups: string[]; containers: string[] }> = {
  SelectItem: { groups: ["SelectGroup"], containers: ["SelectContent"] },
  SelectLabel: { groups: ["SelectGroup"], containers: ["SelectContent"] },
  DropdownMenuItem: {
    groups: ["DropdownMenuGroup", "DropdownMenuRadioGroup"],
    containers: ["DropdownMenuContent", "DropdownMenuSubContent"],
  },
  DropdownMenuLabel: {
    groups: ["DropdownMenuGroup", "DropdownMenuRadioGroup"],
    containers: ["DropdownMenuContent", "DropdownMenuSubContent"],
  },
  ContextMenuItem: {
    groups: ["ContextMenuGroup", "ContextMenuRadioGroup"],
    containers: ["ContextMenuContent", "ContextMenuSubContent"],
  },
  MenubarItem: { groups: ["MenubarGroup", "MenubarRadioGroup"], containers: ["MenubarContent", "MenubarSubContent"] },
  CommandItem: { groups: ["CommandGroup"], containers: ["CommandList", "Command", "CommandDialog"] },
}
const CLASS_HELPERS = /^(cn|cx|clsx|cva|tv|twMerge|twJoin|classNames)$/

/** Common names agents reach for that Lapis spells differently. */
const ALIASES: Record<string, string> = {
  Modal: "Dialog",
  ModalContent: "DialogContent",
  Popup: "Popover",
  Dropdown: "DropdownMenu",
  Loader: "Spinner",
  Divider: "Separator",
  Tag: "Badge",
  Chip: "Badge",
  TextField: "Input",
  TextArea: "Textarea",
  Notification: "toast",
  Snackbar: "toast",
  SidePanel: "Sheet",
}

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose"
const COLOR_PREFIX =
  "bg|text|border(?:-[trblxyse])?|ring|ring-offset|outline|fill|stroke|from|via|to|divide|decoration|placeholder|caret|accent|shadow|inset-shadow"
const RAW_COLOR = new RegExp(
  `^(?:${COLOR_PREFIX})-(?:(?:${PALETTE})-(?:50|[1-9]00|950)|white|black)(?:\\/[\\w.\\[\\]]+)?$|^(?:${COLOR_PREFIX})-\\[(?:#|rgba?\\(|hsla?\\(|oklch\\(|color\\()`
)
const DARK_COLOR = new RegExp(`(^|\\s)dark:(?:[\\w-]+:)*(${COLOR_PREFIX})-`)
const SPACE = /(^|\s)!?-?space-[xy]-/

const isIconName = (name: string) => name.endsWith("Icon") || name === "Spinner"

function levenshtein(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]!
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]!
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return row[b.length]!
}

function closest(name: string, candidates: readonly string[]): string | undefined {
  if (ALIASES[name]) return ALIASES[name]
  let best: string | undefined
  let bestDistance = Infinity
  for (const candidate of candidates) {
    const distance = levenshtein(name.toLowerCase(), candidate.toLowerCase())
    if (distance < bestDistance) {
      best = candidate
      bestDistance = distance
    }
  }
  return bestDistance <= Math.max(2, Math.floor(name.length / 3)) ? best : undefined
}

export interface CheckContext {
  /** Every runtime export of `@ctrl-k/lapis`. */
  exports: readonly string[]
  subpathExports?: Readonly<Record<string, readonly string[]>>
  /** Type-only exports (props, APIs). */
  typeExports?: readonly string[]
}

export interface ParseResult {
  findings: RawFinding[]
  /** What was parsed (and should be linted), with position mapping. */
  prepared?: PreparedSource
  /** No top-level export: a snippet rather than a module. */
  snippet?: boolean
  /** Set when the code could not be parsed (no TSX checks ran). */
  parseError?: string
}

/**
 * Source as parsed and linted. Docs-style snippets are often bare JSX with
 * several roots, or statements followed by JSX; they are wrapped (after any
 * leading imports) so they parse, and positions are mapped back.
 */
export interface PreparedSource {
  code: string
  /** True when the code was wrapped. */
  wrapped: boolean
  /** Maps an offset in `code` back to the original source. */
  offset(at: number): number
  /** Maps a 1-based line in `code` back to the original source. */
  line(at: number): number
}

const LEADING_IMPORTS = /^(?:\s*(?:\/\/[^\n]*|import\s[\s\S]*?\sfrom\s*["'][^"']+["'];?|import\s*["'][^"']+["'];?)[ \t]*(?:\n|$))*/

const WRAPPERS: [string, string][] = [
  ["<>\n", "\n</>"],
  ["export function LapisSnippet() {\n", "\n}"],
  ["export function LapisSnippet() {\nreturn <>\n", "\n</>\n}"],
]

const langOf = (filename: string) => (/\.(m|c)?jsx?$/.test(filename) ? "jsx" : "tsx")

function wrap(code: string, [open, close]: [string, string]): PreparedSource {
  const head = LEADING_IMPORTS.exec(code)?.[0] ?? ""
  const insertAt = head.length
  const insertLine = head.split("\n").length // 1-based line the wrapper starts on
  const openLines = open.split("\n").length - 1
  return {
    code: `${head}${open}${code.slice(insertAt)}${close}`,
    wrapped: true,
    offset: (at) => (at < insertAt ? at : Math.max(insertAt, at - open.length)),
    line: (at) => (at < insertLine ? at : Math.max(insertLine, at - openLines)),
  }
}

/** Parses `code` as is, or with the first wrapper that makes it parse. */
function parse(filename: string, code: string): { program: Node; prepared: PreparedSource } | { error: string } {
  const lang = langOf(filename)
  const first = parseSync(filename, code, { lang, sourceType: "module" })
  const asIs: PreparedSource = { code, wrapped: false, offset: (at) => at, line: (at) => at }
  if (first.errors.length === 0) return { program: first.program as unknown as Node, prepared: asIs }
  for (const wrapper of WRAPPERS) {
    const prepared = wrap(code, wrapper)
    const result = parseSync(filename, prepared.code, { lang, sourceType: "module" })
    if (result.errors.length === 0) return { program: result.program as unknown as Node, prepared }
  }
  return { error: first.errors[0]!.message }
}

export function runChecks(filename: string, code: string, context: CheckContext): ParseResult {
  const parsed = parse(filename, code)
  if ("error" in parsed) return { findings: [], parseError: parsed.error }
  const { program, prepared } = parsed
  const exportSet = new Set(context.exports)
  const typeSet = new Set(context.typeExports ?? [])
  const findings: RawFinding[] = []
  const report = (node: Node | number, finding: Omit<RawFinding, "offset">) => {
    findings.push({ ...finding, offset: prepared.offset(typeof node === "number" ? node : node.start) })
  }

  /* Imports ------------------------------------------------------------ */

  /** Local name -> Lapis export name, for names imported from a Lapis package. */
  const lapisLocals = new Map<string, string>()
  const declared = new Set<string>()
  const iconLocals = new Set<string>()
  let hasImports = false

  for (const statement of program.body as Node[]) {
    if (statement.type !== "ImportDeclaration") continue
    hasImports = true
    const source = (statement.source as { value: string }).value
    const specifiers = statement.specifiers as Node[]
    for (const spec of specifiers) declared.add((spec.local as { name: string }).name)
    if (source === "lucide-react" || /icons/.test(source)) {
      for (const spec of specifiers) iconLocals.add((spec.local as { name: string }).name)
    }
    if (INTERNAL_SOURCE.test(source)) {
      const names = specifiers
        .filter((spec) => spec.type === "ImportSpecifier")
        .map((spec) => (spec.imported as { name: string }).name)
      report(statement, {
        ruleId: "imports/use-lapis-package",
        message: `"${source}" is an internal path. Apps import from @ctrl-k/lapis.`,
        suggestion: `import { ${names.join(", ") || "…"} } from "@ctrl-k/lapis"`,
      })
    } else if (VENDORED_SOURCE.test(source)) {
      report(statement, {
        ruleId: "imports/no-vendored-ui",
        message: `"${source}" is a local copy of a component. Use the Lapis package so tokens and fixes stay in sync.`,
        suggestion: `import { … } from "@ctrl-k/lapis"`,
      })
    }
    if (LAPIS_SOURCE.test(source) || VENDORED_SOURCE.test(source)) {
      const typeOnly = statement.importKind === "type"
      const subpath = context.subpathExports && source.startsWith("@ctrl-k/lapis/") && !INTERNAL_SOURCE.test(source)
      const subpathExports = subpath ? context.subpathExports?.[source] ?? [] : undefined
      const candidates = subpathExports ?? context.exports
      for (const spec of specifiers) {
        if (spec.type !== "ImportSpecifier") continue
        const name = spec.imported as { name?: string; value?: string }
        const imported = name.name ?? name.value ?? ""
        lapisLocals.set((spec.local as { name: string }).name, imported)
        const known = (subpathExports?.includes(imported) ?? exportSet.has(imported)) || typeSet.has(imported)
        if (LAPIS_SOURCE.test(source) && !known && !typeOnly && spec.importKind !== "type") {
          const guess = closest(imported, candidates)
          report(spec, {
            ruleId: "imports/unknown-export",
            message: `${subpathExports ? source : "@ctrl-k/lapis"} has no export named "${imported}".`,
            suggestion: guess
              ? `Did you mean ${guess}? Check get_component / search for the right part.`
              : "Use search or list_components to find the Lapis component for this job.",
          })
        }
      }
    }
  }

  // Top-level declarations, so locally defined components aren't flagged as unknown.
  const collectDeclared = (node: Node) => {
    if (node.type === "FunctionDeclaration" || node.type === "ClassDeclaration") {
      const id = node.id as { name?: string } | null
      if (id?.name) declared.add(id.name)
    }
    if (node.type === "VariableDeclarator") {
      const id = node.id as Node
      if (id.type === "Identifier") declared.add(id.name as string)
      if (id.type === "ObjectPattern")
        for (const property of id.properties as Node[]) {
          const value = property.value as Node | undefined
          if (value?.type === "Identifier") declared.add(value.name as string)
        }
    }
  }

  /* Walk ----------------------------------------------------------------- */

  const elementName = (el: Node): string | undefined => {
    const name = (el.openingElement as Node).name as Node
    if (name.type === "JSXIdentifier") return name.name as string
    return undefined
  }
  /** Lapis component name of an element, resolving import aliases. */
  const canonical = (el: Node): string | undefined => {
    const name = elementName(el)
    if (!name) return undefined
    return lapisLocals.get(name) ?? name
  }
  const attributes = (el: Node) => {
    const map = new Map<string, Node>()
    let spread = false
    for (const attr of (el.openingElement as Node).attributes as Node[]) {
      if (attr.type === "JSXSpreadAttribute") spread = true
      else if ((attr.name as Node).type === "JSXIdentifier") map.set((attr.name as Node).name as string, attr)
    }
    return { map, spread }
  }
  const literal = (attr: Node | undefined): string | undefined => {
    const value = attr?.value as Node | null | undefined
    if (!value) return attr ? "" : undefined
    if (value.type === "Literal" && typeof value.value === "string") return value.value
    if (value.type === "JSXExpressionContainer") {
      const expression = value.expression as Node
      if (expression.type === "Literal" && typeof expression.value === "string") return expression.value
      if (expression.type === "TemplateLiteral" && (expression.expressions as Node[]).length === 0)
        return ((expression.quasis as Node[])[0]!.value as { cooked: string }).cooked
    }
    return undefined
  }
  /** An `aria-label` or `aria-labelledby` that can name something: an empty string does not. */
  const hasAriaName = (attrs: Map<string, Node>) =>
    ["aria-label", "aria-labelledby"].some((key) => attrs.has(key) && literal(attrs.get(key))?.trim() !== "")
  /** A literal `true`, bare or in braces. */
  const isTrue = (attr: Node | undefined) => {
    if (!attr) return false
    const value = attr.value as Node | null | undefined
    if (!value) return true
    const expression = value.type === "JSXExpressionContainer" ? (value.expression as Node) : value
    return expression.type === "Literal" && expression.value === true
  }
  const isMinusOne = (attr: Node | undefined) => {
    if (literal(attr) === "-1") return true
    const value = attr?.value as Node | null | undefined
    const expression = value?.type === "JSXExpressionContainer" ? (value.expression as Node) : undefined
    return expression?.type === "UnaryExpression" && expression.operator === "-" && (expression.argument as Node & { value?: unknown }).value === 1
  }
  /** A FieldSet around an element certainly disables it. What is in a legend may be spared, so that doesn't count. */
  const inDisabledFieldSet = (ancestors: Node[]) =>
    ancestors
      .slice(ancestors.findLastIndex((node) => /^(FieldLegend|legend)$/.test(canonical(node) ?? "")) + 1)
      .some((node) => canonical(node) === "FieldSet" && isTrue(attributes(node).map.get("disabled")))
  /** The nearest RadioGroup around an element is certainly disabled. */
  const inDisabledRadioGroup = (ancestors: Node[]) => {
    const index = ancestors.findLastIndex((node) => canonical(node) === "RadioGroup")
    return index >= 0 && (isTrue(attributes(ancestors[index]!).map.get("disabled")) || inDisabledFieldSet(ancestors.slice(0, index)))
  }
  /**
   * Whether an element needs no name because it is certainly hidden: a literal
   * aria-hidden on it or around it and, if it can take focus (`tabOrder`), out
   * of the tab order too. `why` explains a hidden element that still needs one.
   */
  const hiddenState = (el: Node, ancestors: Node[], tabOrder?: TabOrderProps) => {
    // Overlays render in a portal, outside whatever is around them here.
    const overlay = ancestors.findLastIndex((node) => OVERLAY_CONTENT.has(canonical(node) ?? ""))
    const around = ancestors.slice(Math.max(0, overlay))
    const hidden = [el, ...around].some((node) => {
      const attr = attributes(node).map.get("aria-hidden")
      return isTrue(attr) || literal(attr) === "true"
    })
    if (!hidden) return { exempt: false, why: "" }
    const { map } = attributes(el)
    const exempt =
      !tabOrder ||
      (!!tabOrder.disabled &&
        (isTrue(map.get("disabled")) || inDisabledFieldSet(around)) &&
        !map.has("focusableWhenDisabled")) ||
      (!!tabOrder.tabIndex && isMinusOne(map.get("tabIndex"))) ||
      // A disabled group takes its radios out with it.
      (canonical(el) === "RadioGroupItem" && !map.has("tabIndex") && inDisabledRadioGroup(around))
    return { exempt, why: exempt ? "" : " aria-hidden doesn't take it out of the tab order." }
  }
  const meaningfulChildren = (el: Node) =>
    (el.children as Node[]).filter(
      (child) =>
        !(child.type === "JSXText" && !(child.value as string).trim()) &&
        !(child.type === "JSXExpressionContainer" && (child.expression as Node).type === "JSXEmptyExpression")
    )

  const elements: { el: Node; ancestors: Node[] }[] = []
  const classStrings: { node: Node; value: string; owner?: Node }[] = []
  const seenStrings = new Set<number>()
  const labelTargets = new Set<string>()
  let dynamicLabelTarget = false

  const collectStrings = (node: unknown, owner?: Node) => {
    if (!isNode(node)) {
      if (Array.isArray(node)) for (const item of node) collectStrings(item, owner)
      return
    }
    if (node.type === "Literal" && typeof node.value === "string") {
      if (!seenStrings.has(node.start)) {
        seenStrings.add(node.start)
        classStrings.push({ node, value: node.value, owner })
      }
      return
    }
    if (node.type === "TemplateElement") {
      if (!seenStrings.has(node.start)) {
        seenStrings.add(node.start)
        classStrings.push({ node, value: (node.value as { raw: string }).raw, owner })
      }
      return
    }
    // Keys of object literals (cva variants) are not classes; their values are.
    if (node.type === "Property") return collectStrings(node.value, owner)
    for (const key of Object.keys(node)) {
      if (key === "type" || key === "start" || key === "end") continue
      collectStrings(node[key], owner)
    }
  }

  const walk = (node: unknown, ancestors: Node[]) => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item, ancestors)
      return
    }
    if (!isNode(node)) return
    collectDeclared(node)
    let next = ancestors
    if (node.type === "JSXElement") {
      elements.push({ el: node, ancestors })
      next = [...ancestors, node]
      const name = canonical(node)
      const { map } = attributes(node)
      if (name && LABELS.has(name)) {
        const target = map.get("htmlFor") ?? map.get("for")
        const value = literal(target)
        if (value) labelTargets.add(value)
        else if (target) dynamicLabelTarget = true
      }
      const className = map.get("className") ?? map.get("class")
      if (className?.value) collectStrings(className.value, node)
    }
    if (node.type === "CallExpression") {
      const callee = node.callee as Node
      if (callee.type === "Identifier" && CLASS_HELPERS.test(callee.name as string)) collectStrings(node.arguments)
    }
    for (const key of Object.keys(node)) {
      if (key === "type" || key === "start" || key === "end") continue
      const value = node[key]
      if (typeof value === "object" && value !== null) walk(value, next)
    }
  }
  walk(program, [])

  /** Snippet mode: no imports, so capitalized names are judged against the Lapis exports. */
  const isLapis = (el: Node, name: string | undefined): name is string => {
    if (!name) return false
    const local = elementName(el)!
    if (lapisLocals.has(local)) return true
    return !hasImports && !declared.has(local) && exportSet.has(name)
  }
  const nearest = (ancestors: Node[], names: Set<string>) => {
    for (let i = ancestors.length - 1; i >= 0; i--) {
      const name = canonical(ancestors[i]!)
      if (name && names.has(name)) return name
    }
    return undefined
  }
  const descendants = (el: Node, predicate: (child: Node) => boolean): boolean => {
    let found = false
    const visit = (node: unknown) => {
      if (found) return
      if (Array.isArray(node)) return node.forEach(visit)
      if (!isNode(node)) return
      if (node !== el && node.type === "JSXElement" && predicate(node)) {
        found = true
        return
      }
      for (const key of Object.keys(node)) {
        if (key === "type" || key === "start" || key === "end") continue
        const value = node[key]
        if (typeof value === "object" && value !== null) visit(value)
      }
    }
    visit(el)
    return found
  }
  /** `{children}` or `{props.children}` only: a wrapper whose content comes from elsewhere. */
  const isPassThrough = (el: Node) => {
    const kids = meaningfulChildren(el)
    return kids.length > 0 && kids.every((kid) => kid.type === "JSXExpressionContainer" && (kid.expression as Node).type !== "JSXElement")
  }
  /** Icons that are direct children, including `{cond && <Icon />}` and ternaries. */
  const directIcons = (el: Node): Node[] => {
    const icons: Node[] = []
    const consider = (node: Node | undefined | null) => {
      if (!node) return
      if (node.type === "JSXElement") {
        const name = elementName(node)
        if (name && (isIconName(name) || iconLocals.has(name))) icons.push(node)
      } else if (node.type === "LogicalExpression") consider(node.right as Node)
      else if (node.type === "ConditionalExpression") {
        consider(node.consequent as Node)
        consider(node.alternate as Node)
      }
    }
    for (const child of el.children as Node[]) {
      if (child.type === "JSXElement") consider(child)
      if (child.type === "JSXExpressionContainer") consider(child.expression as Node)
    }
    return icons
  }

  /** A `span`/`div` around nothing but icons, which names a button no better than the icon does. */
  const isIconWrapper = (node: Node): boolean => {
    if (node.type !== "JSXElement" || !/^(span|div)$/.test(elementName(node) ?? "")) return false
    const { map, spread } = attributes(node)
    if (spread || hasAriaName(map) || map.has("title") || map.has("dangerouslySetInnerHTML")) return false
    const kids = meaningfulChildren(node)
    const icons = directIcons(node)
    return (
      kids.length > 0 &&
      kids.every((kid) => isIconWrapper(kid) || icons.some((icon) => icon.start >= kid.start && icon.end <= kid.end))
    )
  }
  /** The tag or component name of a `render={<X />}` link, if that is what `render` holds. */
  const renderedLink = (node: Node | undefined): string | undefined => {
    if (!node) return undefined
    if (node.type === "JSXExpressionContainer") return renderedLink(node.expression as Node)
    if (node.type === "LogicalExpression") return renderedLink(node.right as Node)
    if (node.type === "ConditionalExpression")
      return renderedLink(node.consequent as Node) ?? renderedLink(node.alternate as Node)
    const name = node.type === "JSXElement" ? elementName(node) : undefined
    return name && LINK_ELEMENTS.test(name) ? name : undefined
  }
  /** `[a, b]` written out: a range slider, whose thumbs Slider names "Minimum"/"Maximum". */
  const isRangeValue = (attr: Node | undefined) => {
    const value = attr?.value as Node | null | undefined
    const expression = value?.type === "JSXExpressionContainer" ? (value.expression as Node) : undefined
    return expression?.type === "ArrayExpression" && (expression.elements as unknown[]).length > 1
  }

  /** Whether a label's `htmlFor` matches this `id` attribute. */
  const isLabelled = (id: Node | undefined) => {
    const value = literal(id)
    return value ? labelTargets.has(value) : id !== undefined && dynamicLabelTarget
  }

  /* Element rules ----------------------------------------------------------- */

  for (const { el, ancestors } of elements) {
    const local = elementName(el)
    const name = canonical(el)
    const { map: attrs, spread } = attributes(el)
    const opening = el.openingElement as Node

    if (attrs.has("asChild")) {
      report(attrs.get("asChild")!, {
        ruleId: "composition/no-as-child",
        message: `\`asChild\` on <${local}> is not supported. Lapis parts take a \`render\` prop.`,
        suggestion: `<${local} render={<Button />}>…</${local}> (for a link styled as a button: <a href="…" className={buttonVariants()}>)`,
      })
    }

    if (local === "html" && attrs.has("suppressHydrationWarning")) {
      report(attrs.get("suppressHydrationWarning")!, {
        ruleId: "composition/theme-html",
        message:
          "suppressHydrationWarning on <html> hides every mismatch on it. The theme class needs no suppression when <html> is rendered by ThemeHtml.",
        suggestion: `<ThemeProvider><ThemeHtml lang="en">…</ThemeHtml></ThemeProvider>`,
      })
    }

    if (local === "hr") {
      report(opening, {
        ruleId: "composition/use-separator",
        message: "Use Separator instead of <hr>.",
        suggestion: "<Separator />",
      })
    }

    if (
      local &&
      (isIconName(local) || local === "svg") &&
      /panel-open/.test(literal(attrs.get("className")) ?? "") &&
      nearest(ancestors, COLLAPSIBLE_TRIGGERS)
    ) {
      report(opening, {
        ruleId: "composition/collapsible-indicator",
        message: `<${local}> is turned by hand from data-panel-open inside a CollapsibleTrigger.`,
        suggestion: "<CollapsibleIndicator /> (a chevron that turns while the panel is open, aria-hidden, honours reduced motion)",
      })
    }

    if (local && /^[A-Z]/.test(local) && !hasImports && !declared.has(local) && !exportSet.has(local) && !isIconName(local)) {
      const guess = closest(local, context.exports)
      report(opening, {
        ruleId: "imports/unknown-export",
        severity: "warning",
        message: `<${local}> is not a Lapis component.`,
        suggestion: guess ? `Did you mean <${guess}>?` : "Use search or list_components to find the Lapis component for this job.",
      })
    }

    if (!isLapis(el, name)) continue

    const title = OVERLAY_TITLES[name]
    if (title && !spread && !hasAriaName(attrs) && !isPassThrough(el)) {
      if (!descendants(el, (child) => canonical(child) === title)) {
        report(opening, {
          ruleId: "composition/overlay-title",
          message: `<${local}> has no <${title}>, so the ${name.replace("Content", "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()} has no accessible name.`,
          suggestion: `Add <${title}> inside a <${name.replace("Content", "Header")}> (use className="sr-only" to hide it visually).`,
        })
      }
    }

    if (name === "Button") {
      for (const prop of ["isLoading", "loading", "isPending", "pending"]) {
        if (attrs.has(prop)) {
          report(attrs.get(prop)!, {
            ruleId: "composition/no-button-loading",
            message: `Button has no \`${prop}\` prop.`,
            suggestion: `<Button disabled={pending}>{pending && <Spinner data-icon="inline-start" />}Save</Button>`,
          })
        }
      }
    }

    if (LINK_UNSAFE_BUTTONS.has(name)) {
      const render = attrs.get("render")
      const link = renderedLink(render?.value as Node | undefined)
      if (link) {
        report(render!, {
          ruleId: "accessibility/link-not-button",
          message: `<${local} render={<${link} />}> gives the link role="button".`,
          suggestion: `<${link} ${link === "a" ? "href" : "to"}="…" className={buttonVariants()}>…</${link}> (pass variant and size to buttonVariants)`,
        })
      }
    }

    if (ICON_BUTTONS.has(name)) {
      const kids = meaningfulChildren(el)
      const icons = directIcons(el)
      const wrappers = kids.filter(isIconWrapper)
      const named = spread || hasAriaName(attrs) || attrs.has("title")
      const hasText = kids.some(
        (kid) =>
          kid.type === "JSXText" ||
          (kid.type === "JSXExpressionContainer" && !icons.some((icon) => icon.start >= kid.start && icon.end <= kid.end)) ||
          (kid.type === "JSXElement" && !icons.includes(kid) && !wrappers.includes(kid))
      )
      const size = literal(attrs.get("size"))
      const { exempt, why } = hiddenState(el, ancestors, EITHER)
      if (!exempt && !named && !hasText && (icons.length > 0 || wrappers.length > 0 || size?.startsWith("icon"))) {
        report(opening, {
          ruleId: "accessibility/icon-button-label",
          message: `Icon-only <${local}> has no accessible name.${why}`,
          suggestion: `Add aria-label, e.g. <${local}${size ? ` size="${size}"` : ""} aria-label="Settings">.`,
        })
      }
      if (hasText && (name === "Button" || name === "InputGroupButton")) {
        for (const icon of icons) {
          if (!attributes(icon).map.has("data-icon")) {
            const iconName = elementName(icon)
            report(icon.openingElement as Node, {
              ruleId: "icons/data-icon",
              message: `<${iconName}> next to button text has no data-icon.`,
              suggestion: `<${iconName} data-icon="inline-start" /> (or "inline-end" after the text)`,
            })
          }
        }
      }
    }

    if (ICON_HOSTS.has(name)) {
      for (const icon of directIcons(el)) {
        const classes = literal(attributes(icon).map.get("className")) ?? ""
        const sizing = classes.split(/\s+/).filter((cls) => /^(size|w|h)-\d|^-?m[trblxyse]?-\d/.test(cls))
        if (sizing.length) {
          report(icon.openingElement as Node, {
            ruleId: "icons/no-icon-size",
            message: `<${elementName(icon)}> inside <${local}> sets ${sizing.join(" ")}; ${local} sizes and spaces its icons.`,
            suggestion: name === "Button" ? `<${elementName(icon)} data-icon="inline-start" />` : `<${elementName(icon)} />`,
          })
        }
      }
    }

    if (CONTROLS.has(name) && !spread && !hasAriaName(attrs) && literal(attrs.get("type")) !== "hidden") {
      const id = attrs.get("id")
      const wrapped = nearest(ancestors, LABELS) !== undefined
      let linked = isLabelled(id)
      // `<Combobox id>` hands its id to the input.
      if (!linked && name === "ComboboxInput") {
        const root = [...ancestors].reverse().find((a) => canonical(a) === "Combobox")
        const rootId = root && attributes(root).map.get("id")
        linked = isLabelled(rootId)
      }
      const { exempt, why } = hiddenState(el, ancestors, TAB_ORDER_PROPS[name] ?? EITHER)
      if (!exempt && !wrapped && !linked) {
        const field = [...ancestors].reverse().find((a) => canonical(a) === "Field")
        const fieldHasLabel = field && descendants(field, (child) => LABELS.has(canonical(child) ?? ""))
        report(opening, {
          ruleId: "forms/control-label",
          severity: fieldHasLabel ? "warning" : "error",
          message:
            (fieldHasLabel
              ? `<${local}> sits in a Field with a label, but the label isn't linked to it (Field is a layout wrapper).`
              : `<${local}> has no label: no FieldLabel/Label linked by htmlFor, no wrapping label, no aria-label.`) + why,
          suggestion: `<FieldLabel htmlFor="email">Email</FieldLabel>\n<${local} id="email" />  (or aria-label="…" when there is no visible label)`,
        })
      }
    }

    if (!spread && !hasAriaName(attrs)) {
      let missing: string | undefined
      const labelPart = VALUE_LABELS[name]
      if (labelPart) {
        // Expressions and components of the app's own may render the label.
        const mayLabel =
          meaningfulChildren(el).some((child) => child.type === "JSXExpressionContainer") ||
          descendants(el, (child) => {
            const local = elementName(child)
            return canonical(child) === labelPart || !local || (/^[A-Z]/.test(local) && !isLapis(child, canonical(child)))
          })
        if (!mayLabel && !attrs.has("title")) missing = `<${labelPart}>…</${labelPart}> inside, or aria-label="…"`
      } else if (name === "RadioGroup") {
        const inLegend = [el, ...ancestors].some(
          (a) =>
            /^(FieldSet|fieldset|RadioGroup)$/.test(canonical(a) ?? "") &&
            descendants(a, (child) => /^(FieldLegend|legend)$/.test(canonical(child) ?? ""))
        )
        if (!inLegend) missing = `aria-labelledby={labelId} or aria-label="…", or a FieldSet with a FieldLegend around it`
      } else if (name === "Slider") {
        const named =
          attrs.has("getAriaLabel") ||
          isRangeValue(attrs.get("value")) ||
          isRangeValue(attrs.get("defaultValue")) ||
          nearest(ancestors, LABELS) !== undefined ||
          isLabelled(attrs.get("id"))
        if (!named) missing = `<FieldLabel htmlFor="volume"> with id="volume", or aria-label="Volume"`
      }
      // Progress and Meter can't take focus, so hidden is enough for them.
      const { exempt, why } = hiddenState(el, ancestors, labelPart ? undefined : TAB_ORDER_PROPS[name])
      if (missing && !exempt) {
        report(opening, {
          ruleId: "accessibility/widget-name",
          message: `<${local}> has no accessible name.${why}`,
          suggestion: missing,
        })
      }
    }

    if ((name === "Input" || name === "Textarea") && nearest(ancestors, new Set(["InputGroup"]))) {
      report(opening, {
        ruleId: "forms/input-group-controls",
        message: `Raw <${local}> inside InputGroup.`,
        suggestion: `<InputGroup${name}>`,
      })
    }

    if (name === "TabsTrigger") {
      const parent = nearest(ancestors, new Set(["TabsList", "Tabs"]))
      if (parent === "Tabs") {
        report(opening, {
          ruleId: "composition/tabs-trigger-in-list",
          message: "TabsTrigger is rendered directly in Tabs.",
          suggestion: "Wrap the triggers in <TabsList>.",
        })
      }
    }

    const grouping = GROUPS[name]
    if (grouping) {
      const parent = nearest(ancestors, new Set([...grouping.groups, ...grouping.containers]))
      const group = grouping.groups[0]!
      if (parent && !grouping.groups.includes(parent)) {
        report(opening, {
          ruleId: "composition/items-in-group",
          message: `<${local}> is directly inside <${parent}>, not a <${group}>.`,
          suggestion: `<${parent}>\n  <${group}>\n    <${local} …/>\n  </${group}>\n</${parent}>`,
        })
      }
    }

    if (name === "Avatar" && !spread && !isPassThrough(el) && !descendants(el, (child) => canonical(child) === "AvatarFallback")) {
      report(opening, {
        ruleId: "composition/avatar-fallback",
        message: "Avatar has no AvatarFallback.",
        suggestion: "<AvatarFallback>JD</AvatarFallback> after the AvatarImage.",
      })
    }
  }

  /* Class strings -------------------------------------------------------- */

  for (const { node, value, owner } of classStrings) {
    const classes = value.split(/\s+/).filter(Boolean)
    if (SPACE.test(value)) {
      const found = classes.filter((cls) => SPACE.test(cls))
      report(node, {
        ruleId: "styling/no-space-utilities",
        message: `${found.join(" ")}: space utilities break with conditional children and RTL.`,
        suggestion: found.some((cls) => cls.includes("space-x")) ? "flex gap-2 (same step)" : "flex flex-col gap-4 (same step)",
      })
    }
    for (const cls of classes) {
      const utility = cls.replace(/^.*:/, "").replace(/^!/, "")
      if (RAW_COLOR.test(utility)) {
        report(node, {
          ruleId: "styling/no-raw-colors",
          message: `"${cls}" uses the raw palette.`,
          suggestion: suggestToken(utility),
        })
      }
    }
    if (DARK_COLOR.test(value)) {
      const found = classes.filter((cls) => DARK_COLOR.test(cls))
      report(node, {
        ruleId: "styling/no-dark-colors",
        message: `${found.join(" ")}: semantic tokens already switch in dark mode.`,
        suggestion: "Drop the dark: override and use a semantic token (bg-background, text-muted-foreground, border-border…).",
      })
    }
    if (classes.includes("overflow-hidden") && classes.includes("text-ellipsis") && classes.includes("whitespace-nowrap")) {
      report(node, {
        ruleId: "styling/truncate-shorthand",
        message: "overflow-hidden text-ellipsis whitespace-nowrap is `truncate`.",
        suggestion: "truncate",
      })
    }
    const widths = new Map(classes.filter((cls) => cls.startsWith("w-")).map((cls) => [cls.slice(2), cls]))
    const pair = classes.find((cls) => cls.startsWith("h-") && widths.has(cls.slice(2)) && cls !== "h-full" && cls !== "h-auto")
    if (pair) {
      report(node, {
        ruleId: "styling/size-shorthand",
        message: `w-${pair.slice(2)} ${pair} can be size-${pair.slice(2)}.`,
        suggestion: `size-${pair.slice(2)}`,
      })
    }
    if (owner) {
      const ownerName = canonical(owner)
      if (ownerName && OVERLAY_CONTENT.has(ownerName) && isLapis(owner, ownerName)) {
        const z = classes.filter((cls) => cls.replace(/^.*:/, "").startsWith("z-"))
        if (z.length) {
          report(node, {
            ruleId: "styling/no-overlay-z-index",
            message: `${z.join(" ")} on <${ownerName}>: overlays manage their own layer.`,
            suggestion: "Remove the z-index class.",
          })
        }
      }
    }
  }

  const snippet = prepared.wrapped || !(program.body as Node[]).some((statement) => statement.type.startsWith("Export"))
  return { findings, prepared, snippet }
}

const TOKEN_HINTS: [RegExp, string][] = [
  [/^text-(gray|slate|zinc|neutral|stone)-[4-6]00/, "text-muted-foreground"],
  [/^text-(gray|slate|zinc|neutral|stone)-[7-9]\d\d|^text-black/, "text-foreground"],
  [/^text-white/, "text-primary-foreground (on bg-primary) or text-background"],
  [/^bg-white|^bg-(gray|slate|zinc|neutral|stone)-50$/, "bg-background or bg-card"],
  [/^bg-(gray|slate|zinc|neutral|stone)-[1-2]00/, "bg-muted"],
  [/^bg-(gray|slate|zinc|neutral|stone)-(8|9)\d\d|^bg-black/, "bg-foreground / bg-primary"],
  [/^border-(gray|slate|zinc|neutral|stone)/, "border-border"],
  [/^(text|bg|border)-(red|rose)-/, "text-destructive / bg-destructive/10 / border-destructive"],
  [/^(text|bg|border)-(green|emerald|lime|teal)-/, 'text-success / bg-success/8, or <Badge variant="success">'],
  [
    /^(text|bg|border)-(amber|yellow)-/,
    'text-warning / bg-warning/8, or <Badge variant="warning">; for categories, a tone (data-tone="1".."5")',
  ],
  [/^(text|bg|border|ring)-(blue|indigo|sky)-/, "text-primary / bg-primary / ring-ring"],
  [/^(text|bg)-(violet|purple)-/, "text-ai / bg-ai-muted (for AI content)"],
  [
    /^(text|bg|border|ring)-(pink|fuchsia|cyan|orange|amber|yellow)-/,
    'a categorical tone for categories (data-tone="1".."5" or the tone prop, then bg-tone / border-tone / text-tone)',
  ],
]

function suggestToken(utility: string): string {
  const hint = TOKEN_HINTS.find(([pattern]) => pattern.test(utility))?.[1]
  return hint ? `Use ${hint}.` : "Use a semantic token (get_tokens lists them) or a component variant."
}
