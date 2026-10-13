"use client"

import { cn } from "cn"
import * as ResizablePrimitive from "react-resizable-panels"

function ResizablePanelGroup({
  className,
  style,
  ...props
}: ResizablePrimitive.GroupProps) {
  return (
    <ResizablePrimitive.Group
      data-slot="resizable-panel-group"
      className={cn(
        "flex h-full w-full aria-[orientation=vertical]:flex-col",
        className
      )}
      // The library sets `height: 100%; width: 100%` inline, which would beat
      // `h-*`/`w-*` classes (a vertical group collapsed to its handle).
      // Clearing them lets `h-full w-full` above, or the caller's classes, apply.
      style={{ height: undefined, width: undefined, ...style }}
      {...props}
    />
  )
}

function ResizablePanel({ ...props }: ResizablePrimitive.PanelProps) {
  return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />
}

/**
 * Focusable `role="separator"` between two panels. The library supplies
 * `aria-valuenow`/`aria-valuemin`/`aria-valuemax` and keyboard resizing
 * (arrow keys, Home/End, Enter to collapse/expand); pass an `aria-label`.
 */
function ResizableHandle({
  withHandle,
  className,
  ...props
}: ResizablePrimitive.SeparatorProps & {
  withHandle?: boolean
}) {
  return (
    <ResizablePrimitive.Separator
      data-slot="resizable-handle"
      className={cn(
        "relative flex w-px items-center justify-center bg-border ring-offset-background outline-none after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 data-[separator=active]:bg-ring data-[separator=hover]:bg-ring/60 aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:after:left-0 aria-[orientation=horizontal]:after:h-1 aria-[orientation=horizontal]:after:w-full aria-[orientation=horizontal]:after:translate-x-0 aria-[orientation=horizontal]:after:-translate-y-1/2 [&[aria-orientation=horizontal]>div]:rotate-90",
        className
      )}
      {...props}
    >
      {withHandle && (
        <div
          aria-hidden
          data-slot="resizable-handle-grip"
          className="z-10 flex h-6 w-1 shrink-0 rounded-full bg-muted-foreground"
        />
      )}
    </ResizablePrimitive.Separator>
  )
}

/**
 * Saves and restores a group's layout (localStorage by default, key
 * `react-resizable-panels:<id>`). Spread `defaultLayout` and `onLayoutChanged`
 * onto `ResizablePanelGroup`.
 */
const useResizableLayout = ResizablePrimitive.useDefaultLayout

/** Ref for a panel's imperative API: `collapse()`, `expand()`, `resize()`, `isCollapsed()`. */
const useResizablePanelRef = ResizablePrimitive.usePanelRef

type ResizablePanelHandle = ResizablePrimitive.PanelImperativeHandle
type ResizablePanelSize = ResizablePrimitive.PanelSize

export {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  useResizableLayout,
  useResizablePanelRef,
}
export type { ResizablePanelHandle, ResizablePanelSize }
