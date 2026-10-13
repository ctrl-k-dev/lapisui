import { buttonVariants } from "@ctrl-k/lapis-react/components/button"
import { cn } from "@ctrl-k/lapis-react/lib/utils"

/** First focusable element on every page; jumps past the header and navigation. */
export function SkipLink() {
  return (
    <a
      href="#main-content"
      className={cn(
        buttonVariants({ variant: "outline" }),
        "sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-2 focus-visible:left-2 focus-visible:z-50"
      )}
    >
      Skip to content
    </a>
  )
}
