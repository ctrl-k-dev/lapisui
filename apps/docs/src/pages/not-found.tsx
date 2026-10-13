import { CompassIcon } from "lucide-react"

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@ctrl-k/lapis-react/components/empty"
import { ButtonLink } from "@/components/button-link"
import { useDocumentTitle } from "@/hooks/use-document-title"

export function NotFoundPage({
  title = "Page not found",
  description = "The page you're looking for doesn't exist or has moved.",
}: {
  title?: string
  description?: string
}) {
  useDocumentTitle(title, description)
  return (
    <div className="flex min-h-[60svh] p-6">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CompassIcon />
          </EmptyMedia>
          <EmptyTitle role="heading" aria-level={1}>
            {title}
          </EmptyTitle>
          <EmptyDescription>{description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <div className="flex flex-wrap justify-center gap-2">
            <ButtonLink to="/">Go to the overview</ButtonLink>
            <ButtonLink to="/components" variant="outline">
              Browse components
            </ButtonLink>
          </div>
        </EmptyContent>
      </Empty>
    </div>
  )
}
