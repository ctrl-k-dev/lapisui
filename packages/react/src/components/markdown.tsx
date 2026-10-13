"use client"

import * as React from "react"
import ReactMarkdown, { type Components, type ExtraProps, type UrlTransform } from "react-markdown"
import remarkGfm from "remark-gfm"
import { CheckIcon, CopyIcon, ImageIcon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { Checkbox } from "@ctrl-k/lapis-react/components/checkbox"
import { Separator } from "@ctrl-k/lapis-react/components/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ctrl-k/lapis-react/components/table"

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

type HastNode = NonNullable<ExtraProps["node"]>
type HastChild = HastNode["children"][number]

/** Props passed to the code block renderer (`components.code`). */
type MarkdownCodeProps = {
  /** The block's text, without the trailing newline. */
  code: string
  /** From the fence info string (```ts → "ts"), if any. */
  language?: string
  /** `true` while the parent `Markdown` is streaming; the block may still grow. */
  streaming: boolean
}

/**
 * Element overrides. Same as react-markdown's `components`, except `code`
 * renders fenced and indented code *blocks* and receives `MarkdownCodeProps`
 * (plug a syntax highlighter in here). Inline code spans use `inlineCode`.
 */
type MarkdownComponents = Omit<Components, "code" | "pre"> & {
  code?: React.ComponentType<MarkdownCodeProps>
  inlineCode?: React.ComponentType<React.ComponentProps<"code">>
}

type MarkdownProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Markdown source (CommonMark + GFM). Raw HTML is never rendered. */
  children: string
  /** Override how elements render. `code` handles code blocks. */
  components?: MarkdownComponents
  /**
   * The source is still arriving. Unterminated code fences, inline code and
   * bold markers are closed for display and a dangling link destination is
   * hidden, so partial text renders in its final shape instead of jumping.
   */
  streaming?: boolean
  /** `target` for absolute http(s) links, e.g. `"_blank"`. Default: same tab. */
  linkTarget?: React.HTMLAttributeAnchorTarget
}

/* ------------------------------------------------------------------ */
/* Security                                                            */
/* ------------------------------------------------------------------ */

const SAFE_PROTOCOL = /^(?:https?|mailto)$/i

/**
 * Keeps http(s), mailto and relative URLs (`/x`, `#x`, `?x`, `x.png`). Anything
 * else (`javascript:`, `data:`, `vbscript:`, …) is dropped, so the link renders
 * as plain text and the image as its alt-text placeholder.
 */
const safeUrlTransform: UrlTransform = (url) => {
  const value = url.trim()
  const colon = value.indexOf(":")
  if (colon === -1) return value
  const delimiter = value.search(/[/?#]/)
  if (delimiter !== -1 && delimiter < colon) return value
  return SAFE_PROTOCOL.test(value.slice(0, colon)) ? value : undefined
}

/* ------------------------------------------------------------------ */
/* Streaming                                                           */
/* ------------------------------------------------------------------ */

const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/
const FENCE_CLOSE = /^ {0,3}(`{3,}|~{3,})\s*$/

/**
 * Closes constructs that are only unterminated because the text hasn't
 * finished arriving. Display only: the caller's string is not changed.
 */
function completePartialMarkdown(source: string): string {
  const lines = source.split("\n")
  let fence: string | null = null
  for (const line of lines) {
    if (fence) {
      const close = FENCE_CLOSE.exec(line)
      if (close && close[1]![0] === fence[0] && close[1]!.length >= fence.length) fence = null
    } else {
      const open = FENCE_OPEN.exec(line)
      if (open) fence = open[1]!
    }
  }
  if (fence) return `${source}${source.endsWith("\n") ? "" : "\n"}${fence}`

  let last = lines.pop() ?? ""
  // A link or image whose destination is still arriving: show the text only.
  last = last.replace(/!\[[^\]]*\]\([^)]*$/, "").replace(/\[([^\]]*)\]\([^)]*$/, "$1")
  // A marker with nothing after it yet would render literally, then vanish.
  last = last.replace(/(?:\*\*|`)$/, (marker, offset: number) =>
    countOf(last.slice(0, offset), marker) % 2 === 0 ? "" : marker
  )
  if (countOf(last, "`") % 2 === 1) last += "`"
  if (countOf(last.replace(/`[^`]*`/g, ""), "**") % 2 === 1) last += "**"
  return [...lines, last].join("\n")
}

function countOf(text: string, marker: string) {
  return text.split(marker).length - 1
}

/* ------------------------------------------------------------------ */
/* hast helpers                                                        */
/* ------------------------------------------------------------------ */

function textOf(node: HastNode | HastChild | undefined): string {
  if (!node) return ""
  if (node.type === "text") return node.value
  if ("children" in node) return node.children.map((child) => textOf(child as HastChild)).join("")
  return ""
}

function findElement(node: HastNode | HastChild | undefined, tagName: string): HastNode | undefined {
  if (!node || node.type !== "element") return undefined
  if (node.tagName === tagName) return node
  for (const child of node.children) {
    const found = findElement(child as HastChild, tagName)
    if (found) return found
  }
  return undefined
}

function classesOf(node: HastNode | undefined): string[] {
  const value = node?.properties?.className
  return Array.isArray(value) ? value.map(String) : value == null ? [] : String(value).split(" ")
}

/* ------------------------------------------------------------------ */
/* Default code block                                                  */
/* ------------------------------------------------------------------ */

function MarkdownCopyButton({ value }: { value: string }) {
  const [copied, setCopied] = React.useState(false)
  React.useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])
  return (
    <>
      <Button
        data-slot="markdown-copy-button"
        variant="ghost"
        size="icon-xs"
        aria-label="Copy code"
        onClick={async () => {
          try {
            await navigator.clipboard?.writeText(value)
          } catch {
            // Clipboard can be blocked (permissions, insecure context).
          }
          setCopied(true)
        }}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </Button>
      <span role="status" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </>
  )
}

/**
 * Default `components.code`: a plain monospace block with the language and a
 * copy button. When it overflows horizontally it becomes a focusable, named
 * scroll region so keyboard users can scroll it.
 */
function MarkdownCodeBlock({ code, language }: MarkdownCodeProps) {
  const preRef = React.useRef<HTMLPreElement>(null)
  const [overflows, setOverflows] = React.useState(false)
  React.useLayoutEffect(() => {
    const pre = preRef.current
    if (!pre) return
    const measure = () => setOverflows(pre.scrollWidth > pre.clientWidth + 1)
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(pre)
    return () => observer.disconnect()
  }, [code])

  return (
    <div
      data-slot="markdown-code-block"
      data-language={language}
      className="flex min-w-0 flex-col rounded-lg border bg-muted/50"
    >
      <div className="flex items-center justify-between gap-2 border-b py-1 pr-1 pl-3">
        <span className="truncate font-mono text-xs text-muted-foreground">{language ?? "text"}</span>
        <MarkdownCopyButton value={code} />
      </div>
      <pre
        ref={preRef}
        tabIndex={overflows ? 0 : undefined}
        role={overflows ? "region" : undefined}
        aria-label={overflows ? `${language ?? "Code"} block` : undefined}
        className="min-w-0 overflow-x-auto rounded-b-lg p-3 font-mono text-sm leading-relaxed text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/75"
      >
        <code>{code}</code>
      </pre>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Element map                                                         */
/* ------------------------------------------------------------------ */

const HEADING = "font-heading font-semibold tracking-tight text-balance text-foreground not-first:mt-2"
const LIST = "flex flex-col gap-1 pl-6 marker:text-muted-foreground [li>&]:mt-1"

function isExternal(href: string) {
  return /^(?:https?:)?\/\//i.test(href)
}

/** react-markdown passes the hast `node` to every component; keep it off the DOM. */
function withoutNode<T extends keyof React.JSX.IntrinsicElements>(
  render: (props: React.ComponentProps<T>) => React.ReactNode
) {
  return function MarkdownElement({ node, ...props }: React.ComponentProps<T> & ExtraProps) {
    void node
    return render(props as React.ComponentProps<T>)
  }
}

function buildComponents(
  overrides: MarkdownComponents | undefined,
  streaming: boolean,
  linkTarget: React.HTMLAttributeAnchorTarget | undefined
): Components {
  const { code: CodeBlock = MarkdownCodeBlock, inlineCode: InlineCode, ...rest } = overrides ?? {}

  const base: Components = {
    h1: withoutNode<"h1">(({ className, ...props }) => <h1 className={cn(HEADING, "text-xl", className)} {...props} />),
    h2: withoutNode<"h2">(({ className, ...props }) => <h2 className={cn(HEADING, "text-lg", className)} {...props} />),
    h3: withoutNode<"h3">(({ className, ...props }) => <h3 className={cn(HEADING, "text-base", className)} {...props} />),
    h4: withoutNode<"h4">(({ className, ...props }) => <h4 className={cn(HEADING, "text-sm", className)} {...props} />),
    h5: withoutNode<"h5">(({ className, ...props }) => <h5 className={cn(HEADING, "text-sm", className)} {...props} />),
    h6: withoutNode<"h6">(({ className, ...props }) => (
      <h6 className={cn(HEADING, "text-sm text-muted-foreground", className)} {...props} />
    )),
    p: withoutNode<"p">(({ className, ...props }) => <p className={cn("text-pretty", className)} {...props} />),
    ul: withoutNode<"ul">(({ className, ...props }) => (
      <ul
        className={cn(LIST, "list-disc", className?.includes("contains-task-list") && "list-none pl-0", className)}
        {...props}
      />
    )),
    ol: withoutNode<"ol">(({ className, ...props }) => <ol className={cn(LIST, "list-decimal", className)} {...props} />),
    li: ({ node, className, children, ...props }) => {
      if (!classesOf(node).includes("task-list-item")) {
        return (
          <li className={cn("pl-1 [&>p+*]:mt-2", className)} {...props}>
            {children}
          </li>
        )
      }
      const input = findElement(node, "input")
      return (
        <li className={cn("flex items-start gap-2", className)} {...props}>
          <Checkbox
            checked={Boolean(input?.properties?.checked)}
            disabled
            aria-label={textOf(node).trim() || "Task"}
            className="mt-1"
          />
          <div className="min-w-0 flex-1 [&>p+*]:mt-2">{children}</div>
        </li>
      )
    },
    // Task-list checkboxes are drawn by `li`; GFM emits no other inputs and raw HTML is skipped.
    input: () => null,
    blockquote: withoutNode<"blockquote">(({ className, ...props }) => (
      <blockquote
        className={cn("flex flex-col gap-2 border-l-2 pl-4 text-muted-foreground", className)}
        {...props}
      />
    )),
    hr: () => <Separator className="my-1" />,
    a: withoutNode<"a">(({ href, className, children, ...props }) => {
      if (!href) return <span>{children}</span>
      const external = isExternal(href)
      return (
        <a
          href={href}
          rel={external ? "noreferrer" : undefined}
          target={external ? linkTarget : undefined}
          className={cn(
            "rounded-xs font-medium text-foreground underline underline-offset-4 transition-colors outline-none hover:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/75",
            className
          )}
          {...props}
        >
          {children}
        </a>
      )
    }),
    img: withoutNode<"img">(({ src, alt, className, ...props }) => {
      const label = alt ?? ""
      if (!src || typeof src !== "string") {
        return (
          <span
            data-slot="markdown-image-placeholder"
            className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-dashed bg-muted px-2 py-1 text-muted-foreground"
          >
            <ImageIcon aria-hidden="true" className="size-4 shrink-0" />
            {label || "Image unavailable"}
          </span>
        )
      }
      return <img src={src} alt={label} loading="lazy" className={cn("h-auto max-w-full rounded-md", className)} {...props} />
    }),
    code: withoutNode<"code">(({ className, ...props }) =>
      InlineCode ? (
        <InlineCode className={className} {...props} />
      ) : (
        <code className={cn("rounded-sm bg-muted px-1 py-0.5 font-mono wrap-break-word", className)} {...props} />
      )),
    pre: ({ node }) => {
      const codeNode = findElement(node, "code")
      const language = classesOf(codeNode)
        .find((name) => name.startsWith("language-"))
        ?.slice("language-".length)
      const code = textOf(codeNode).replace(/\n$/, "")
      return <CodeBlock code={code} language={language} streaming={streaming} />
    },
    table: withoutNode<"table">(({ ...props }) => <Table {...props} />),
    thead: withoutNode<"thead">(({ ...props }) => <TableHeader {...props} />),
    tbody: withoutNode<"tbody">(({ ...props }) => <TableBody {...props} />),
    tr: withoutNode<"tr">(({ ...props }) => <TableRow {...props} />),
    th: withoutNode<"th">(({ className, ...props }) => <TableHead className={cn("whitespace-normal", className)} {...props} />),
    td: withoutNode<"td">(({ className, ...props }) => <TableCell className={cn("whitespace-normal", className)} {...props} />),
    section: ({ node, className, ...props }) => (
      <section
        className={cn(
          node?.properties?.dataFootnotes != null && "border-t pt-3 text-xs text-muted-foreground",
          className
        )}
        {...props}
      />
    ),
  }

  return { ...base, ...rest }
}

const REMARK_PLUGINS = [remarkGfm]

/**
 * Renders Markdown (CommonMark + GFM) with Lapis typography and components:
 * `Table` for tables, `Separator` for rules, disabled `Checkbox`es for task
 * lists. Raw HTML is skipped and only http(s), mailto and relative URLs are
 * kept, so model output and user content are safe to pass in. Width is up to
 * the container; cap prose with `max-w-prose` on a parent.
 */
function Markdown({
  children,
  components,
  streaming = false,
  linkTarget,
  className,
  ...props
}: MarkdownProps) {
  const elements = React.useMemo(
    () => buildComponents(components, streaming, linkTarget),
    [components, streaming, linkTarget]
  )
  const source = streaming ? completePartialMarkdown(children) : children

  return (
    <div
      data-slot="markdown"
      data-streaming={streaming || undefined}
      className={cn("flex min-w-0 flex-col gap-3 text-sm leading-relaxed text-foreground wrap-break-word", className)}
      {...props}
    >
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        components={elements}
        skipHtml
        urlTransform={safeUrlTransform}
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}

export { Markdown, MarkdownCodeBlock, completePartialMarkdown, safeUrlTransform }
export type { MarkdownCodeProps, MarkdownComponents, MarkdownProps }
