import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { cn } from "@ctrl-k/lapis-react/lib/utils"
import { CopyButton } from "@/components/copy-button"
import { ensureLanguage, getTokens, getVersion, subscribe, type CodeLang } from "@/lib/highlighter"

export type { CodeLang }

const LANG_LABEL: Record<CodeLang, string> = {
  tsx: "TSX",
  ts: "TS",
  bash: "Bash",
  sh: "Shell",
  css: "CSS",
  json: "JSON",
  html: "HTML",
  yaml: "YAML",
}

type Token = { content: string; color?: string }

/**
 * Read-only, syntax-highlighted code sample. Renders plain text with identical
 * layout until the (lazy) highlighter is ready, then swaps in colored spans built
 * from shiki tokens. Text is always rendered by React, never as HTML, so a code
 * string can't inject markup.
 */
export function CodeBlock({
  code,
  lang = "tsx",
  title,
  filename,
  label,
  showLineNumbers = false,
  wrap = false,
  className,
}: {
  code: string
  lang?: CodeLang
  /** Shown in a header bar above the code. */
  title?: string
  /** Alias for `title`. */
  filename?: string
  /** Accessible name for the scrollable region (defaults to the title or language). */
  label?: string
  showLineNumbers?: boolean
  /** Soft-wrap long lines instead of scrolling horizontally. */
  wrap?: boolean
  className?: string
}) {
  const heading = title ?? filename
  // Re-render when a grammar finishes loading; getTokens is then synchronous
  // and cached per lang + code, so no memo is needed here.
  useSyncExternalStore(subscribe, getVersion, getVersion)
  const tokens = getTokens(code, lang)

  useEffect(() => ensureLanguage(lang), [lang])

  const preRef = useRef<HTMLPreElement>(null)
  const [overflows, setOverflows] = useState(false)
  useLayoutEffect(() => {
    const pre = preRef.current
    if (!pre) return
    const measure = () => setOverflows(pre.scrollWidth > pre.clientWidth + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(pre)
    return () => observer.disconnect()
  }, [code, wrap, showLineNumbers])

  const lines: Token[][] = tokens ?? code.split("\n").map((content) => [{ content }])
  const actions = (
    <div className="flex shrink-0 items-center gap-1.5">
      <Badge variant="outline">
        <span className="font-mono">{LANG_LABEL[lang]}</span>
      </Badge>
      <CopyButton value={code} />
    </div>
  )

  return (
    <figure
      data-slot="code-block"
      data-lang={lang}
      data-highlighted={tokens ? "" : undefined}
      className={cn("flex min-w-0 flex-col rounded-lg border bg-muted/50", className)}
    >
      {heading && (
        <figcaption className="flex items-center justify-between gap-2 border-b py-1 pr-2 pl-4">
          <span className="truncate font-mono text-xs text-muted-foreground">{heading}</span>
          {actions}
        </figcaption>
      )}
      <div className="flex items-start">
        <pre
          ref={preRef}
          tabIndex={overflows ? 0 : undefined}
          role={overflows ? "region" : undefined}
          aria-label={overflows ? (label ?? heading ?? `${LANG_LABEL[lang]} code`) : undefined}
          className={cn(
            "min-w-0 flex-1 overflow-x-auto rounded-lg p-4 font-mono text-sm leading-relaxed text-foreground outline-none selection:bg-primary/25 focus-visible:ring-3 focus-visible:ring-ring/75",
            wrap && "break-words whitespace-pre-wrap",
            showLineNumbers && "code-block-lines"
          )}
        >
          <code className={cn(tokens && "shiki")}>
            {lines.map((line, index) => (
              <Fragment key={index}>
                <span className="line">
                  {line.map((token, tokenIndex) =>
                    token.color ? (
                      <span
                        key={tokenIndex}
                        className="text-(--token-color)"
                        style={{ "--token-color": token.color } as CSSProperties}
                      >
                        {token.content}
                      </span>
                    ) : (
                      token.content
                    )
                  )}
                </span>
                {index < lines.length - 1 && "\n"}
              </Fragment>
            ))}
          </code>
        </pre>
        {!heading && <div className="m-2">{actions}</div>}
      </div>
    </figure>
  )
}
