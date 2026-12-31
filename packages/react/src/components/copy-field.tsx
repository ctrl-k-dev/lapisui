"use client"

import * as React from "react"

import { CopyButton } from "@ctrl-k/lapis-react/components/copy-button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupTextarea,
} from "@ctrl-k/lapis-react/components/input-group"

type CopyFieldProps = Omit<React.ComponentProps<"div">, "children" | "defaultValue"> & {
  /** Accessible name of the value. */
  label: string
  /** Text to show and copy. With a line break it is shown on several lines. */
  value: string
  /** Accessible name and tooltip of the button. Default `Copy ${label}`. */
  copyLabel?: string
  /** Shown and announced after copying. Default "Copied". */
  copiedLabel?: string
  /** Shown and announced when copying failed. Default "Couldn't copy". */
  errorLabel?: string
}

/** A read-only value with a button that copies it. Focus selects it, so it can be copied by hand too. */
function CopyField({
  label,
  value,
  copyLabel = `Copy ${label}`,
  copiedLabel,
  errorLabel,
  className,
  ...props
}: CopyFieldProps) {
  const multiline = /[\r\n]/.test(value)
  const control = {
    "aria-label": label,
    value,
    readOnly: true,
    onFocus: (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => event.currentTarget.select(),
    // Safari would drop that selection at the end of the click.
    onMouseUp: (event: React.MouseEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { selectionStart, selectionEnd, value } = event.currentTarget
      if (selectionStart === 0 && selectionEnd === value.length) event.preventDefault()
    },
  }
  return (
    <InputGroup data-slot="copy-field" className={className} {...props}>
      {multiline ? (
        <InputGroupTextarea {...control} wrap="off" className="max-h-64 min-h-0 font-mono whitespace-pre" />
      ) : (
        <InputGroupInput {...control} className="font-mono" />
      )}
      <InputGroupAddon align="inline-end" className={multiline ? "self-start" : undefined}>
        <CopyButton
          value={value}
          label={copyLabel}
          copiedLabel={copiedLabel}
          errorLabel={errorLabel}
          size="icon-xs"
          className="[&_svg:not([class*='size-'])]:size-3.5"
        />
      </InputGroupAddon>
    </InputGroup>
  )
}

export { CopyField }
export type { CopyFieldProps }
