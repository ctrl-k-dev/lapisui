import * as React from "react"
import { cn } from "cn"

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-60 group-data-[disabled=true]:**:disabled:opacity-100 group-data-[disabled=true]:**:data-disabled:opacity-100 peer-disabled:cursor-not-allowed peer-disabled:opacity-60",
        // Checkbox, RadioGroupItem and Switch, with their hidden input. Not a peer
        // variant, which would also dim the next label in a flat list.
        "[.peer[data-disabled]+input+&]:cursor-not-allowed [.peer[data-disabled]+input+&]:opacity-60",
        className
      )}
      {...props}
    />
  )
}

export { Label }
