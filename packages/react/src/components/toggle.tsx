"use client"

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import { useFieldSetDisabled } from "@ctrl-k/lapis-react/lib/fieldset-disabled"
import type { Tone } from "@ctrl-k/lapis-react/lib/tone"
import { useLabelTooltip } from "@ctrl-k/lapis-react/lib/use-label-tooltip"

// Pressed: the fill alone is about 1.1:1, so a 1px outline in the foreground
// color carries the state. An outline, not a border: it covers the `outline`
// variant's border and closes the box in joined groups. A toned fill is enough.
const toggleVariants = cva(
  "group/toggle inline-flex items-center justify-center gap-1 rounded-lg text-sm font-medium whitespace-nowrap transition-all -outline-offset-1 outline-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/75 disabled:pointer-events-none disabled:opacity-60 data-disabled:pointer-events-none data-disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-destructive/20 aria-pressed:bg-muted aria-pressed:outline-1 aria-pressed:outline-solid data-[state=on]:bg-muted dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 toned:hover:bg-tone/10 toned:aria-pressed:bg-tone toned:aria-pressed:text-tone-foreground toned:aria-pressed:outline-none toned:aria-pressed:hover:bg-tone toned:aria-pressed:hover:text-tone-foreground",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline: "border border-input bg-transparent hover:bg-muted toned:border-tone",
      },
      size: {
        default:
          "h-9 min-w-9 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        sm: "h-8 min-w-8 rounded-[calc(min(var(--radius)*0.8,12px)*var(--radius-scale))] px-3 text-[0.8rem] has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 min-w-10 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Toggle({
  className,
  variant = "default",
  size = "default",
  tone,
  disabled,
  ...props
}: TogglePrimitive.Props &
  VariantProps<typeof toggleVariants> & {
    /** Categorical tone: outline border and pressed fill. Also inherited from an ancestor's `data-tone`. */
    tone?: Tone
  }) {
  const fieldSetDisabled = useFieldSetDisabled()
  const [toggleProps, tooltip] = useLabelTooltip(props)
  return (
    <>
      <TogglePrimitive
        data-slot="toggle"
        data-size={size}
        data-tone={tone}
        className={cn(toggleVariants({ variant, size, className }))}
        disabled={fieldSetDisabled || disabled}
        {...toggleProps}
      />
      {tooltip}
    </>
  )
}

export { Toggle, toggleVariants }
