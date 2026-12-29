"use client"

import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible"
import { cn } from "cn"
import { ChevronDownIcon } from "lucide-react"
import type { ComponentProps } from "react"

import { useBareTrigger } from "@ctrl-k/lapis-react/lib/bare-trigger"

function Collapsible({ ...props }: CollapsiblePrimitive.Root.Props) {
  return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />
}

function CollapsibleTrigger(props: CollapsiblePrimitive.Trigger.Props) {
  return <CollapsiblePrimitive.Trigger data-slot="collapsible-trigger" {...useBareTrigger(props)} />
}

function CollapsibleContent({ ...props }: CollapsiblePrimitive.Panel.Props) {
  return (
    <CollapsiblePrimitive.Panel data-slot="collapsible-content" {...props} />
  )
}

/**
 * A chevron for a CollapsibleTrigger that turns up while the panel is open.
 * Put it inside the trigger, also when the trigger renders a Button: it
 * reads the trigger's `data-panel-open`, so it needs no state or group class.
 * Decorative: the trigger's `aria-expanded` carries the state.
 */
function CollapsibleIndicator({
  className,
  ...props
}: ComponentProps<typeof ChevronDownIcon>) {
  return (
    <ChevronDownIcon
      data-slot="collapsible-indicator"
      data-icon="inline-end"
      aria-hidden="true"
      // 16px outside a Button; a Button sizes it with its other icons.
      size={16}
      className={cn(
        "pointer-events-none shrink-0 transition-transform duration-200 in-data-panel-open:rotate-180 motion-reduce:transition-none",
        className
      )}
      {...props}
    />
  )
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent, CollapsibleIndicator }
