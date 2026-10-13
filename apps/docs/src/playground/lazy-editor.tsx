import { Suspense, lazy } from "react"

import { cn } from "@ctrl-k/lapis-react/lib/utils"
import type { CodeEditorProps } from "./code-editor"

const Editor = lazy(() => import("./code-editor"))

/**
 * The CodeMirror editor, loaded on first use. Until its chunk arrives, the code
 * shows as plain, read-only text in the same font and spacing.
 */
export function LazyCodeEditor(props: CodeEditorProps) {
  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          data-testid={props["data-testid"]}
          className={cn("flex min-h-0 min-w-0 flex-col", props.fill && "h-full", props.className)}
        >
          {/* Scrollable, so it must be reachable by keyboard (axe scrollable-region-focusable). */}
          <pre
            tabIndex={0}
            role="region"
            aria-label={props.label}
            className="min-h-0 flex-1 overflow-auto py-4 pr-4 pl-12 font-mono text-base leading-relaxed text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/75 sm:text-sm"
          >
            {props.value}
          </pre>
        </div>
      }
    >
      <Editor {...props} />
    </Suspense>
  )
}
