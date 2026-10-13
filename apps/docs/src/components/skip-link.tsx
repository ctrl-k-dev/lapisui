import { Button } from "@ctrl-k/lapis-react/components/button"

/** First focusable element on every page; jumps past the header and navigation. */
export function SkipLink() {
  return (
    <Button
      variant="outline"
      nativeButton={false}
      render={<a href="#main-content" />}
      className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-2 focus-visible:left-2 focus-visible:z-50"
    >
      Skip to content
    </Button>
  )
}
