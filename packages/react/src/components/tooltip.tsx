"use client"

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"

import { useTooltipDwell } from "@ctrl-k/lapis-react/lib/tooltip-dwell"
import { TooltipPopup } from "@ctrl-k/lapis-react/lib/tooltip-popup"

function Tooltip({ ...props }: TooltipPrimitive.Root.Props) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

function TooltipTrigger({
  ...props
}: Omit<TooltipPrimitive.Trigger.Props, "delay" | "closeDelay">) {
  const dwell = useTooltipDwell()
  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      // An icon button in here leaves the tooltip to this one.
      data-manual-tooltip=""
      {...props}
      delay={dwell}
      closeDelay={0}
    />
  )
}

function TooltipContent({
  ...props
}: Omit<React.ComponentProps<typeof TooltipPopup>, "anchor" | "layer">) {
  return <TooltipPopup {...props} />
}

export { Tooltip, TooltipTrigger, TooltipContent }
