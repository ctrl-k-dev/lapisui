"use client"

import * as React from "react"
import { cn } from "cn"

import { useOverflows } from "@ctrl-k/lapis-react/hooks/use-overflows"

/**
 * While the table is wider than its container, the container is a focusable,
 * named scroll region so keyboard users can scroll it.
 */
function Table({
  className,
  scrollLabel,
  ...props
}: React.ComponentProps<"table"> & {
  /**
   * Accessible name of the scroll region. Defaults to the table's own name (its
   * `aria-labelledby`, `aria-label` or `TableCaption`), then "Table".
   */
  scrollLabel?: string
}) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const overflows = useOverflows(containerRef)
  const [captionId, setCaptionId] = React.useState<string>()
  React.useLayoutEffect(() => {
    if (!overflows) return
    setCaptionId(containerRef.current?.querySelector("table")?.caption?.id || undefined)
  }, [overflows, props.children])
  const label = scrollLabel ?? props["aria-label"]
  const labelledBy =
    scrollLabel != null ? undefined : (props["aria-labelledby"] ?? (label != null ? undefined : captionId))
  return (
    <div
      ref={containerRef}
      data-slot="table-container"
      {...(overflows && {
        tabIndex: 0,
        role: "region",
        "aria-label": labelledBy ? undefined : (label ?? "Table"),
        "aria-labelledby": labelledBy,
      })}
      className="relative w-full overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-ring/75"
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-11 px-2.5 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2.5 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  const id = React.useId()
  return (
    <caption
      id={id}
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
