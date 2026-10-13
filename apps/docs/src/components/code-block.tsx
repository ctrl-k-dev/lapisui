import { cn } from "@ctrl-k/lapis-react/lib/utils"
import { CopyButton } from "@/components/copy-button"

/** Read-only code sample with a copy button beside (not over) the scrollable code. */
export function CodeBlock({
  code,
  label,
  className,
}: {
  code: string
  /** Accessible name for the scrollable region. */
  label?: string
  className?: string
}) {
  return (
    <div className={cn("flex items-start rounded-lg border bg-muted/50", className)}>
      <pre
        tabIndex={0}
        aria-label={label}
        className="min-w-0 flex-1 overflow-x-auto rounded-lg p-4 font-mono text-[0.8125rem] leading-relaxed outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <code>{code}</code>
      </pre>
      <CopyButton value={code} className="m-2 shrink-0" />
    </div>
  )
}
