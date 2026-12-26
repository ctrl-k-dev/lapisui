import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import type { Tone } from "@ctrl-k/lapis-react/lib/tone"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/75 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground [a]:hover:bg-primary/80 toned:bg-tone toned:text-tone-foreground toned:[a]:hover:bg-tone toned:[a]:hover:underline toned:[a]:hover:underline-offset-2",
        secondary:
          "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        destructive:
          "bg-destructive/8 text-destructive focus-visible:ring-destructive/20 dark:bg-destructive/10 dark:focus-visible:ring-destructive/60 [a]:hover:bg-destructive/12 dark:[a]:hover:bg-destructive/15",
        success:
          "bg-success/8 text-success focus-visible:ring-success/20 dark:bg-success/10 dark:focus-visible:ring-success/60 [a]:hover:bg-success/12 dark:[a]:hover:bg-success/15",
        warning:
          "bg-warning/8 text-warning focus-visible:ring-warning/20 dark:bg-warning/10 dark:focus-visible:ring-warning/60 [a]:hover:bg-warning/12 dark:[a]:hover:bg-warning/15",
        outline:
          "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground toned:border-tone",
        ghost:
          "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  tone,
  ...props
}: useRender.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    /**
     * Categorical tone: `default` badges fill with it, `outline` badges take
     * it as their border. Status variants ignore it. Also inherited from an
     * ancestor's `data-tone`.
     */
    tone?: Tone
  }) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
        "data-tone": tone,
      } as React.ComponentProps<"span">,
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
