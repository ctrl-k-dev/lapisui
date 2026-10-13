/**
 * CodeMirror 6 editor themed with Lapis tokens. Lazy: import it through
 * `./lazy-editor`, never directly from a page.
 *
 * Accessibility: the content is a labelled `role="textbox"`. Tab moves focus
 * by default (no keyboard trap); a switch turns on "Tab indents", and the
 * change is announced. With Tab indenting, Escape then Tab leaves the editor.
 * The cursor stops blinking under `prefers-reduced-motion`.
 */
import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete"
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands"
import { javascript } from "@codemirror/lang-javascript"
import { HighlightStyle, bracketMatching, indentOnInput, syntaxHighlighting } from "@codemirror/language"
import { Annotation, Compartment, EditorState } from "@codemirror/state"
import {
  EditorView,
  drawSelection,
  gutters,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view"
import { tags as t } from "@lezer/highlight"
import { useEffect, useEffectEvent, useId, useRef, useState } from "react"

import { Label } from "@ctrl-k/lapis-react/components/label"
import { Switch } from "@ctrl-k/lapis-react/components/switch"
import { cn } from "@ctrl-k/lapis-react/lib/utils"
import { useLocalStorage } from "@/hooks/use-local-storage"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

const TAB_STORAGE_KEY = "lapis-editor-tab-indents"
/** Marks programmatic updates so they don't count as user edits. */
const External = Annotation.define<boolean>()

const v = (name: string) => `var(--shiki-${name})`

/** Same roles and colors as the shiki theme (src/lib/highlighter.ts + styles/code.css). */
const lapisHighlight = HighlightStyle.define([
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: v("comment") },
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword, t.definitionKeyword, t.modifier, t.tagName], color: v("keyword") },
  { tag: [t.string, t.special(t.string), t.regexp], color: v("string") },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.typeName, t.className, t.namespace], color: v("function") },
  { tag: [t.propertyName, t.attributeName, t.definition(t.propertyName)], color: v("property") },
  { tag: [t.number, t.bool, t.null, t.atom, t.constant(t.variableName), t.self], color: v("constant") },
  { tag: [t.punctuation, t.operator, t.bracket, t.angleBracket, t.separator], color: v("punctuation") },
  { tag: [t.variableName, t.definition(t.variableName)], color: v("foreground") },
])

const lapisTheme = EditorView.theme({
  "&": {
    color: "var(--foreground)",
    backgroundColor: "transparent",
    height: "100%",
  },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    fontFamily: "var(--font-mono)",
    lineHeight: "1.625",
  },
  ".cm-content": {
    padding: "1rem 0",
    caretColor: "var(--foreground)",
  },
  ".cm-line": { padding: "0 1rem 0 0.5rem" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--foreground)", borderLeftWidth: "2px" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
    { backgroundColor: "color-mix(in oklab, var(--primary) 25%, transparent)" },
  ".cm-activeLine": { backgroundColor: "color-mix(in oklab, var(--muted) 70%, transparent)" },
  ".cm-gutters": {
    backgroundColor: "transparent",
    color: "var(--muted-foreground)",
    border: "none",
    paddingLeft: "0.5rem",
  },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--foreground)" },
  ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": {
    backgroundColor: "color-mix(in oklab, var(--primary) 18%, transparent)",
    outline: "1px solid color-mix(in oklab, var(--primary) 45%, transparent)",
  },
})

export interface CodeEditorProps {
  value: string
  onChange: (value: string) => void
  /** Accessible name of the editor textbox. */
  label: string
  /** Fill the parent's height (scrolls inside) instead of growing with content. */
  fill?: boolean
  className?: string
  "data-testid"?: string
}

export default function CodeEditor({ value, onChange, label, fill = false, className, ...props }: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const emitChange = useEffectEvent((next: string) => onChange(next))
  const [tabIndents, setTabIndents] = useLocalStorage(TAB_STORAGE_KEY, false)
  const [announcement, setAnnouncement] = useState("")
  const reducedMotion = useReducedMotion()
  const compartments = useRef({ tab: new Compartment(), motion: new Compartment(), label: new Compartment() })
  const id = useId()
  const hintId = `${id}-hint`
  const switchId = `${id}-tab`

  // Create the view once; later prop changes are dispatched below.
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const { tab, motion, label: labelCompartment } = compartments.current
    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          // Not sticky: a tall sticky gutter reads as an overlay on small screens.
          gutters({ fixed: false }),
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          motion.of(drawSelection({ cursorBlinkRate: reducedMotion ? 0 : 1200 })),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          javascript({ jsx: true, typescript: true }),
          syntaxHighlighting(lapisHighlight),
          lapisTheme,
          EditorState.tabSize.of(2),
          tab.of(tabIndents ? keymap.of([indentWithTab]) : []),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap]),
          labelCompartment.of(
            EditorView.contentAttributes.of({ "aria-label": label, "aria-describedby": hintId, tabindex: "0" })
          ),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return
            if (update.transactions.some((tr) => tr.annotation(External))) return
            emitChange(update.state.doc.toString())
          }),
        ],
      }),
    })
    viewRef.current = view
    return () => {
      view.destroy()
      viewRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- created once; see the effects below
  }, [])

  // External value -> editor (e.g. controls changed, template picked, reset).
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current === value) return
    view.dispatch({
      changes: { from: 0, to: current.length, insert: value },
      annotations: External.of(true),
    })
  }, [value])

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.current.tab.reconfigure(tabIndents ? keymap.of([indentWithTab]) : []),
    })
  }, [tabIndents])

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.current.motion.reconfigure(drawSelection({ cursorBlinkRate: reducedMotion ? 0 : 1200 })),
    })
  }, [reducedMotion])

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.current.label.reconfigure(
        EditorView.contentAttributes.of({ "aria-label": label, "aria-describedby": hintId, tabindex: "0" })
      ),
    })
  }, [label, hintId])

  return (
    <div
      role="region"
      aria-label={`${label} editor`}
      data-testid={props["data-testid"]}
      className={cn("flex min-h-0 min-w-0 flex-col", fill && "h-full", className)}
    >
      <div
        ref={hostRef}
        className={cn(
          "min-h-0 min-w-0 text-base sm:text-sm focus-within:ring-3 focus-within:ring-ring/50 focus-within:ring-inset",
          fill ? "flex-1 overflow-hidden" : "max-h-[32rem] overflow-auto [&_.cm-editor]:h-auto"
        )}
      />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-3 py-1.5">
        <div className="flex items-center gap-2">
          <Switch
            id={switchId}
            size="sm"
            checked={tabIndents}
            onCheckedChange={(checked) => {
              setTabIndents(checked)
              setAnnouncement(
                checked
                  ? "Tab now indents code. Press Escape, then Tab, to leave the editor."
                  : "Tab now moves focus out of the editor."
              )
            }}
            data-testid="editor-tab-indents"
          />
          <Label htmlFor={switchId} className="font-normal">
            <span className="text-xs">Tab key indents</span>
          </Label>
        </div>
        <p id={hintId} className="text-xs text-muted-foreground">
          {tabIndents ? "Esc then Tab leaves the editor." : "Tab moves focus."}
        </p>
        <span role="status" className="sr-only">
          {announcement}
        </span>
      </div>
    </div>
  )
}
