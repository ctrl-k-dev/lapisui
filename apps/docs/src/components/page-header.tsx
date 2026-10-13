import type { ReactNode } from "react"

import { cn } from "@ctrl-k/lapis-react/lib/utils"

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
  className,
}: {
  eyebrow?: ReactNode
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {eyebrow && <div className="flex items-center gap-2">{eyebrow}</div>}
      <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance">{title}</h1>
      {description && (
        <p className="max-w-2xl text-base text-pretty text-muted-foreground">{description}</p>
      )}
      {children}
    </div>
  )
}
