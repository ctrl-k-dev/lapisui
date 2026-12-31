import * as React from "react"
import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group"
import { type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import { toggleVariants } from "@ctrl-k/lapis-react/components/toggle"
import { useFieldSetDisabled } from "@ctrl-k/lapis-react/lib/fieldset-disabled"
import type { Tone } from "@ctrl-k/lapis-react/lib/tone"
import { useLabelTooltip } from "@ctrl-k/lapis-react/lib/use-label-tooltip"

const ToggleGroupContext = React.createContext<
  VariantProps<typeof toggleVariants> & {
    spacing?: number
    orientation?: "horizontal" | "vertical"
    disabled?: boolean
  }
>({
  size: "default",
  variant: "default",
  spacing: 2,
  orientation: "horizontal",
})

function ToggleGroup({
  className,
  variant,
  size,
  spacing = 2,
  orientation = "horizontal",
  disabled,
  children,
  ...props
}: ToggleGroupPrimitive.Props &
  VariantProps<typeof toggleVariants> & {
    spacing?: number
    orientation?: "horizontal" | "vertical"
  }) {
  const groupDisabled = useFieldSetDisabled() || disabled
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      data-variant={variant}
      data-size={size}
      data-spacing={spacing}
      data-orientation={orientation}
      orientation={orientation}
      disabled={groupDisabled}
      style={{ "--gap": spacing } as React.CSSProperties}
      className={cn(
        "group/toggle-group flex w-fit flex-row items-center gap-[--spacing(var(--gap))] rounded-lg data-[size=sm]:rounded-[calc(min(var(--radius)*0.8,10px)*var(--radius-scale))] data-vertical:flex-col data-vertical:items-stretch",
        className
      )}
      {...props}
    >
      <ToggleGroupContext.Provider
        value={{ variant, size, spacing, orientation, disabled: groupDisabled }}
      >
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive>
  )
}

function ToggleGroupItem({
  className,
  variant = "default",
  size = "default",
  tone,
  ...props
}: TogglePrimitive.Props &
  VariantProps<typeof toggleVariants> & {
    /** Categorical tone: outline border and pressed fill. Also inherited from an ancestor's `data-tone`. */
    tone?: Tone
  }) {
  const context = React.useContext(ToggleGroupContext)
  const fieldSetDisabled = useFieldSetDisabled()

  const [itemProps, tooltip] = useLabelTooltip(props)
  return (
    <>
      <TogglePrimitive
        data-slot="toggle-group-item"
        data-tone={tone}
        data-variant={context.variant || variant}
        data-size={context.size || size}
        data-spacing={context.spacing}
        className={cn(
          "shrink-0 group-data-[spacing=0]/toggle-group:rounded-none group-data-[spacing=0]/toggle-group:px-2.5 focus:z-10 focus-visible:z-10 group-data-[spacing=0]/toggle-group:has-data-[icon=inline-end]:pr-2 group-data-[spacing=0]/toggle-group:has-data-[icon=inline-start]:pl-2 group-data-horizontal/toggle-group:data-[spacing=0]:first:rounded-l-lg group-data-vertical/toggle-group:data-[spacing=0]:first:rounded-t-lg group-data-horizontal/toggle-group:data-[spacing=0]:last:rounded-r-lg group-data-vertical/toggle-group:data-[spacing=0]:last:rounded-b-lg group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:border-l-0 group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:border-t-0 group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-l group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-t",
          toggleVariants({
            variant: context.variant || variant,
            size: context.size || size,
          }),
          className
        )}
        // Base UI leaves the group's tab stop on an item. Only one that is not a
        // <button> can still take focus there.
        {...((fieldSetDisabled || context.disabled || props.disabled) && { tabIndex: -1 })}
        {...itemProps}
      />
      {tooltip}
    </>
  )
}

export { ToggleGroup, ToggleGroupItem }
