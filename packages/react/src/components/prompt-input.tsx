"use client"

import * as React from "react"
import { ArrowUpIcon, PaperclipIcon, SquareIcon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@ctrl-k/lapis-react/components/input-group"
import { Kbd } from "@ctrl-k/lapis-react/components/kbd"

type PromptInputStatus = "ready" | "submitted" | "streaming" | "error"

interface PromptInputContextValue {
  value: string
  setValue: (value: string) => void
  status: PromptInputStatus
  pending: boolean
  disabled: boolean
  canSubmit: boolean
  submit: () => void
  stop?: () => void
  submitOnEnter: boolean
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  hintId: string
  reasonId: string
  hasReason: boolean
  setHasHint: (has: boolean) => void
  hasHint: boolean
}

const PromptInputContext = React.createContext<PromptInputContextValue | null>(null)

function usePromptInput() {
  const context = React.useContext(PromptInputContext)
  if (!context) throw new Error("PromptInput parts must be rendered inside <PromptInput>.")
  return context
}

type PromptInputProps = Omit<React.ComponentProps<"form">, "onSubmit" | "defaultValue"> & {
  /** Controlled draft text. */
  value?: string
  /** Initial draft text when uncontrolled. */
  defaultValue?: string
  onValueChange?: (value: string) => void
  /**
   * Called with the trimmed text when the user sends. When uncontrolled, the
   * draft is cleared afterwards unless this returns `false` (keep the draft,
   * e.g. when the request could not be sent).
   */
  onSubmit?: (text: string) => void | boolean
  /**
   * `submitted` and `streaming` are "pending": Send becomes Stop and Enter no
   * longer sends. `error` behaves like `ready` (the draft is kept).
   */
  status?: PromptInputStatus
  /** Stops the pending response. Without it, Stop is shown but disabled. */
  onStop?: () => void
  /** Disables the composer. Pair with `disabledReason` so people know why. */
  disabled?: boolean
  /** Visible explanation linked to the textarea, e.g. "Daily limit reached. Resets at 09:00." */
  disabledReason?: React.ReactNode
  /** Enter sends, Shift+Enter inserts a newline. Default `true`. */
  submitOnEnter?: boolean
}

/**
 * Chat composer: a `<form>` around an `InputGroup`. Compose
 * `PromptInputTextarea`, `PromptInputFooter`, `PromptInputTools` and
 * `PromptInputSubmit` inside it.
 */
function PromptInput({
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onSubmit,
  status = "ready",
  onStop,
  disabled = false,
  disabledReason,
  submitOnEnter = true,
  className,
  children,
  ...props
}: PromptInputProps) {
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue)
  const controlled = valueProp !== undefined
  const value = controlled ? valueProp : uncontrolled
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null)
  const id = React.useId()
  const [hasHint, setHasHint] = React.useState(false)

  const setValue = React.useCallback(
    (next: string) => {
      if (!controlled) setUncontrolled(next)
      onValueChange?.(next)
    },
    [controlled, onValueChange]
  )

  const pending = status === "submitted" || status === "streaming"
  const canSubmit = !disabled && !pending && value.trim().length > 0

  const submit = React.useCallback(() => {
    if (!canSubmit) return
    const result = onSubmit?.(value.trim())
    if (result !== false && !controlled) setUncontrolled("")
  }, [canSubmit, controlled, onSubmit, value])

  const context: PromptInputContextValue = {
    value,
    setValue,
    status,
    pending,
    disabled,
    canSubmit,
    submit,
    stop: onStop,
    submitOnEnter,
    textareaRef,
    hintId: `${id}-hint`,
    reasonId: `${id}-reason`,
    hasReason: disabledReason != null && disabled,
    hasHint,
    setHasHint,
  }

  return (
    <PromptInputContext.Provider value={context}>
      <form
        data-slot="prompt-input"
        data-status={status}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
        className={cn("flex w-full flex-col gap-1.5", className)}
        {...props}
      >
        <InputGroup
          data-disabled={disabled || undefined}
          // The textarea keeps its own data-slot, so restate InputGroup's focus ring for it.
          className="h-auto flex-col has-[[data-slot=prompt-input-textarea]:focus-visible]:border-ring has-[[data-slot=prompt-input-textarea]:focus-visible]:ring-3 has-[[data-slot=prompt-input-textarea]:focus-visible]:ring-ring/75"
        >
          {children}
        </InputGroup>
        {disabled && disabledReason != null && (
          <p id={context.reasonId} data-slot="prompt-input-reason" className="text-xs text-muted-foreground">
            {disabledReason}
          </p>
        )}
      </form>
    </PromptInputContext.Provider>
  )
}

type PromptInputTextareaProps = Omit<
  React.ComponentProps<"textarea">,
  "value" | "defaultValue" | "disabled"
> & {
  /** Accessible name. The placeholder is not a label. Default "Message". */
  label?: string
}

/** The draft field. Enter sends (ignored during IME composition), Shift+Enter adds a newline. */
function PromptInputTextarea({
  label = "Message",
  placeholder = "Ask anything",
  className,
  onKeyDown,
  onChange,
  ref,
  ...props
}: PromptInputTextareaProps) {
  const ctx = usePromptInput()
  const describedBy =
    [ctx.hasHint ? ctx.hintId : null, ctx.hasReason ? ctx.reasonId : null, props["aria-describedby"]]
      .filter(Boolean)
      .join(" ") || undefined
  return (
    <InputGroupTextarea
      ref={(node) => {
        ctx.textareaRef.current = node
        if (typeof ref === "function") ref(node)
        else if (ref) ref.current = node
      }}
      data-slot="prompt-input-textarea"
      aria-label={label}
      placeholder={placeholder}
      rows={1}
      value={ctx.value}
      disabled={ctx.disabled}
      onChange={(event) => {
        onChange?.(event)
        ctx.setValue(event.target.value)
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.defaultPrevented) return
        if (
          ctx.submitOnEnter &&
          event.key === "Enter" &&
          !event.shiftKey &&
          !event.nativeEvent.isComposing &&
          event.keyCode !== 229
        ) {
          event.preventDefault()
          ctx.submit()
        }
      }}
      className={cn("max-h-48 min-h-14 px-3 pt-3", className)}
      {...props}
      aria-describedby={describedBy}
    />
  )
}

/** Bottom row of the composer: tools on the left, submit on the right. */
function PromptInputFooter({ className, ...props }: React.ComponentProps<typeof InputGroupAddon>) {
  return (
    <InputGroupAddon
      align="block-end"
      data-slot="prompt-input-footer"
      className={cn("cursor-default justify-between gap-1 px-2 pb-2", className)}
      {...props}
    />
  )
}

/** Area above the textarea for attachments (shadcn `AttachmentGroup`). */
function PromptInputHeader({ className, ...props }: React.ComponentProps<typeof InputGroupAddon>) {
  return (
    <InputGroupAddon
      align="block-start"
      data-slot="prompt-input-header"
      className={cn("cursor-default flex-wrap gap-2 px-2 pt-2", className)}
      {...props}
    />
  )
}

/** Left side of the footer: attach, mode toggles, model select. */
function PromptInputTools({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="prompt-input-tools"
      className={cn("flex min-w-0 flex-1 flex-wrap items-center gap-1", className)}
      {...props}
    />
  )
}

/** A ghost button for the tools row. Icon-only buttons need `aria-label`. */
function PromptInputButton(props: React.ComponentProps<typeof InputGroupButton>) {
  return <InputGroupButton data-slot="prompt-input-button" {...props} />
}

type PromptInputAttachButtonProps = Omit<
  React.ComponentProps<typeof InputGroupButton>,
  "onClick" | "children"
> & {
  /** Receives the chosen files. */
  onFiles: (files: File[]) => void
  accept?: string
  multiple?: boolean
  /** Accessible name. Default "Attach files". */
  label?: string
}

/** Opens the file picker (the keyboard alternative to drag and drop). */
function PromptInputAttachButton({
  onFiles,
  accept,
  multiple = true,
  label = "Attach files",
  size = "icon-sm",
  ...props
}: PromptInputAttachButtonProps) {
  const ctx = usePromptInput()
  const inputRef = React.useRef<HTMLInputElement>(null)
  return (
    <>
      <InputGroupButton
        data-slot="prompt-input-attach"
        size={size}
        aria-label={label}
        disabled={ctx.disabled}
        onClick={() => inputRef.current?.click()}
        {...props}
      >
        <PaperclipIcon />
      </InputGroupButton>
      <input
        ref={inputRef}
        type="file"
        hidden
        tabIndex={-1}
        aria-hidden="true"
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          if (files.length) onFiles(files)
          event.target.value = ""
        }}
      />
    </>
  )
}

type PromptInputSubmitProps = Omit<React.ComponentProps<typeof Button>, "type" | "children"> & {
  sendLabel?: string
  stopLabel?: string
}

/**
 * One button that is Send when ready and Stop while pending. Swapping in place
 * keeps focus on it. It never uses the native `disabled` attribute (which
 * would drop focus); an empty draft sets `aria-disabled` instead.
 */
function PromptInputSubmit({
  sendLabel = "Send message",
  stopLabel = "Stop generating",
  size = "icon-sm",
  className,
  onClick,
  ...props
}: PromptInputSubmitProps) {
  const ctx = usePromptInput()
  if (ctx.pending) {
    const canStop = Boolean(ctx.stop)
    return (
      <Button
        type="button"
        data-slot="prompt-input-submit"
        data-state="stop"
        size={size}
        variant="default"
        aria-label={stopLabel}
        aria-disabled={canStop ? undefined : true}
        className={cn("rounded-full aria-disabled:opacity-60", className)}
        onClick={(event) => {
          onClick?.(event)
          // Stopping re-renders this button as type="submit" before the click's
          // default action runs, which would resubmit the draft. Cancel it.
          event.preventDefault()
          ctx.stop?.()
        }}
        {...props}
      >
        <SquareIcon className="fill-current" />
      </Button>
    )
  }
  const blocked = !ctx.canSubmit
  return (
    <Button
      type="submit"
      data-slot="prompt-input-submit"
      data-state="send"
      size={size}
      variant="default"
      aria-label={sendLabel}
      aria-disabled={blocked || undefined}
      className={cn("rounded-full aria-disabled:opacity-60", className)}
      onClick={(event) => {
        onClick?.(event)
        if (blocked) event.preventDefault()
      }}
      {...props}
    >
      <ArrowUpIcon />
    </Button>
  )
}

/**
 * Keyboard hint ("Enter to send, Shift + Enter for a new line"), linked to the
 * textarea with `aria-describedby`. Render it inside `PromptInput` (usually in
 * the footer) or pass `className="sr-only"` to keep it for screen readers only.
 */
function PromptInputHint({ className, children, ...props }: React.ComponentProps<"p">) {
  const ctx = usePromptInput()
  const { setHasHint } = ctx
  React.useEffect(() => {
    setHasHint(true)
    return () => setHasHint(false)
  }, [setHasHint])
  return (
    <p
      id={ctx.hintId}
      data-slot="prompt-input-hint"
      className={cn("hidden items-center gap-1 text-xs text-muted-foreground sm:flex", className)}
      {...props}
    >
      {children ??
        (ctx.pending ? (
          "Wait for the response or stop it to send another message."
        ) : ctx.submitOnEnter ? (
          <>
            <Kbd>Enter</Kbd> to send, <Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> for a new line
          </>
        ) : null)}
    </p>
  )
}

type PromptSuggestionsProps = Omit<React.ComponentProps<"div">, "onSelect"> & {
  /** Accessible name of the group. Default "Suggestions". */
  label?: string
}

/** A labelled group of suggestion chips. Place it next to the composer. */
function PromptSuggestions({ label = "Suggestions", className, ...props }: PromptSuggestionsProps) {
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="prompt-suggestions"
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    />
  )
}

type PromptSuggestionProps = Omit<React.ComponentProps<typeof Button>, "onSelect"> & {
  /** Text to use as the prompt. Defaults to the button text when it is a string. */
  prompt?: string
  onSelect?: (prompt: string) => void
}

/** One suggestion chip: a real button that hands its prompt to `onSelect`. */
function PromptSuggestion({
  prompt,
  onSelect,
  onClick,
  children,
  variant = "outline",
  size = "sm",
  className,
  ...props
}: PromptSuggestionProps) {
  return (
    <Button
      type="button"
      data-slot="prompt-suggestion"
      variant={variant}
      size={size}
      className={cn("h-auto min-h-7 rounded-full py-1 whitespace-normal text-left", className)}
      onClick={(event) => {
        onClick?.(event)
        onSelect?.(prompt ?? (typeof children === "string" ? children : ""))
      }}
      {...props}
    >
      {children}
    </Button>
  )
}

export {
  PromptInput,
  PromptInputAttachButton,
  PromptInputButton,
  PromptInputFooter,
  PromptInputHeader,
  PromptInputHint,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  PromptSuggestion,
  PromptSuggestions,
  usePromptInput,
}
export type {
  PromptInputAttachButtonProps,
  PromptInputProps,
  PromptInputStatus,
  PromptInputSubmitProps,
  PromptInputTextareaProps,
  PromptSuggestionProps,
  PromptSuggestionsProps,
}
