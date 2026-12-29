"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { SparklesIcon } from "lucide-react"
import { cn } from "cn"

import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@ctrl-k/lapis-react/components/popover"

/**
 * The one AI marker: sparkle icon + a text label in the `--ai` color. The text
 * is the signal; color and the (optional) gradient edge only support it.
 */
const aiLabelVariants = cva(
  "group/ai-label relative inline-flex w-fit max-w-full shrink-0 items-center gap-1 overflow-hidden font-medium whitespace-normal text-ai [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** Pill for containers: messages, panels, cards. */
        default:
          "min-h-5 rounded-4xl border border-ai/30 bg-ai-muted px-2 text-xs [&_svg]:size-3",
        /** Sized to sit inside a line of text. */
        inline: "text-[length:inherit] leading-none [&_svg]:size-[1em]",
      },
      pending: {
        /** A 2px gradient edge that shimmers (static under reduced motion). */
        true: "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:animate-shimmer",
        false: "",
      },
    },
    defaultVariants: { variant: "default", pending: false },
  }
)

type AiLabelProps = Omit<React.ComponentProps<"span">, "children"> &
  VariantProps<typeof aiLabelVariants> & {
    /** Names the action, e.g. "Summarized by AI". Defaults to "AI". */
    children?: React.ReactNode
    /**
     * Explanation shown in a popover. When set, the label becomes a button
     * (named "<label>, show explanation") that opens it on click or Enter.
     */
    explainer?: React.ReactNode
    /** Heading of the explainer popover. */
    explainerTitle?: React.ReactNode
  }

function AiLabel({
  children = "AI",
  variant = "default",
  pending = false,
  explainer,
  explainerTitle = "About this AI content",
  className,
  ...props
}: AiLabelProps) {
  const classes = cn(
    aiLabelVariants({ variant, pending }),
    explainer != null &&
      "cursor-pointer outline-none hover:bg-[color-mix(in_oklch,var(--ai-muted),var(--ai)_10%)] focus-visible:ring-3 focus-visible:ring-ring/75",
    explainer != null && variant === "inline" && "rounded-sm hover:bg-transparent hover:underline",
    className
  )
  const content = (
    <>
      <SparklesIcon aria-hidden="true" data-slot="ai-label-icon" />
      <span data-slot="ai-label-text">{children}</span>
    </>
  )

  if (explainer == null) {
    return (
      <span
        data-slot="ai-label"
        data-variant={variant}
        data-pending={pending || undefined}
        className={classes}
        {...props}
      >
        {content}
      </span>
    )
  }

  return (
    <Popover>
      <PopoverTrigger
        data-slot="ai-label"
        data-variant={variant}
        data-pending={pending || undefined}
        className={classes}
        {...(props as Omit<React.ComponentProps<"button">, "children">)}
      >
        {content}
        <span className="sr-only">, show explanation</span>
      </PopoverTrigger>
      <PopoverContent data-slot="ai-label-explainer" align="start" className="w-80">
        <PopoverHeader>
          <PopoverTitle className="flex items-center gap-1.5">
            <SparklesIcon aria-hidden="true" className="size-4 text-ai" />
            {explainerTitle}
          </PopoverTitle>
          {typeof explainer === "string" ? (
            <PopoverDescription>{explainer}</PopoverDescription>
          ) : null}
        </PopoverHeader>
        {typeof explainer === "string" ? null : (
          <div data-slot="ai-label-explainer-body" className="flex flex-col gap-2 text-sm text-muted-foreground">
            {explainer}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

export { AiLabel, aiLabelVariants }
export type { AiLabelProps }
