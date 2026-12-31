"use client"

import * as React from "react"
import { CheckIcon, CopyIcon, TriangleAlertIcon } from "lucide-react"
import { cn } from "cn"

import type { CopyStatus } from "@ctrl-k/lapis-react/hooks/use-copy"

/** The idle icon, a check after copying, or a warning when that failed. */
function CopyStatusIcon({
  status,
  icon = <CopyIcon />,
  errorClassName,
}: {
  status: CopyStatus
  icon?: React.ReactNode
  errorClassName?: string
}) {
  if (status === "copied") return <CheckIcon />
  if (status === "error") return <TriangleAlertIcon className={cn("text-destructive", errorClassName)} />
  return icon
}

/**
 * Announces the result. It has no `data-slot`, as ButtonGroup rounds the corners
 * of the last child that has one.
 */
function CopyAnnouncement({ attempt, children }: { attempt: number; children: string }) {
  return (
    <span role="status" className="sr-only">
      {/* Screen readers announce added nodes, not text that stays the same. */}
      {children && <span key={attempt}>{children}</span>}
    </span>
  )
}

export { CopyAnnouncement, CopyStatusIcon }
