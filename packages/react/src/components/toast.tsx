"use client"

import * as React from "react"
import {
  Toast as ToastPrimitive,
  type ToastManager,
  type ToastManagerUpdateOptions,
} from "@base-ui/react/toast"
import { cn } from "cn"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { XIcon, CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

type ToastOptions = ToastManagerUpdateOptions<object> & {
  /** Set when `timeout: 0` came from `withDefaultTimeout`, not the caller. */
  persistent?: boolean
}

/**
 * Errors and toasts with an action stay open unless the caller sets `timeout`:
 * a time limit on reading or acting on them would fail WCAG 2.2.1.
 */
function withDefaultTimeout(options: ToastOptions, prev?: ToastOptions): ToastOptions {
  const timeout =
    "timeout" in options ? options.timeout : prev?.persistent ? undefined : prev?.timeout
  if (timeout !== undefined) return { ...options, timeout, persistent: false }
  const { type, actionProps } = { ...prev, ...options }
  const persistent = type === "error" || actionProps != null
  return { ...options, timeout: persistent ? 0 : undefined, persistent }
}

function withDefaultTimeouts<
  Manager extends Pick<ToastManager, "add" | "update" | "promise">,
>(manager: Manager): Manager {
  const update: ToastManager["update"] = (id, updates) =>
    manager.update(id, (prev) =>
      withDefaultTimeout(typeof updates === "function" ? updates(prev as never) : updates, prev)
    )

  const add: ToastManager["add"] = (options) => {
    // Re-adding an open toast's id updates it, so resolve against that toast.
    let exists = false
    if (options.id) {
      const { id, transitionStatus: _, ...updates } = options
      update(id!, () => {
        exists = true
        return updates
      })
    }
    return exists ? options.id! : manager.add(withDefaultTimeout(options))
  }

  const promise: ToastManager["promise"] = (value, { loading, success, error }) => {
    const toOptions = (options: string | ToastOptions): ToastOptions =>
      typeof options === "string" ? { description: options } : options
    const { actionProps } = toOptions(loading)
    const settle = (type: string, options: string | ToastOptions) =>
      withDefaultTimeout(
        { timeout: undefined, ...toOptions(options), type },
        { actionProps }
      ) as ToastManagerUpdateOptions<never>
    return manager.promise(value, {
      loading,
      success: (result) =>
        settle("success", typeof success === "function" ? success(result) : success),
      error: (reason) => settle("error", typeof error === "function" ? error(reason) : error),
    })
  }

  return { ...manager, add, update, promise }
}

const createToastManager: typeof ToastPrimitive.createToastManager = () =>
  withDefaultTimeouts(ToastPrimitive.createToastManager())

const useToastManager: typeof ToastPrimitive.useToastManager = () => {
  const manager = ToastPrimitive.useToastManager()
  return React.useMemo(() => withDefaultTimeouts(manager), [manager])
}

const toast = createToastManager()

function ToastProvider({ ...props }: ToastPrimitive.Provider.Props) {
  return <ToastPrimitive.Provider {...props} />
}

function ToastPortal({ ...props }: ToastPrimitive.Portal.Props) {
  return <ToastPrimitive.Portal data-slot="toast-portal" {...props} />
}

function ToastViewport({ className, ...props }: ToastPrimitive.Viewport.Props) {
  return (
    <ToastPrimitive.Viewport
      data-slot="toast-viewport"
      className={cn(
        "pointer-events-none fixed inset-x-4 bottom-4 z-toast mx-auto w-auto max-w-sm outline-none sm:right-4 sm:left-auto sm:mx-0 sm:w-full",
        // F6 focuses the viewport, which has no height of its own (toasts are
        // absolutely positioned), so its focus ring is drawn on the toasts.
        "focus-visible:*:data-[slot=toast]:border-ring focus-visible:*:data-[slot=toast]:ring-[3px] focus-visible:*:data-[slot=toast]:ring-ring/75",
        className
      )}
      {...props}
    />
  )
}

function Toast({ className, ...props }: ToastPrimitive.Root.Props) {
  return (
    <ToastPrimitive.Root
      data-slot="toast"
      className={cn(
        "group/toast pointer-events-auto absolute right-0 bottom-0 z-[calc(1000-var(--toast-index))] w-full origin-bottom rounded-2xl border bg-popover text-popover-foreground shadow-(--shadow-toast) will-change-transform outline-none select-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/75",
        "[--gap:0.75rem] [--height:var(--toast-frontmost-height,var(--toast-height))] [--offset-y:calc(var(--toast-offset-y)*-1+calc(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))] [--peek:0.75rem] [--scale:calc(max(0,1-(var(--toast-index)*0.1)))] [--shrink:calc(1-var(--scale))]",
        "h-(--height) [transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*var(--peek))-(var(--shrink)*var(--height))))_scale(var(--scale))] [transition:transform_500ms_cubic-bezier(0.22,1,0.36,1),opacity_500ms,height_150ms]",
        "after:absolute after:top-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-['']",
        "data-expanded:h-(--toast-height) data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]",
        "data-limited:opacity-0 data-starting-style:[transform:translateY(150%)]",
        "[&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(150%)]",
        "data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]",
        "data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]",
        "data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
        "data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]",
        "data-expanded:data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]",
        "data-expanded:data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]",
        "data-expanded:data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
        "data-expanded:data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]",
        className
      )}
      {...props}
    />
  )
}

function ToastContent({ className, ...props }: ToastPrimitive.Content.Props) {
  return (
    <ToastPrimitive.Content
      data-slot="toast-content"
      className={cn(
        "flex h-full items-center gap-3 overflow-hidden p-4 transition-opacity duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] data-behind:opacity-0 data-expanded:opacity-100",
        className
      )}
      {...props}
    />
  )
}

function ToastTitle({ className, ...props }: ToastPrimitive.Title.Props) {
  return (
    <ToastPrimitive.Title
      data-slot="toast-title"
      className={cn("text-sm font-medium", className)}
      {...props}
    />
  )
}

function ToastDescription({
  className,
  ...props
}: ToastPrimitive.Description.Props) {
  return (
    <ToastPrimitive.Description
      data-slot="toast-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

function ToastAction({
  className,
  render = <Button variant="outline" size="sm" />,
  ...props
}: ToastPrimitive.Action.Props) {
  return (
    <ToastPrimitive.Action
      data-slot="toast-action"
      render={render}
      className={cn("shrink-0", className)}
      {...props}
    />
  )
}

function ToastClose({
  className,
  children,
  render = <Button variant="ghost" size="icon-sm" />,
  ...props
}: ToastPrimitive.Close.Props) {
  return (
    <ToastPrimitive.Close
      data-slot="toast-close"
      aria-label="Close toast"
      render={render}
      className={cn(
        "relative shrink-0 text-muted-foreground after:absolute after:-inset-2 after:content-[''] hover:text-foreground",
        className
      )}
      {...props}
    >
      {children ?? (
        <XIcon aria-hidden="true" />
      )}
    </ToastPrimitive.Close>
  )
}

function ToastIcon({ type }: { type: string | undefined }) {
  let icon: React.ReactNode = null

  if (type === "success") {
    icon = (
      <CircleCheckIcon className="text-success" aria-hidden="true" />
    )
  }

  if (type === "info") {
    icon = (
      <InfoIcon aria-hidden="true" />
    )
  }

  if (type === "warning") {
    icon = (
      <TriangleAlertIcon className="text-warning" aria-hidden="true" />
    )
  }

  if (type === "error") {
    icon = (
      <OctagonXIcon className="text-destructive" aria-hidden="true" />
    )
  }

  if (type === "loading") {
    icon = (
      <Loader2Icon className="animate-spin" aria-hidden="true" />
    )
  }

  if (!icon) {
    return null
  }

  return (
    <span
      data-slot="toast-icon"
      className="shrink-0 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4"
    >
      {icon}
    </span>
  )
}

function ToastList({ closeLabel }: { closeLabel: string }) {
  const { toasts } = ToastPrimitive.useToastManager()

  return toasts.map((toastItem) => (
    <Toast key={toastItem.id} toast={toastItem}>
      <ToastContent>
        <ToastIcon type={toastItem.type} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <ToastTitle />
          <ToastDescription />
        </div>
        <ToastAction />
        <ToastClose aria-label={closeLabel} />
      </ToastContent>
    </Toast>
  ))
}

function Toaster({
  children,
  toastManager = toast,
  label = "Notifications",
  closeLabel = "Close toast",
  ...props
}: ToastPrimitive.Provider.Props & {
  /** Accessible name of the region that holds the toasts. */
  label?: string
  /** Accessible name of each toast's × button. */
  closeLabel?: string
}) {
  return (
    <ToastProvider toastManager={toastManager} {...props}>
      {children}
      <ToastPortal>
        <ToastViewport aria-label={label}>
          <ToastList closeLabel={closeLabel} />
        </ToastViewport>
      </ToastPortal>
    </ToastProvider>
  )
}

export {
  Toaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  createToastManager,
  toast,
  useToastManager,
}
