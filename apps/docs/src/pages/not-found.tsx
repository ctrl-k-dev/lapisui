import { CompassIcon } from "lucide-react"
import { Link } from "react-router"

import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@ctrl-k/lapis-react/components/empty"
import { useDocumentTitle } from "@/hooks/use-document-title"

export function NotFoundPage({
  title = "Page not found",
  description = "The page you're looking for doesn't exist or has moved.",
}: {
  title?: string
  description?: string
}) {
  useDocumentTitle(title)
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
          <Button nativeButton={false} render={<Link to="/components" />}>
            Browse components
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}
