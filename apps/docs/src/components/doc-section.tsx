import type { ReactNode } from "react"

import { cn } from "@ctrl-k/lapis-react/lib/utils"

/** Standard page column used by foundations and guide pages. */
export function DocPage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto flex w-full max-w-4xl flex-col gap-10 p-6 lg:p-10", className)}>
      {children}
    </div>
  )
}

/** A titled section with an `h2` (or `h3`) wired to `aria-labelledby`. */
export function DocSection({
  id,
  title,
  description,
  level = 2,
  children,
  className,
}: {
  id: string
  title: ReactNode
  description?: ReactNode
  level?: 2 | 3
  children?: ReactNode
  className?: string
}) {
  const Heading = level === 2 ? "h2" : "h3"
  const headingId = `${id}-heading`
  return (
    <section id={id} aria-labelledby={headingId} className={cn("flex scroll-mt-20 flex-col gap-4 lg:scroll-mt-6", className)}>
      <div className="flex flex-col gap-1">
        <Heading
          id={headingId}
          className={cn(
            "font-heading font-semibold tracking-tight",
            level === 2 ? "text-xl" : "text-base"
          )}
        >
          {title}
        </Heading>
        {description && (
          <p className="max-w-prose text-sm text-pretty text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  )
}

/** Body copy with readable measure. */
export function Prose({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex max-w-prose flex-col gap-3 text-sm leading-relaxed text-pretty", className)}>
      {children}
    </div>
  )
}

export function InlineCode({ children }: { children: ReactNode }) {
  return <code className="rounded-sm bg-muted px-1 py-0.5 font-mono text-sm wrap-break-word">{children}</code>
}

/** Bulleted list for guidance copy. */
export function BulletList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ul className={cn("flex max-w-prose list-disc flex-col gap-2 pl-5 text-sm leading-relaxed", className)}>
      {children}
    </ul>
  )
}

/** Numbered steps. */
export function Steps({ children }: { children: ReactNode }) {
  return <ol className="flex flex-col gap-8">{children}</ol>
}

export function Step({
  index,
  title,
  children,
}: {
  index: number
  title: ReactNode
  children: ReactNode
}) {
  const headingId = `step-${index}`
  return (
    <li className="flex gap-4">
      <span
        aria-hidden="true"
        className="flex size-7 shrink-0 items-center justify-center rounded-full border bg-muted font-mono text-xs font-medium"
      >
        {index}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3 pt-0.5">
        <h2 id={headingId} className="font-heading text-base font-semibold tracking-tight">
          {title}
        </h2>
        {children}
      </div>
    </li>
  )
}
