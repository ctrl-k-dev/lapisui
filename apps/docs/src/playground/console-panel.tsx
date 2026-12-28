import { ChevronRightIcon, TerminalIcon } from "lucide-react"
import { useRef } from "react"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@ctrl-k/lapis-react/components/collapsible"
import { cn } from "@ctrl-k/lapis-react/lib/utils"
import type { ConsoleEntry } from "./use-sandbox"

const LEVEL_CLASS: Record<ConsoleEntry["level"], string> = {
  log: "text-foreground",
  info: "text-foreground",
  debug: "text-muted-foreground",
  warn: "text-foreground",
  error: "text-destructive",
}

/** Collapsible console drawer for a sandboxed preview. */
export function ConsolePanel({
  logs,
  open,
  onOpenChange,
  onClear,
  className,
}: {
  logs: ConsoleEntry[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onClear: () => void
  className?: string
}) {
  const toggleRef = useRef<HTMLButtonElement>(null)
  const errors = logs.filter((entry) => entry.level === "error").length
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className={cn("flex min-h-0 flex-col border-t", className)}>
      <div className="flex items-center gap-2 px-2 py-1">
        <CollapsibleTrigger ref={toggleRef} render={<Button variant="ghost" size="sm" data-testid="playground-console-toggle" />}>
          <ChevronRightIcon
            data-icon="inline-start"
            className="transition-transform motion-reduce:transition-none [[data-panel-open]>&]:rotate-90"
          />
          <TerminalIcon data-icon="inline-start" />
          Console
          {logs.length > 0 && (
            <Badge variant={errors ? "destructive" : "secondary"} className="tabular-nums">
              {logs.length}
            </Badge>
          )}
        </CollapsibleTrigger>
        {open && logs.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={() => {
              // This button goes away with the entries.
              toggleRef.current?.focus()
              onClear()
            }}
          >
            Clear
          </Button>
        )}
      </div>
      <CollapsibleContent className="min-h-0">
        {logs.length === 0 ? (
          <p className="px-4 pb-3 text-sm text-muted-foreground">No output yet. console.log calls show up here.</p>
        ) : (
          <div
            role="log"
            aria-label="Console output"
            data-testid="playground-console"
            tabIndex={0}
            className="max-h-48 overflow-auto px-2 pb-2 font-mono text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/75 focus-visible:ring-inset"
          >
            <ol>
              {logs.map((entry) => (
                <li
                  key={entry.id}
                  data-level={entry.level}
                  className={cn("border-b px-2 py-1 break-words whitespace-pre-wrap last:border-b-0", LEVEL_CLASS[entry.level])}
                >
                  {entry.level !== "log" && <span className="mr-2 font-medium uppercase">{entry.level}</span>}
                  {entry.text}
                </li>
              ))}
            </ol>
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}

/** "Compiling…" / error / ready, as a polite status message. */
export function SandboxStatusText({
  status,
  errorLine,
  className,
}: {
  status: "loading" | "compiling" | "ok" | "error"
  errorLine?: number
  className?: string
}) {
  const text =
    status === "loading"
      ? "Starting preview…"
      : status === "compiling"
        ? "Compiling…"
        : status === "error"
          ? errorLine
            ? `Error on line ${errorLine}`
            : "Error"
          : "Up to date"
  return (
    <span
      role="status"
      data-testid="playground-status"
      data-status={status}
      className={cn("text-xs", status === "error" ? "text-destructive" : "text-muted-foreground", className)}
    >
      {text}
    </span>
  )
}
