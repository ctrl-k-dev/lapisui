"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { Command as CommandPrimitive } from "cmdk"
import { cn } from "cn"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@ctrl-k/lapis-react/components/dialog"
import {
  InputGroup,
  InputGroupAddon,
} from "@ctrl-k/lapis-react/components/input-group"
import { useFieldSetDisabled } from "@ctrl-k/lapis-react/lib/fieldset-disabled"
import { SearchIcon, CheckIcon } from "lucide-react"

const CommandContext = React.createContext<{
  /** The root's `label`, which names the input when set. */
  label?: string
  /** The `role="status"` element after the list, which `CommandEmpty` renders into. */
  status: HTMLElement | null
  setStatus: (element: HTMLElement | null) => void
}>({ status: null, setStatus: () => {} })

/** Title of the surrounding `CommandDialog`, the default name of its input. */
const CommandTitleContext = React.createContext<string | undefined>(undefined)

function Command({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive>) {
  const [status, setStatus] = React.useState<HTMLElement | null>(null)
  const { label } = props
  const context = React.useMemo(() => ({ label, status, setStatus }), [label, status])
  return (
    <CommandContext.Provider value={context}>
      <CommandPrimitive
        data-slot="command"
        className={cn(
          "flex size-full flex-col overflow-hidden rounded-xl! bg-popover p-1 text-popover-foreground",
          className
        )}
        {...props}
      />
    </CommandContext.Provider>
  )
}

/**
 * A `Command` palette in a `Dialog`. Renders the `Command` root itself, so pass
 * `CommandInput`, `CommandList`, ... as children (root options such as
 * `shouldFilter` go in `commandProps`). A single `<Command>` child is still
 * accepted and used as the root.
 */
function CommandDialog({
  title = "Command Palette",
  description = "Search for a command to run...",
  children,
  className,
  showCloseButton = false,
  closeLabel,
  commandProps,
  ...props
}: Omit<React.ComponentProps<typeof Dialog>, "children"> & {
  title?: string
  description?: string
  className?: string
  showCloseButton?: boolean
  /** Accessible name of the × button. Defaults to "Close". */
  closeLabel?: string
  /** Props for the `Command` root, e.g. `{ shouldFilter: false }` or `filter`. */
  commandProps?: React.ComponentProps<typeof Command>
  children: React.ReactNode
}) {
  const hasOwnRoot = React.isValidElement(children) && children.type === Command
  return (
    <Dialog {...props}>
      <DialogContent
        className={cn(
          "top-1/3 translate-y-0 overflow-hidden rounded-xl! p-0",
          className
        )}
        showCloseButton={showCloseButton}
        closeLabel={closeLabel}
      >
        {/* Inside the popup so the title only exists while the dialog is open,
            instead of leaving a stray heading in the page. */}
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <CommandTitleContext.Provider value={title}>
          {hasOwnRoot ? children : <Command {...commandProps}>{children}</Command>}
        </CommandTitleContext.Provider>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Named by the `label` of `Command`, else its own `aria-label`, else the title
 * of the `CommandDialog` around it, else its placeholder.
 */
function CommandInput({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
  const { label } = React.useContext(CommandContext)
  const title = React.useContext(CommandTitleContext)
  return (
    // Full-width divider (the -m cancels the root's p-1) so list items that
    // scroll past the top clip at a hard edge instead of looking like they
    // slide under the input and its focus ring.
    <div
      data-slot="command-input-wrapper"
      className="-mx-1 -mt-1 border-b border-border p-2"
    >
      <InputGroup className="h-9! rounded-lg! border-input bg-muted shadow-none! *:data-[slot=input-group-addon]:pl-2.5! has-[[data-slot=command-input]:focus-visible]:border-ring has-[[data-slot=command-input]:focus-visible]:ring-3 has-[[data-slot=command-input]:focus-visible]:ring-ring/75 dark:bg-muted">
        <CommandPrimitive.Input
          data-slot="command-input"
          className={cn(
            "w-full text-base outline-hidden placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60 md:text-sm",
            className
          )}
          // oxlint-disable-next-line lapis/no-as-child -- cmdk is not Base UI
          asChild
          {...props}
          aria-label={props["aria-label"] ?? (title || props.placeholder)}
        >
          {/* cmdk always points aria-labelledby at its own label, which is empty
              without `label` on Command and would hide every other name. Props
              of an asChild element win over cmdk's, so drop it there. */}
          {props.children ?? <input {...(!label && { "aria-labelledby": props["aria-labelledby"] })} />}
        </CommandPrimitive.Input>
        <InputGroupAddon>
          <SearchIcon className="size-4 shrink-0 opacity-50" />
        </InputGroupAddon>
      </InputGroup>
    </div>
  )
}

function CommandList({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
  const { setStatus } = React.useContext(CommandContext)
  return (
    <>
      <CommandPrimitive.List
        data-slot="command-list"
        className={cn(
          "no-scrollbar max-h-72 scroll-fade-t scroll-py-1 overflow-x-hidden overflow-y-auto outline-none",
          className
        )}
        {...props}
      />
      {/* Always mounted, so text that appears in it is announced. */}
      <div ref={setStatus} role="status" data-slot="command-status" />
    </>
  )
}

/**
 * Shown when nothing matches. Wherever it is placed inside `Command`, it renders
 * into the live region right after `CommandList`: that announces it, and keeps
 * it out of the listbox, which may only hold options.
 */
function CommandEmpty({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  const { status } = React.useContext(CommandContext)
  const empty = (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      className={cn("py-6 text-center text-sm", className)}
      {...props}
    />
  )
  return status ? createPortal(empty, status) : empty
}

function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      data-slot="command-group"
      className={cn(
        "overflow-hidden p-1 text-foreground **:[[cmdk-group-heading]]:px-2 **:[[cmdk-group-heading]]:py-1.5 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Separator>) {
  return (
    <CommandPrimitive.Separator
      data-slot="command-separator"
      // cmdk renders role="separator" inside the role="listbox" list, where
      // only option/group children are allowed. The line is decorative (groups
      // already carry the structure), so hide it from assistive tech.
      aria-hidden
      className={cn("-mx-1 h-px bg-border", className)}
      {...props}
    />
  )
}

function CommandItem({
  className,
  children,
  disabled,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Item>) {
  const fieldSetDisabled = useFieldSetDisabled()
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        "group/command-item relative flex cursor-default items-center gap-2 rounded-sm px-2.5 py-1.5 text-sm outline-hidden select-none in-data-[slot=dialog-content]:rounded-lg! data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-60 data-selected:inset-ring-1 data-selected:inset-ring-ring data-selected:bg-muted data-selected:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-selected:*:[svg]:text-foreground",
        className
      )}
      disabled={fieldSetDisabled || disabled}
      {...props}
    >
      {children}
      {/* Only checkable items (`data-checked` set) reserve room for the check. On
          others its auto margin would push trailing content mid-row. */}
      <CheckIcon className="ml-auto opacity-0 group-not-data-[checked]/command-item:hidden group-has-data-[slot=command-shortcut]/command-item:hidden group-data-[checked=true]/command-item:opacity-100" />
    </CommandPrimitive.Item>
  )
}

function CommandShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="command-shortcut"
      className={cn(
        "ml-auto text-xs tracking-widest text-muted-foreground group-data-selected/command-item:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
}
