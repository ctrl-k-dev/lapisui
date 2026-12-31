"use client"

import * as React from "react"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { useCopyAttempts } from "@ctrl-k/lapis-react/hooks/use-copy"
import { CopyAnnouncement, CopyStatusIcon } from "@ctrl-k/lapis-react/lib/copy-feedback"

type CopyButtonProps = Omit<React.ComponentProps<typeof Button>, "value" | "aria-label" | "children"> & {
  /** Text to copy. */
  value: string
  /** Shown until the value is copied. Default a copy icon. */
  icon?: React.ReactElement
  /** Shown and announced after copying. Default "Copied". */
  copiedLabel?: string
  /** Shown and announced when copying failed. Default "Couldn't copy". */
  errorLabel?: string
} & (
    | {
        /** Accessible name, also shown as the tooltip. */
        label: string
        children?: undefined
      }
    | {
        /** Accessible name. Default the visible text, which it should contain. */
        label?: string
        /** Visible text. Without it the button only has an icon. */
        children: Exclude<React.ReactNode, boolean | null | undefined>
      }
  )

/** Copies `value` and shows and announces whether that worked. */
function CopyButton({
  value,
  label,
  icon,
  copiedLabel = "Copied",
  errorLabel = "Couldn't copy",
  children,
  variant = "ghost",
  size = children == null ? "icon-sm" : "sm",
  onClick,
  ...props
}: CopyButtonProps) {
  const { copy, status, attempt } = useCopyAttempts()
  const result = { idle: "", copied: copiedLabel, error: errorLabel }[status]
  const statusIcon = (
    <CopyStatusIcon
      status={status}
      icon={icon}
      // Red on the primary colour is too hard to see.
      errorClassName={variant === "default" ? "text-current" : undefined}
    />
  )
  return (
    <>
      <Button
        data-slot="copy-button"
        data-status={status}
        variant={variant}
        size={size}
        aria-label={label}
        // Button shows this in its tooltip instead of the name, and again after a click.
        title={(children == null && result) || undefined}
        onClick={(event) => {
          onClick?.(event)
          if (!event.defaultPrevented) void copy(value)
        }}
        {...props}
      >
        {children == null ? (
          statusIcon
        ) : (
          <>
            <span data-icon="inline-start" aria-hidden="true" className="contents">
              {statusIcon}
            </span>
            {/* Both texts take up room, so the button doesn't change width after copying. */}
            <span className="grid text-start *:[grid-area:1/1]">
              {/* Transparent and not hidden, as it is the accessible name. */}
              <span className={status === "idle" ? undefined : "opacity-0"}>{children}</span>
              <span aria-hidden="true" className={status === "copied" ? undefined : "invisible"}>
                {copiedLabel}
              </span>
              {status === "error" && <span aria-hidden="true">{errorLabel}</span>}
            </span>
          </>
        )}
      </Button>
      <CopyAnnouncement attempt={attempt}>{result}</CopyAnnouncement>
    </>
  )
}

export { CopyButton }
export { useCopy, type CopyStatus } from "@ctrl-k/lapis-react/hooks/use-copy"
export type { CopyButtonProps }
