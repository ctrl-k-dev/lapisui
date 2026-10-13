import * as React from "react"
import { SparklesIcon } from "lucide-react"
import { cn } from "cn"

import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"

type AiNoticeProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Short heading, e.g. "AI-generated summary". Omit for the inline variant. */
  title?: React.ReactNode
  /** The specific caveat: "Dates may be wrong; check them against the contract." */
  children: React.ReactNode
  /** Link to how the AI works, what data it uses and how to turn it off. */
  learnMoreHref?: string
  learnMoreLabel?: React.ReactNode
  /** `default`: bordered Alert. `inline`: one muted line next to the output. */
  variant?: "default" | "inline"
}

/**
 * Disclosure and caveat for AI output. Static content, so it renders as
 * `role="note"` (not an alert) and isn't announced on mount.
 */
function AiNotice({
  title,
  children,
  learnMoreHref,
  learnMoreLabel = "Learn how this works",
  variant = "default",
  className,
  ...props
}: AiNoticeProps) {
  const link = learnMoreHref ? (
    <>
      {" "}
      <a href={learnMoreHref}>{learnMoreLabel}</a>
    </>
  ) : null

  if (variant === "inline") {
    return (
      <div
        role="note"
        data-slot="ai-notice"
        data-variant="inline"
        className={cn(
          "flex items-start gap-1.5 text-xs text-muted-foreground [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground",
          className
        )}
        {...props}
      >
        <SparklesIcon aria-hidden="true" className="mt-px size-3.5 shrink-0 text-ai" />
        <p>
          {title != null && <span className="font-medium text-foreground">{title}: </span>}
          {children}
          {link}
        </p>
      </div>
    )
  }

  return (
    <Alert
      role="note"
      data-slot="ai-notice"
      data-variant="default"
      className={cn("border-ai/30 bg-ai-muted *:[svg]:text-ai", className)}
      {...props}
    >
      <SparklesIcon aria-hidden="true" />
      {title != null && <AlertTitle className="text-foreground">{title}</AlertTitle>}
      <AlertDescription className="text-foreground">
        {children}
        {link}
      </AlertDescription>
    </Alert>
  )
}

export { AiNotice }
export type { AiNoticeProps }
