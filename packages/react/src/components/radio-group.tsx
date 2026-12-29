"use client"

import * as React from "react"
import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import { cn } from "cn"

import { useFieldSetDisabled } from "@ctrl-k/lapis-react/lib/fieldset-disabled"

/** Whether the whole group is disabled, by its own prop or a FieldSet around it. */
const RadioGroupDisabledContext = React.createContext(false)

function RadioGroup({ className, disabled = false, ...props }: RadioGroupPrimitive.Props) {
  const groupDisabled = useFieldSetDisabled() || disabled
  return (
    <RadioGroupDisabledContext.Provider value={groupDisabled}>
      <RadioGroupPrimitive
        data-slot="radio-group"
        className={cn("grid w-full gap-2", className)}
        disabled={groupDisabled}
        {...props}
      />
    </RadioGroupDisabledContext.Provider>
  )
}

function RadioGroupItem({ className, disabled, ...props }: RadioPrimitive.Root.Props) {
  const groupDisabled = React.useContext(RadioGroupDisabledContext)
  // Not only through the group: the FieldSet can also be inside it.
  const fieldSetDisabled = useFieldSetDisabled()
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      className={cn(
        "group/radio-group-item peer relative flex aspect-square size-4 shrink-0 rounded-full border border-input outline-none group-has-[:focus-visible]/field-label:ring-0 group-has-[:focus-visible]/field-label:not-data-checked:border-input after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/75 data-disabled:cursor-not-allowed data-disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 aria-invalid:aria-checked:border-primary dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-destructive/60 dark:aria-invalid:focus-visible:ring-destructive/60 data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground group-has-[:focus-visible]/field-label:data-checked:border-primary dark:data-checked:bg-primary",
        className
      )}
      disabled={fieldSetDisabled || disabled}
      // Base UI leaves the group's tab stop on a radio when every radio is
      // disabled. A disabled item in an enabled group keeps it, because it may
      // be the only way in.
      {...(groupDisabled && { tabIndex: -1 })}
      {...props}
    >
      <RadioPrimitive.Indicator
        data-slot="radio-group-indicator"
        className="flex size-4 items-center justify-center"
      >
        <span className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-foreground" />
      </RadioPrimitive.Indicator>
    </RadioPrimitive.Root>
  )
}

export { RadioGroup, RadioGroupItem }
