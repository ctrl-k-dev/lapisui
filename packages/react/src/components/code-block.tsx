"use client"

import * as React from "react"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { CopyButton } from "@ctrl-k/lapis-react/components/copy-button"
import { useOverflows } from "@ctrl-k/lapis-react/hooks/use-overflows"
import { cn } from "@ctrl-k/lapis-react/lib/utils"

type CodeBlockToken = {
  content: string
  /** Any CSS color. Default the text color. */
  color?: string
}

type CodeBlockProps = {
  /** Text to display and copy. */
  code: string
  /** Visible caption, shown in a header above the code. */
  title?: string
  /** Display label for the language, such as "TSX". */
  language?: string
  /** Name of the scroll region. Default the title, the language followed by "code", or "Code". */
  label?: string
  /** Name and tooltip of the copy button. Default "Copy code". */
  copyLabel?: string
  /** Soft-wrap long lines instead of scrolling horizontally. */
  wrap?: boolean
  showLineNumbers?: boolean
  /**
   * One array of tokens per line of `code`, empty lines included, as a syntax
   * highlighter produces them. Their text should match `code`, which is what
   * the copy button copies.
   */
  tokens?: readonly (readonly CodeBlockToken[])[]
  /** Styles for the outer figure. */
  className?: string
}

/** Read-only code sample with a copy button. Highlighting comes from `tokens`. */
function CodeBlock({
  code,
  title,
  language,
  label,
  copyLabel = "Copy code",
  wrap = false,
  showLineNumbers = false,
  tokens,
  className,
}: CodeBlockProps) {
  const preRef = React.useRef<HTMLPreElement>(null)
  // A new value whenever the text's size may have changed, to measure again.
  const content = React.useMemo(
    () => ({ code, tokens, wrap, showLineNumbers }),
    [code, tokens, wrap, showLineNumbers]
  )
  const overflows = useOverflows(preRef, content)

  // Without tokens or line numbers the text needs no element per line.
  const lines: readonly (readonly CodeBlockToken[])[] | undefined =
    tokens ??
    (showLineNumbers ? code.split("\n").map((line) => [{ content: line }]) : undefined)

  const actions = (
    <div
      data-slot="code-block-actions"
      className={cn("flex min-w-0 max-w-1/2 items-center gap-1.5", !title && "m-2")}
    >
      {language && (
        <Badge variant="outline" className="min-w-0 shrink">
          <span className="truncate font-mono">{language}</span>
        </Badge>
      )}
      <CopyButton value={code} label={copyLabel} />
    </div>
  )

  return (
    <figure
      data-slot="code-block"
      data-lang={language}
      data-highlighted={tokens ? "" : undefined}
      className={cn("flex min-w-0 flex-col rounded-lg border bg-muted/50", className)}
    >
      {title && (
        <figcaption
          data-slot="code-block-header"
          className="flex items-center justify-between gap-2 border-b py-1 pr-2 pl-4"
        >
          <span
            data-slot="code-block-title"
            className="truncate font-mono text-xs text-muted-foreground"
          >
            {title}
          </span>
          {actions}
        </figcaption>
      )}
      <div data-slot="code-block-body" className="flex items-start">
        <pre
          ref={preRef}
          data-slot="code-block-content"
          data-line-numbers={showLineNumbers ? "" : undefined}
          tabIndex={overflows ? 0 : undefined}
          role={overflows ? "region" : undefined}
          aria-label={overflows ? (label || title || (language ? `${language} code` : "Code")) : undefined}
          className={cn(
            "min-w-0 flex-1 overflow-x-auto rounded-lg p-4 font-mono text-sm leading-relaxed text-foreground outline-none selection:bg-primary/25 focus-visible:ring-3 focus-visible:ring-ring/75",
            wrap && "break-words whitespace-pre-wrap"
          )}
        >
          <code data-slot="code-block-text">
            {lines
              ? lines.map((line, index) => (
                  <React.Fragment key={index}>
                    <span data-slot="code-block-line">
                      {line.map((token, tokenIndex) =>
                        token.color ? (
                          <span
                            key={tokenIndex}
                            data-slot="code-block-token"
                            className="text-(--token-color)"
                            style={{ "--token-color": token.color } as React.CSSProperties}
                          >
                            {token.content}
                          </span>
                        ) : (
                          token.content
                        )
                      )}
                    </span>
                    {index < lines.length - 1 && "\n"}
                  </React.Fragment>
                ))
              : code}
          </code>
        </pre>
        {!title && actions}
      </div>
    </figure>
  )
}

export { CodeBlock }
export type { CodeBlockProps, CodeBlockToken }
