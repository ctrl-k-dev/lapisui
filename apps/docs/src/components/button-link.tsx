import type { ComponentProps } from "react"
import { Link } from "react-router"

import { buttonVariants } from "@ctrl-k/lapis-react/components/button"
import { cn } from "@ctrl-k/lapis-react/lib/utils"

/**
 * A router link styled as a Button. Keeps link semantics (no `role="button"`),
 * which `<Button nativeButton={false} render={<Link />} />` would add.
 */
export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & NonNullable<Parameters<typeof buttonVariants>[0]>) {
  return (
    <Link data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
}
