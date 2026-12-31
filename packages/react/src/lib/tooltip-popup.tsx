"use client"

import * as React from "react"
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"
import { cn } from "cn"

import { tooltipOpened } from "@ctrl-k/lapis-react/lib/tooltip-dwell"

/** In the popup, so mounted only while it is open. */
function WhileOpen() {
  React.useEffect(tooltipOpened, [])
  return null
}

/** The body of TooltipContent, which can also point at an element that is no TooltipTrigger, on another layer. */
function TooltipPopup({
  className,
  side = "bottom",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  anchor,
  layer = "z-popover",
  children,
  ...props
}: TooltipPrimitive.Popup.Props &
  Pick<
    TooltipPrimitive.Positioner.Props,
    "align" | "alignOffset" | "anchor" | "sideOffset"
  > & { side?: "top" | "bottom" | "inline-start" | "inline-end"; layer?: "z-popover" | "z-toast" }) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        anchor={anchor}
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        // A tooltip above or below must not move to a physical left or right when it runs out of room.
        collisionAvoidance={{ fallbackAxisSide: side === "top" || side === "bottom" ? "none" : "end" }}
        className={cn("isolate data-anchor-hidden:invisible", layer)}
      >
        <TooltipPrimitive.Popup
          data-slot="tooltip-content"
          className={cn(
            "z-popover inline-flex w-fit max-w-xs items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs text-background shadow-(--shadow-floating) has-data-[slot=kbd]:pr-1.5 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-popover **:data-[slot=kbd]:rounded-sm",
            className
          )}
          {...props}
        >
          {children}
          <WhileOpen />
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  )
}

export { TooltipPopup }
